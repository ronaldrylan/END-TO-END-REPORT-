import type { Dataset, DictionaryTables, RawOrderRow } from '../types/dispatch';

type CellValue = string | number | boolean | null;
type Matrix = CellValue[][];

const HEAD: Record<string, string[]> = {
  obd: ['document (obdo)'],
  erp: ['erp document'],
  rem: ['remarks'],
  stat: ['dispatch status'],
  date: ['planned route departure date', 'route departure date'],
  created: ['created on', 'created date', 'creation date', 'doc. created on'],
  bu: ['business unit'],
  brand: ['brand'],
  route: ['route'],
  shipCode: ['ship-to'],
  ship: ['ship-to party description'],
  qty: ['ewm obdo item total qty'],
  packed: ['packed qty'],
  ct: ['number of cartons'],
  pack: ['packing status'],
  comments: ['user comments'],
  mdc: ['mdc remarks'],
  cap: ['cap', 'store capacity'],
  doc: ['document type'],
  whse: ['whse proc. type'],
  pdate: ['planned date', 'planned dispatch date', 'plan date'],
  shift: ['shift'],
  scen: ['business scenario', 'scenario'],
};

const REQ = ['rem', 'stat', 'bu', 'qty'] as const;

function normHeader(h: CellValue): string {
  return String(h == null ? '' : h)
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function mapCols(headers: CellValue[] | undefined): Record<string, number> {
  const hh = (headers || []).map(normHeader);
  const c: Record<string, number> = {};
  for (const k of Object.keys(HEAD)) {
    c[k] = hh.findIndex((x) => HEAD[k].includes(x));
  }
  if (c.created < 0) {
    const partial = hh.findIndex((x) => x.includes('created on'));
    if (partial >= 0) {
      c.created = partial;
    } else if (hh[7] && hh[7].includes('creat')) {
      c.created = 7;
    }
  }
  if (c.pdate < 0) {
    const partial = hh.findIndex((x) => x.includes('planned date'));
    if (partial >= 0) {
      c.pdate = partial;
    } else if (hh[38] && hh[38].includes('plan')) {
      c.pdate = 38;
    }
  }
  if (c.shift < 0) {
    const partial = hh.findIndex((x) => x.includes('shift'));
    if (partial >= 0) {
      c.shift = partial;
    } else if (hh[39] && hh[39].includes('shift')) {
      c.shift = 39;
    }
  }
  if (c.ship < 0 && c.shipCode >= 0) {
    c.ship = c.shipCode;
  }
  return c;
}

function hasHeaders(headers: CellValue[] | undefined): boolean {
  const c = mapCols(headers);
  return REQ.every((k) => c[k] >= 0) && (c.ship >= 0 || c.shipCode >= 0);
}

function colIdx(ref: string): number {
  let n = 0;
  for (const ch of ref) {
    const c = ch.charCodeAt(0);
    if (c < 65 || c > 90) break;
    n = n * 26 + c - 64;
  }
  return n - 1;
}

function parseXML(s: string): Document {
  return new DOMParser().parseFromString(s, 'application/xml');
}

async function unzip(buf: ArrayBuffer): Promise<(name: string) => Promise<string | null>> {
  const dv = new DataView(buf);
  const u8 = new Uint8Array(buf);
  let e = u8.length - 22;
  while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) {
    e--;
  }
  if (e < 0) {
    throw new Error('This is not an Excel (.xlsx or .xlsm) file.');
  }

  const n = dv.getUint16(e + 10, true);
  let p = dv.getUint32(e + 16, true);
  const files: Record<string, { method: number; csz: number; lo: number }> = {};

  for (let i = 0; i < n; i++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true);
    const csz = dv.getUint32(p + 20, true);
    const nl = dv.getUint16(p + 28, true);
    const xl = dv.getUint16(p + 30, true);
    const cl = dv.getUint16(p + 32, true);
    const lo = dv.getUint32(p + 42, true);
    const name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl));
    files[name] = { method, csz, lo };
    p += 46 + nl + xl + cl;
  }

  return async (name: string) => {
    const f = files[name];
    if (!f) return null;
    const lh = f.lo;
    const start = lh + 30 + dv.getUint16(lh + 26, true) + dv.getUint16(lh + 28, true);
    const data = u8.subarray(start, start + f.csz);
    if (f.method === 0) {
      return new TextDecoder().decode(data);
    }
    return new Response(
      new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')),
    ).text();
  };
}

