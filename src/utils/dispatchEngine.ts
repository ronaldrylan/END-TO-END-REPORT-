import type {
  AggregatedMetrics,
  AvailableDetailRow,
  AvailableMetricsResult,
  AvailableSummaryRow,
  AvailDateFilter,
  AvailGroupBy,
  Dataset,
  FilterState,
  PlanBasis,
  RawOrderRow,
  TrendBucket,
  TrendGrain,
} from '../types/dispatch';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const DOC_SCENARIO_LABELS: Record<string, string> = {
  ZRLO: 'ZRLO · Retail Local',
  ZFTH: 'ZFTH · Flow-Through',
  ZWHL: 'ZWHL · Wholesale',
  ZXDK: 'ZXDK · Cross-Dock',
  ZREX: 'ZREX · Retail Export',
  ZICK: 'ZICK · Intercompany',
  OUTB: 'OUTB · Outbound',
};

export function getScenarioLabel(dataset: Dataset, row: RawOrderRow): string {
  const scenIdx = row[20];
  if (typeof scenIdx === 'number' && scenIdx >= 0 && dataset.T.scen?.[scenIdx]) {
    return dataset.T.scen[scenIdx];
  }
  const doc = dataset.T.doc[row[10]] || '';
  if (doc) {
    return DOC_SCENARIO_LABELS[doc] || doc;
  }
  const bu = dataset.T.bu[row[1]] || '';
  if (bu.endsWith('-WHL')) return 'Wholesale';
  if (bu.endsWith('-RET') || bu.endsWith('-SM')) return 'Retail';
  return 'Standard';
}

export function getAllScenarios(dataset: Dataset): string[] {
  const set = new Set<string>();
  for (const r of dataset.R) {
    set.add(getScenarioLabel(dataset, r));
  }
  return [...set].filter(Boolean).sort();
}

export function fmt(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

export function pct(n: number, decimals = 1): string {
  return `${(n * 100).toFixed(decimals)}%`;
}

export function pctSmart(n: number): string {
  const decimals = n < 0.1 ? 1 : n >= 1 ? 0 : (n * 100) % 1 === 0 ? 0 : 1;
  return pct(n, decimals);
}

export function shortNum(n: number): string {
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace('.0', '')}k`;
  return String(Math.round(n));
}

export function fmtDate(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  const day = Number(parts[2]);
  const monthIdx = Number(parts[1]) - 1;
  return `${day} ${MONTHS[monthIdx] || ''} ${parts[0]}`.trim();
}

export function niceText(s: string): string {
  return s.replace(/affacted/g, 'affected').replace(/beeing/g, 'being');
}

export function niceMax(v: number): { max: number; ticks: number } {
  if (v <= 0) return { max: 1, ticks: 2 };
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const f = v / p;
  const steps: Array<[number, number]> = [
    [1, 4],
    [2, 4],
    [3, 3],
    [4, 4],
    [5, 5],
    [6, 3],
    [8, 4],
    [10, 5],
  ];
  const found = steps.find((x) => f <= x[0]) || [10, 5];
  return { max: found[0] * p, ticks: found[1] };
}

export function inPlan(row: RawOrderRow, basis: PlanBasis): boolean {
  return Boolean(row[13] || (basis === 'all' && row[12]));
}

export function getDateBounds(rows: RawOrderRow[]): { min: string; max: string } {
  const dates = rows
    .map((r) => r[4])
    .filter(Boolean)
    .sort();
  return {
    min: dates[0] || '',
    max: dates[dates.length - 1] || '',
  };
}

export function filterRows(dataset: Dataset, filters: FilterState): RawOrderRow[] {
  const { T, R } = dataset;
  const buSet = new Set(filters.bus);
  const terms = filters.search.trim().toLowerCase().split(/\s+/).filter(Boolean);

  return R.filter((r) => {
    if (
      (buSet.size && !buSet.has(r[1])) ||
      (filters.brand && T.brand[r[2]] !== filters.brand) ||
      (filters.doc && T.doc[r[10]] !== filters.doc) ||
      (filters.scenario && getScenarioLabel(dataset, r) !== filters.scenario) ||
      (filters.pdate && r[18] !== filters.pdate) ||
      (filters.shift && T.shift[r[19]] !== filters.shift) ||
      (filters.from && (!r[4] || r[4] < filters.from)) ||
      (filters.to && (!r[4] || r[4] > filters.to))
    ) {
      return false;
    }

    if (!terms.length) return true;

    const haystack = [
      r[0],
      T.bu[r[1]] || '',
      T.brand[r[2]] || '',
      T.ship[r[3]] || '',
      T.doc[r[10]] || '',
      T.whse[r[11]] || '',
      T.pack[r[9]] || '',
      T.stat[r[16]] ? niceText(T.stat[r[16]]) : '',
      getScenarioLabel(dataset, r),
      r[4] || '',
      r[18] || '',
      r[21] || '',
      r[22] || '',
    ]
      .join(' ')
      .toLowerCase();

    return terms.every((term) => haystack.includes(term));
  });
}

export function calcMetrics(
  dataset: Dataset,
  rows: RawOrderRow[],
  basis: PlanBasis,
): AggregatedMetrics {
  const { T } = dataset;
  const o: AggregatedMetrics = {
    P: 0,
    U: 0,
    D: 0,
    pc: 0,
    dc: 0,
    fc: 0,
    fo: 0,
    avq: 0,
    ocq: 0,
    cap: 0,
    rate: 0,
    aff: 0,
    util: 0,
    obp: 0,
    obd: 0,
    stp: 0,
    std: 0,
    bup: 0,
    bud: 0,
    scp: 0,
    scd: 0,
    bu: [],
    scen: [],
    rs: [],
    av: [],
    aq: 0,
    adq: 0,
    ac: 0,
  };

  const uc = new Map<number, number>();
  const buMap = new Map<string, { n: string; p: number; d: number; a: number }>();
  const scenMap = new Map<string, { n: string; p: number; d: number; a: number }>();
  const rsMap = new Map<string, number>();
  const avMap = new Map<string, AggregatedMetrics['av'][number]>();

  const obp = new Set<string>();
  const obd = new Set<string>();
  const stp = new Set<number>();
  const std = new Set<number>();
  const bup = new Set<number>();
  const bud = new Set<number>();
  const scp = new Set<string>();
  const scd = new Set<string>();

  for (const r of rows) {
    const q = r[5];
    const pk = r[6];
    const ct = r[7];
    const cap = r[8];
    const nx = r[12];
    const pl = r[13];
    const disp = r[14];
    const ppc = r[15];
    const oc = r[17];

    const shipS = T.ship[r[3]];
    const buS = T.bu[r[1]] || 'Unassigned';
    const scenS = getScenarioLabel(dataset, r);

    if (pl && shipS) {
      const prev = uc.get(r[3]);
      uc.set(r[3], prev !== undefined ? Math.max(prev, cap) : cap);
    }

    if (nx || oc) {
      const src = nx ? 'Next schedules' : 'Over-cap';
      const w = T.whse[r[11]] || 'Standard';
      const dq = disp ? (pk > 0 ? pk : q) : 0;
      const key = `${src}|${w}|${buS}|${scenS}`;
      let a = avMap.get(key);
      if (!a) {
        a = { src, w, bu: buS, scen: scenS, q: 0, d: 0, c: 0 };
        avMap.set(key, a);
      }
      a.q += q;
      a.d += dq;
      a.c += ct;
      if (nx) o.avq += q;
      else o.ocq += q;
    }

    if (inPlan(r, basis)) {
      o.P += q;
      o.pc += ct;
      if (r[0]) obp.add(r[0]);
      if (shipS) stp.add(r[3]);
      if (T.bu[r[1]]) bup.add(r[1]);
      if (scenS) scp.add(scenS);

      if (disp) {
        const qc = pk > 0 ? pk : q;
        o.D += qc;
        o.dc += ct;
        if (r[0]) obd.add(r[0]);
        if (shipS) std.add(r[3]);
        if (T.bu[r[1]]) bud.add(r[1]);
        if (scenS) scd.add(scenS);

        let b = buMap.get(buS);
        if (!b) {
          b = { n: buS, p: 0, d: 0, a: 0 };
          buMap.set(buS, b);
        }
        b.p += q;
        b.d += qc;

        let sc = scenMap.get(scenS);
        if (!sc) {
          sc = { n: scenS, p: 0, d: 0, a: 0 };
          scenMap.set(scenS, sc);
        }
        sc.p += q;
        sc.d += qc;
      } else if (!nx) {
        o.U += q;
        if (ppc) {
          o.fc += ct > 0 ? ct : q;
          o.fo++;
        }
        const rawStat = T.stat[r[16]];
        const rn = rawStat
          ? niceText(rawStat)
          : !ppc
            ? 'Picking Delays / Packing Incomplete'
            : 'Store Capacity Exceeded';
        rsMap.set(rn, (rsMap.get(rn) || 0) + q);

        let b = buMap.get(buS);
        if (!b) {
          b = { n: buS, p: 0, d: 0, a: 0 };
          buMap.set(buS, b);
        }
        b.p += q;
        b.a += q;

        let sc = scenMap.get(scenS);
        if (!sc) {
          sc = { n: scenS, p: 0, d: 0, a: 0 };
          scenMap.set(scenS, sc);
        }
        sc.p += q;
        sc.a += q;
      }
    }
  }

  uc.forEach((v) => {
    o.cap += v;
  });

  o.rate = o.P ? o.D / o.P : 0;
  o.aff = o.P ? o.U / o.P : 0;
  o.util = o.cap ? o.D / o.cap : 0;
  o.obp = obp.size;
  o.obd = obd.size;
  o.stp = stp.size;
  o.std = std.size;
  o.bup = bup.size;
  o.bud = bud.size;
  o.scp = scp.size;
  o.scd = scd.size;

  o.bu = [...buMap.values()];
  o.scen = [...scenMap.values()].sort((a, b) => b.p - a.p);
  o.rs = [...rsMap.entries()]
    .map(([n, q]) => ({ n, q }))
    .sort((a, b) => b.q - a.q);
  o.av = [...avMap.values()];
  o.aq = o.av.reduce((s, a) => s + a.q, 0);
  o.adq = o.av.reduce((s, a) => s + a.d, 0);
  o.ac = o.av.reduce((s, a) => s + a.c, 0);

  return o;
}

export function buildReasonClasses(dataset: Dataset): Record<string, number> {
  const map: Record<string, number> = {};
  const all = calcMetrics(dataset, dataset.R, 'initial');
  all.rs.forEach((r, i) => {
    map[r.n] = Math.min(i + 1, 3);
  });
  return map;
}

export function buildTrendBuckets(
  rows: RawOrderRow[],
  basis: PlanBasis,
  grain: TrendGrain,
): TrendBucket[] {
  const m = new Map<string, { k: string; d: number; a: number; p: number }>();

  for (const r of rows) {
    if (!inPlan(r, basis) || !r[4]) continue;
    let k = r[4];
    if (grain === 'week') {
      const d = new Date(`${r[4]}T00:00:00Z`);
      d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
      k = d.toISOString().slice(0, 10);
    } else if (grain === 'month') {
      k = r[4].slice(0, 7);
    }

    let bucket = m.get(k);
    if (!bucket) {
      bucket = { k, d: 0, a: 0, p: 0 };
      m.set(k, bucket);
    }
    bucket.p += r[5];
    if (r[14]) {
      bucket.d += r[6] > 0 ? r[6] : r[5];
    } else if (!r[12]) {
      bucket.a += r[5];
    }
  }

  return [...m.values()]
    .sort((a, b) => (a.k < b.k ? -1 : 1))
    .filter((x) => x.d || x.a)
    .map((x) => {
      const p = x.k.split('-');
      const monthName = MONTHS[Number(p[1]) - 1] || '';
      if (grain === 'month') {
        return {
          ...x,
          label: `${monthName} ${p[0].slice(2)}`,
          full: `${monthName} ${p[0]}`,
        };
      }
      return {
        ...x,
        label: `${Number(p[2])} ${monthName}`,
        full: `${grain === 'week' ? 'Week of ' : ''}${Number(p[2])} ${monthName} ${p[0]}`,
      };
    });
}

export function calcAvailableMetrics(
  dataset: Dataset,
  rows: RawOrderRow[],
  availFilter: AvailDateFilter,
): AvailableMetricsResult {
  const { T } = dataset;
  const avMap = new Map<string, AvailableDetailRow>();
  let avq = 0;
  let ocq = 0;
  let depMin = '';
  let depMax = '';
  let createdMin = '';
  let createdMax = '';
  let hasCreatedDates = false;

  for (const r of rows) {
    const nx = r[12];
    const oc = r[17];
    if (!nx && !oc) continue;

    const dep = r[4] || '';
    const created = r[21] || '';

    if (dep) {
      if (!depMin || dep < depMin) depMin = dep;
      if (!depMax || dep > depMax) depMax = dep;
    }
    if (created) {
      hasCreatedDates = true;
      if (!createdMin || created < createdMin) createdMin = created;
      if (!createdMax || created > createdMax) createdMax = created;
    }

    if (availFilter.depFrom && (!dep || dep < availFilter.depFrom)) continue;
    if (availFilter.depTo && (!dep || dep > availFilter.depTo)) continue;
    if (availFilter.createdFrom && (!created || created < availFilter.createdFrom)) continue;
    if (availFilter.createdTo && (!created || created > availFilter.createdTo)) continue;

    const q = r[5];
    const pk = r[6];
    const ct = r[7];
    const disp = r[14];
    const src = nx ? 'Next schedules' : 'Over-cap';
    const w = T.whse[r[11]] || 'Standard';
    const buS = T.bu[r[1]] || 'Unassigned';
    const scenS = getScenarioLabel(dataset, r);
    const dq = disp ? (pk > 0 ? pk : q) : 0;

    const key = `${src}|${w}|${buS}|${scenS}`;
    let a = avMap.get(key);
    if (!a) {
      a = { src, w, bu: buS, scen: scenS, q: 0, d: 0, c: 0 };
      avMap.set(key, a);
    }
    a.q += q;
    a.d += dq;
    a.c += ct;
    if (nx) avq += q;
    else ocq += q;
  }

  const av = [...avMap.values()];
  return {
    av,
    avq,
    ocq,
    aq: av.reduce((s, a) => s + a.q, 0),
    adq: av.reduce((s, a) => s + a.d, 0),
    ac: av.reduce((s, a) => s + a.c, 0),
    depBounds: { min: depMin, max: depMax },
    createdBounds: { min: createdMin, max: createdMax },
    hasCreatedDates,
  };
}

export function buildAvailableSummary(
  source: Pick<AggregatedMetrics, 'av'>,
  groupBy: AvailGroupBy,
): AvailableSummaryRow[] {
  const map = new Map<string, AvailableSummaryRow>();
  for (const a of source.av) {
    const l1 = groupBy === 'type' ? a.w : groupBy === 'bu' ? a.bu : a.scen;
    const key = `${l1}|${a.src}`;
    let existing = map.get(key);
    if (!existing) {
      existing = { l1, l2: a.src, q: 0, d: 0, c: 0 };
      map.set(key, existing);
    }
    existing.q += a.q;
    existing.d += a.d;
    existing.c += a.c;
  }

  const list = [...map.values()];
  if (groupBy === 'type') {
    return list.sort((a, b) =>
      a.l1 < b.l1 ? 1 : a.l1 > b.l1 ? -1 : b.q - a.q,
    );
  }
  return list.sort((a, b) => b.q - a.q);
}