async function readSheets(buf: ArrayBuffer): Promise<{ name: string; matrix: Matrix }> {
  const read = await unzip(buf);
  const wbx = await read('xl/workbook.xml');
  if (!wbx) throw new Error('This Excel file has no workbook data.');

  const relsXml = await read('xl/_rels/workbook.xml.rels');
  const rt: Record<string, string> = {};
  if (relsXml) {
    for (const r of Array.from(parseXML(relsXml).getElementsByTagName('Relationship'))) {
      const id = r.getAttribute('Id');
      const target = r.getAttribute('Target');
      if (id && target) rt[id] = target;
    }
  }

  const sheets = Array.from(parseXML(wbx).getElementsByTagName('sheet')).map((s) => {
    const id = s.getAttribute('r:id') || '';
    const tg = rt[id] || '';
    return {
      name: s.getAttribute('name') || 'Sheet',
      path: tg.startsWith('/') ? tg.slice(1) : `xl/${tg}`,
    };
  });

  let ss: string[] = [];
  const sx = await read('xl/sharedStrings.xml');
  if (sx) {
    ss = Array.from(parseXML(sx).getElementsByTagName('si')).map((si) =>
      Array.from(si.getElementsByTagName('t'))
        .filter((t) => t.parentNode?.nodeName !== 'rPh')
        .map((t) => t.textContent || '')
        .join(''),
    );
  }

  const order = [...sheets].sort(
    (a, b) => (/^data$/i.test(b.name) ? 1 : 0) - (/^data$/i.test(a.name) ? 1 : 0),
  );

  for (const sh of order) {
    const xml = await read(sh.path);
    if (!xml) continue;
    const rows: Matrix = [];
    for (const row of Array.from(parseXML(xml).getElementsByTagName('row'))) {
      const ri = Number(row.getAttribute('r')) - 1;
      const arr: CellValue[] = [];
      for (const c of Array.from(row.getElementsByTagName('c'))) {
        const ci = colIdx(c.getAttribute('r') || '');
        const t = c.getAttribute('t');
        const v = c.getElementsByTagName('v')[0];
        let val: CellValue = null;
        if (t === 's' && v) {
          val = ss[Number(v.textContent)] ?? null;
        } else if (t === 'inlineStr') {
          val = Array.from(c.getElementsByTagName('t'))
            .map((x) => x.textContent || '')
            .join('');
        } else if (t === 'str' && v) {
          val = v.textContent;
        } else if (t === 'd' && v) {
          val = v.textContent;
        } else if (t === 'b' && v) {
          val = v.textContent === '1';
        } else if (t === 'e') {
          val = null;
        } else if (v && v.textContent !== null && v.textContent !== '') {
          val = parseFloat(v.textContent);
        }
        arr[ci] = val;
      }
      rows[ri] = arr;
    }

    const matrix = Array.from(rows, (r) => r || []);
    const hdrIdx = matrix.slice(0, 10).findIndex((r) => hasHeaders(r));
    if (hdrIdx >= 0) {
      return { name: sh.name, matrix: matrix.slice(hdrIdx) };
    }
  }

  throw new Error(
    'No sheet with the expected columns was found. The data sheet needs at least Remarks, Dispatch Status, Business Unit, Ship-To Party Description and the item quantity column.',
  );
}

function parseCSV(text: string): Matrix {
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = '';
  let q = false;
  const cleaned = text.replace(/^\uFEFF/, '');

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (q) {
      if (ch === '"') {
        if (cleaned[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          q = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      q = true;
    } else if (ch === ',') {
      row.push(cur);
      cur = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && cleaned[i + 1] === '\n') i++;
      row.push(cur);
      rows.push(row);
      row = [];
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur !== '' || row.length) {
    row.push(cur);
    rows.push(row);
  }

  return rows.map((r) =>
    r.map((v) =>
      v === '' ? null : /^-?\d+(\.\d+)?$/.test(v) ? parseFloat(v) : v,
    ),
  );
}

function toISO(v: CellValue): string {
  if (v == null || v === '') return '';
  if (typeof v === 'number') {
    if (v > 20000 && v < 80000) {
      return new Date(Math.round((Math.floor(v) - 25569) * 864e5)).toISOString().slice(0, 10);
    }
    return '';
  }
  const s = String(v).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const dmyMatch = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})/);
  if (dmyMatch) {
    const p1 = Number(dmyMatch[1]);
    const p2 = Number(dmyMatch[2]);
    const yr = dmyMatch[3];
    const [day, month] = p2 > 12 && p1 <= 12 ? [p2, p1] : [p1, p2];
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${yr}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
}

function buildDataset(matrix: Matrix): Dataset {
  const c = mapCols(matrix[0]);
  const g = (r: CellValue[], k: string): CellValue => (c[k] >= 0 ? r[c[k]] ?? null : null);
  const S2 = (v: CellValue): string =>
    v == null ? '' : String(v).split(/\s+/).filter(Boolean).join(' ');
  const Raw = (v: CellValue): string => (v == null ? '' : String(v).trim());
  const N = (v: CellValue): number => {
    if (typeof v === 'number') return Number.isNaN(v) ? 0 : v;
    const cleaned = String(v ?? '').replace(/,/g, '').trim();
    const x = parseFloat(cleaned);
    return Number.isNaN(x) ? 0 : x;
  };

  const TT: DictionaryTables = {
    bu: [],
    brand: [],
    ship: [],
    doc: [],
    whse: [],
    pack: [],
    stat: [],
    shift: [],
    scen: [],
    rem: [],
  };

  const ix = (k: keyof DictionaryTables, v: string): number => {
    const t = TT[k] as string[];
    let i = t.indexOf(v);
    if (i < 0) {
      i = t.length;
      t.push(v);
    }
    return i;
  };

  const out: RawOrderRow[] = [];
  for (let i = 1; i < matrix.length; i++) {
    const r = matrix[i];
    if (!r || g(r, 'obd') == null || g(r, 'obd') === '') continue;

    const rem = Raw(g(r, 'rem')).toUpperCase();
    const dsu = Raw(g(r, 'stat')).toUpperCase();
    const remN = S2(g(r, 'rem')).toUpperCase();
    const dsuN = S2(g(r, 'stat')).toUpperCase();
    const ds = S2(g(r, 'stat'));

    const pq = N(g(r, 'qty'));
    const pk = N(g(r, 'packed'));
    const ps = Raw(g(r, 'pack')).toUpperCase();

    const oc =
      /(OVER[\s-]*CAP|OVERCAPACITY)/.test(remN) ||
      /(OVER[\s-]*CAP|OVERCAPACITY)/.test(dsuN)
        ? 1
        : 0;
    const av =
      oc ||
      remN.includes('AVAILABLE') ||
      dsuN.includes('AVAILABLE') ||
      rem.includes('ORDER NOT GOTTEN IN THE INITIAL PLAN') ||
      dsu.includes('PGI DELAYED DUE TO OVERCAPACITY')
        ? 1
        : 0;
    const pl = remN.includes('PLANNED') ? 1 : 0;
    const disp = dsuN.includes('DISPATCHED') ? 1 : 0;
    const ppc = ps.includes('COMPLET') || (pk >= pq && pq > 0) ? 1 : 0;
    const nx = av && !oc ? 1 : 0;
    const pd = toISO(g(r, 'pdate'));
    const createdOn = toISO(g(r, 'created'));
    const shf = S2(g(r, 'shift')).toUpperCase();
    const scenVal = S2(g(r, 'scen'));
    const shipVal = S2(g(r, 'ship')) || S2(g(r, 'shipCode'));
    const remLabel = S2(g(r, 'rem'));
    const extraSearch = [
      S2(g(r, 'erp')),
      S2(g(r, 'route')),
      S2(g(r, 'shipCode')),
      S2(g(r, 'comments')),
      S2(g(r, 'mdc')),
      remLabel,
    ]
      .filter(Boolean)
      .join(' ');

    out.push([
      S2(g(r, 'obd')),
      ix('bu', S2(g(r, 'bu'))),
      ix('brand', S2(g(r, 'brand'))),
      ix('ship', shipVal),
      toISO(g(r, 'date')),
      pq,
      pk,
      N(g(r, 'ct')),
      N(g(r, 'cap')),
      ix('pack', S2(g(r, 'pack'))),
      ix('doc', S2(g(r, 'doc'))),
      ix('whse', S2(g(r, 'whse'))),
      nx,
      pl,
      disp,
      ppc,
      ix('stat', ds),
      oc,
      pd,
      shf ? ix('shift', shf) : -1,
      scenVal ? ix('scen', scenVal) : -1,
      createdOn,
      extraSearch || undefined,
      remLabel ? ix('rem', remLabel) : -1,
    ]);
  }

  if (!out.length) {
    throw new Error('The data sheet has no order rows.');
  }

  return { T: TT, R: out };
}

export async function loadSpreadsheetFile(file: File): Promise<{
  dataset: Dataset;
  sheet: string;
  stampText: string;
  label: string;
}> {
  let matrix: Matrix;
  let sheet = '';

  if (/\.csv$/i.test(file.name)) {
    const rawCsv = parseCSV(await file.text());
    const hdrIdx = rawCsv.slice(0, 10).findIndex((r) => hasHeaders(r));
    if (hdrIdx < 0) {
      throw new Error(
        'The CSV needs a header row with Remarks, Dispatch Status, Business Unit, Ship-To Party Description and the item quantity column.',
      );
    }
    matrix = rawCsv.slice(hdrIdx);
  } else {
    const res = await readSheets(await file.arrayBuffer());
    matrix = res.matrix;
    sheet = res.name;
  }

  const dataset = buildDataset(matrix);
  const now = new Date();
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  let hours = now.getHours();
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  const stampText = `${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}  ${String(
    hours,
  ).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')} ${ampm}`;
  const label = file.name.length > 34 ? `${file.name.slice(0, 31)}…` : file.name;

  return { dataset, sheet, stampText, label };
}
