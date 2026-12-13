import type {
  AgeingBasis,
  AgeingBucketKey,
  AgeingGroupMode,
  AgeingMetricKey,
  Dataset,
  RawOrderRow,
} from '../types/dispatch';
import { getScenarioLabel, niceText } from './dispatchEngine';

export interface AgeingBucketMeta {
  key: AgeingBucketKey;
  label: string;
  shortLabel: string;
  headerBg: string;
  headerText: string;
  darkHeaderBg: string;
  darkHeaderText: string;
}

export const AGEING_BUCKETS: AgeingBucketMeta[] = [
  {
    key: 'h24',
    label: '24 Hrs',
    shortLabel: '24 Hrs',
    headerBg: '#1f5425',
    headerText: '#ffffff',
    darkHeaderBg: '#194a20',
    darkHeaderText: '#ecfdf5',
  },
  {
    key: 'd1',
    label: '1 Day',
    shortLabel: '1 Day',
    headerBg: '#1f5425',
    headerText: '#ffffff',
    darkHeaderBg: '#194a20',
    darkHeaderText: '#ecfdf5',
  },
  {
    key: 'd2',
    label: '2 Days',
    shortLabel: '2 Days',
    headerBg: '#1f5425',
    headerText: '#ffffff',
    darkHeaderBg: '#194a20',
    darkHeaderText: '#ecfdf5',
  },
  {
    key: 'd3_4',
    label: '3 - 4 Days',
    shortLabel: '3-4 Days',
    headerBg: '#d9ead3',
    headerText: '#143618',
    darkHeaderBg: '#234229',
    darkHeaderText: '#d9f99d',
  },
  {
    key: 'd5_6',
    label: '5 - 6 Days',
    shortLabel: '5-6 Days',
    headerBg: '#e2efd9',
    headerText: '#143618',
    darkHeaderBg: '#29482e',
    darkHeaderText: '#dcfce7',
  },
  {
    key: 'd7_9',
    label: '7 - 9 Days',
    shortLabel: '7-9 Days',
    headerBg: '#fff200',
    headerText: '#1f1a00',
    darkHeaderBg: '#854d0e',
    darkHeaderText: '#fef08a',
  },
  {
    key: 'd10_15',
    label: '10 - 15 Days',
    shortLabel: '10-15 Days',
    headerBg: '#ffd966',
    headerText: '#2b1b00',
    darkHeaderBg: '#92400e',
    darkHeaderText: '#fde68a',
  },
  {
    key: 'd16_30',
    label: '16 - 30 Days',
    shortLabel: '16-30 Days',
    headerBg: '#f6b26b',
    headerText: '#2c1400',
    darkHeaderBg: '#9a3412',
    darkHeaderText: '#fed7aa',
  },
  {
    key: 'gt1m',
    label: '> 1 Month',
    shortLabel: '> 1 Month',
    headerBg: '#e00000',
    headerText: '#ffffff',
    darkHeaderBg: '#991b1b',
    darkHeaderText: '#fee2e2',
  },
];

export type BucketCounts = Record<AgeingBucketKey, number>;

export function emptyBuckets(): BucketCounts {
  return {
    h24: 0,
    d1: 0,
    d2: 0,
    d3_4: 0,
    d5_6: 0,
    d7_9: 0,
    d10_15: 0,
    d16_30: 0,
    gt1m: 0,
  };
}

export function isNotFinalDispatched(dataset: Dataset, row: RawOrderRow): boolean {
  const rawStat = (dataset.T.stat[row[16]] || '').trim();
  if (!rawStat) {
    return row[14] === 0;
  }
  return !/^final\s*dispatched$/i.test(rawStat);
}

export function getRowRemarks(dataset: Dataset, row: RawOrderRow): string {
  const remIdx = row[23];
  if (typeof remIdx === 'number' && remIdx >= 0 && dataset.T.rem?.[remIdx]) {
    return niceText(dataset.T.rem[remIdx]);
  }
  if (row[17]) return 'Over-Cap';
  if (row[12]) return 'Available';
  if (row[13]) return 'Planned';
  return 'Pending';
}

function parseIsoMs(iso: string | undefined): number | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const ms = Date.parse(`${iso}T00:00:00Z`);
  return Number.isNaN(ms) ? null : ms;
}

export function diffDays(fromIso: string | undefined, toIso: string | undefined): number | null {
  const a = parseIsoMs(fromIso);
  const b = parseIsoMs(toIso);
  if (a === null || b === null) return null;
  return Math.round((b - a) / 864e5);
}

export function bucketForDays(days: number | null): AgeingBucketKey {
  if (days === null || days <= 0) return 'h24';
  if (days === 1) return 'd1';
  if (days === 2) return 'd2';
  if (days <= 4) return 'd3_4';
  if (days <= 6) return 'd5_6';
  if (days <= 9) return 'd7_9';
  if (days <= 15) return 'd10_15';
  if (days <= 30) return 'd16_30';
  return 'gt1m';
}

export function getSuggestedAsOfDate(rows: RawOrderRow[]): string {
  let maxPlanned = '';
  let maxAny = '';
  for (const r of rows) {
    if (r[18] && r[18] > maxPlanned) maxPlanned = r[18];
    if (r[4] && r[4] > maxAny) maxAny = r[4];
    if (r[21] && r[21] > maxAny) maxAny = r[21];
  }
  if (maxPlanned) return maxPlanned;
  if (maxAny) return maxAny;
  return new Date().toISOString().slice(0, 10);
}

export interface PendingOrderRecord {
  idx: number;
  obd: string;
  bu: string;
  brand: string;
  shipTo: string;
  docType: string;
  scenario: string;
  whse: string;
  createdDate: string;
  deliveryDate: string;
  plannedDate: string;
  shift: string;
  createdAgeDays: number | null;
  deliveryAgeDays: number | null;
  spanDays: number | null;
  activeDays: number | null;
  activeBucket: AgeingBucketKey;
  qty: number;
  packedQty: number;
  openQty: number;
  cartons: number;
  packStatus: string;
  dispatchStatus: string;
  remarks: string;
}

export interface PendingFilterState {
  bu: string;
  scenario: string;
  whse: string;
  plannedDate: string;
  shift: string;
  packStatus: string;
  dispatchStatus: string;
  remarks: string;
  search: string;
}

export interface MatrixSubRow {
  subKey: string;
  buckets: BucketCounts;
  total: number;
  qty: number;
  packedQty: number;
  cartons: number;
  orders: number;
}

export interface MatrixGroup {
  groupKey: string;
  rows: MatrixSubRow[];
  buckets: BucketCounts;
  total: number;
  qty: number;
  packedQty: number;
  cartons: number;
  orders: number;
}

export interface DimensionSummaryRow {
  name: string;
  orders: number;
  lines: number;
  qty: number;
  packedQty: number;
  openQty: number;
  cartons: number;
  packRate: number;
  avgDeliveryAge: number | null;
  avgCreatedAge: number | null;
}

export interface PendingAnalysisResult {
  records: PendingOrderRecord[];
  allNonDispatchedCount: number;
  hasCreatedDates: boolean;
  hasDeliveryDates: boolean;
  hasPlannedDates: boolean;
  hasShifts: boolean;
  missingActiveDateCount: number;
  kpis: {
    lineCount: number;
    uniqueObds: number;
    totalQty: number;
    packedQty: number;
    openQty: number;
    cartons: number;
    packRate: number;
    aged7PlusQty: number;
    aged7PlusPct: number;
    avgDeliveryAge: number | null;
    avgCreatedAge: number | null;
  };
  matrix: {
    groups: MatrixGroup[];
    grandBuckets: BucketCounts;
    grandTotal: number;
  };
  byBU: DimensionSummaryRow[];
  byScenario: DimensionSummaryRow[];
  byWhse: DimensionSummaryRow[];
  byPlannedDate: DimensionSummaryRow[];
  byShift: DimensionSummaryRow[];
  byPackStatus: DimensionSummaryRow[];
  byDispatchStatus: DimensionSummaryRow[];
  filterOptions: {
    bus: string[];
    scenarios: string[];
    whses: string[];
    plannedDates: string[];
    shifts: string[];
    packStatuses: string[];
    dispatchStatuses: string[];
    remarks: string[];
  };
}

export function buildPendingRecords(
  dataset: Dataset,
  basis: AgeingBasis,
  asOfDate: string,
): {
  records: PendingOrderRecord[];
  hasCreatedDates: boolean;
  hasDeliveryDates: boolean;
  hasPlannedDates: boolean;
  hasShifts: boolean;
  filterOptions: PendingAnalysisResult['filterOptions'];
} {
  const { T, R } = dataset;
  const records: PendingOrderRecord[] = [];
  let hasCreatedDates = false;
  let hasDeliveryDates = false;
  let hasPlannedDates = false;
  let hasShifts = false;

  const bus = new Set<string>();
  const scenarios = new Set<string>();
  const whses = new Set<string>();
  const plannedDates = new Set<string>();
  const shifts = new Set<string>();
  const packStatuses = new Set<string>();
  const dispatchStatuses = new Set<string>();
  const remarksSet = new Set<string>();

  for (let i = 0; i < R.length; i++) {
    const r = R[i];
    if (!isNotFinalDispatched(dataset, r)) continue;

    const bu = T.bu[r[1]] || 'No BU';
    const brand = T.brand[r[2]] || '-';
    const shipTo = T.ship[r[3]] || '-';
    const docType = T.doc[r[10]] || '-';
    const scenario = getScenarioLabel(dataset, r) || 'Standard';
    const whse = T.whse[r[11]] || 'Standard';
    const packStatus = T.pack[r[9]] || 'Unknown';
    const rawStat = T.stat[r[16]] || 'Pending';
    const dispatchStatus = niceText(rawStat);
    const remarks = getRowRemarks(dataset, r);

    const createdDate = r[21] || '';
    const deliveryDate = r[4] || '';
    const plannedDate = r[18] || '';
    const rawShift = r[19] >= 0 ? T.shift[r[19]] || '' : '';
    const shift = rawShift || 'No Shift';
    if (createdDate) hasCreatedDates = true;
    if (deliveryDate) hasDeliveryDates = true;
    if (plannedDate) hasPlannedDates = true;
    if (rawShift) hasShifts = true;

    const createdAgeDays = diffDays(createdDate, asOfDate);
    const deliveryAgeDays = diffDays(deliveryDate, asOfDate);
    const spanDays = diffDays(createdDate, deliveryDate);

    const activeDays =
      basis === 'created'
        ? createdAgeDays
        : basis === 'span'
          ? spanDays
          : deliveryAgeDays;

    const qty = r[5];
    const packedQty = r[6];
    const openQty = Math.max(qty - packedQty, 0);
    const cartons = r[7];

    bus.add(bu);
    scenarios.add(scenario);
    whses.add(whse);
    plannedDates.add(plannedDate || 'Unplanned');
    shifts.add(shift);
    packStatuses.add(packStatus);
    dispatchStatuses.add(dispatchStatus);
    remarksSet.add(remarks);

    records.push({
      idx: i,
      obd: r[0],
      bu,
      brand,
      shipTo,
      docType,
      scenario,
      whse,
      createdDate,
      deliveryDate,
      plannedDate,
      shift,
      createdAgeDays,
      deliveryAgeDays,
      spanDays,
      activeDays,
      activeBucket: bucketForDays(activeDays),
      qty,
      packedQty,
      openQty,
      cartons,
      packStatus,
      dispatchStatus,
      remarks,
    });
  }

  return {
    records,
    hasCreatedDates,
    hasDeliveryDates,
    hasPlannedDates,
    hasShifts,
    filterOptions: {
      bus: [...bus].sort(),
      scenarios: [...scenarios].sort(),
      whses: [...whses].sort(),
      plannedDates: [...plannedDates].sort((a, b) => {
        if (a === 'Unplanned') return 1;
        if (b === 'Unplanned') return -1;
        return b.localeCompare(a);
      }),
      shifts: [...shifts].sort((a, b) => {
        if (a === 'No Shift') return 1;
        if (b === 'No Shift') return -1;
        return a.localeCompare(b);
      }),
      packStatuses: [...packStatuses].sort(),
      dispatchStatuses: [...dispatchStatuses].sort(),
      remarks: [...remarksSet].sort(),
    },
  };
}

export function filterPendingRecords(
  records: PendingOrderRecord[],
  pf: PendingFilterState,
): PendingOrderRecord[] {
  const terms = pf.search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return records.filter((rec) => {
    if (pf.bu && rec.bu !== pf.bu) return false;
    if (pf.scenario && rec.scenario !== pf.scenario) return false;
    if (pf.whse && rec.whse !== pf.whse) return false;
    if (pf.plannedDate) {
      const pVal = rec.plannedDate || 'Unplanned';
      if (pVal !== pf.plannedDate) return false;
    }
    if (pf.shift && rec.shift !== pf.shift) return false;
    if (pf.packStatus && rec.packStatus !== pf.packStatus) return false;
    if (pf.dispatchStatus && rec.dispatchStatus !== pf.dispatchStatus) return false;
    if (pf.remarks && rec.remarks !== pf.remarks) return false;
    if (!terms.length) return true;
    const hay = [
      rec.obd,
      rec.bu,
      rec.brand,
      rec.shipTo,
      rec.docType,
      rec.scenario,
      rec.whse,
      rec.plannedDate || 'unplanned',
      rec.shift,
      rec.packStatus,
      rec.dispatchStatus,
      rec.remarks,
      rec.createdDate,
      rec.deliveryDate,
    ]
      .join(' ')
      .toLowerCase();
    return terms.every((t) => hay.includes(t));
  });
}

function metricValue(rec: PendingOrderRecord, metric: AgeingMetricKey): number {
  switch (metric) {
    case 'packed':
      return rec.packedQty;
    case 'openQty':
      return rec.openQty;
    case 'cartons':
      return rec.cartons;
    case 'orders':
      return 1;
    case 'qty':
    default:
      return rec.qty;
  }
}

function summarizeDimension(
  records: PendingOrderRecord[],
  keyFn: (r: PendingOrderRecord) => string,
): DimensionSummaryRow[] {
  const map = new Map<
    string,
    {
      name: string;
      obds: Set<string>;
      lines: number;
      qty: number;
      packedQty: number;
      openQty: number;
      cartons: number;
      delivSum: number;
      delivCount: number;
      createdSum: number;
      createdCount: number;
    }
  >();

  for (const r of records) {
    const name = keyFn(r) || '-';
    let entry = map.get(name);
    if (!entry) {
      entry = {
        name,
        obds: new Set<string>(),
        lines: 0,
        qty: 0,
        packedQty: 0,
        openQty: 0,
        cartons: 0,
        delivSum: 0,
        delivCount: 0,
        createdSum: 0,
        createdCount: 0,
      };
      map.set(name, entry);
    }
    if (r.obd) entry.obds.add(r.obd);
    entry.lines += 1;
    entry.qty += r.qty;
    entry.packedQty += r.packedQty;
    entry.openQty += r.openQty;
    entry.cartons += r.cartons;
    if (r.deliveryAgeDays !== null) {
      entry.delivSum += r.deliveryAgeDays;
      entry.delivCount += 1;
    }
    if (r.createdAgeDays !== null) {
      entry.createdSum += r.createdAgeDays;
      entry.createdCount += 1;
    }
  }

  return [...map.values()]
    .map((e) => ({
      name: e.name,
      orders: e.obds.size || e.lines,
      lines: e.lines,
      qty: e.qty,
      packedQty: e.packedQty,
      openQty: e.openQty,
      cartons: e.cartons,
      packRate: e.qty ? e.packedQty / e.qty : 0,
      avgDeliveryAge: e.delivCount ? e.delivSum / e.delivCount : null,
      avgCreatedAge: e.createdCount ? e.createdSum / e.createdCount : null,
    }))
    .sort((a, b) => b.qty - a.qty);
}

export function analyzePendingRecords(
  filtered: PendingOrderRecord[],
  allCount: number,
  hasCreatedDates: boolean,
  hasDeliveryDates: boolean,
  hasPlannedDates: boolean,
  hasShifts: boolean,
  filterOptions: PendingAnalysisResult['filterOptions'],
  groupMode: AgeingGroupMode,
  metric: AgeingMetricKey,
): PendingAnalysisResult {
  const obds = new Set<string>();
  let totalQty = 0;
  let packedQty = 0;
  let openQty = 0;
  let cartons = 0;
  let aged7PlusQty = 0;
  let delivSum = 0;
  let delivCnt = 0;
  let createdSum = 0;
  let createdCnt = 0;
  let missingActiveDateCount = 0;

  const grandBuckets = emptyBuckets();
  let grandTotal = 0;

  const groupMap = new Map<
    string,
    {
      groupKey: string;
      rowsMap: Map<string, MatrixSubRow>;
      buckets: BucketCounts;
      total: number;
      qty: number;
      packedQty: number;
      cartons: number;
      orders: number;
    }
  >();

  for (const r of filtered) {
    if (r.obd) obds.add(r.obd);
    totalQty += r.qty;
    packedQty += r.packedQty;
    openQty += r.openQty;
    cartons += r.cartons;

    if (
      r.activeBucket === 'd7_9' ||
      r.activeBucket === 'd10_15' ||
      r.activeBucket === 'd16_30' ||
      r.activeBucket === 'gt1m'
    ) {
      aged7PlusQty += r.qty;
    }

    if (r.deliveryAgeDays !== null) {
      delivSum += r.deliveryAgeDays;
      delivCnt += 1;
    }
    if (r.createdAgeDays !== null) {
      createdSum += r.createdAgeDays;
      createdCnt += 1;
    }
    if (r.activeDays === null) {
      missingActiveDateCount += 1;
    }

    const groupKey =
      groupMode === 'scen_bu'
        ? r.scenario
        : groupMode === 'shift_bu'
          ? r.shift
          : groupMode === 'pdate_shift'
            ? r.plannedDate || 'Unplanned'
            : r.whse;
    const subKey =
      groupMode === 'whse_scen'
        ? r.scenario
        : groupMode === 'pdate_shift'
          ? r.shift
          : r.bu;

    let grp = groupMap.get(groupKey);
    if (!grp) {
      grp = {
        groupKey,
        rowsMap: new Map(),
        buckets: emptyBuckets(),
        total: 0,
        qty: 0,
        packedQty: 0,
        cartons: 0,
        orders: 0,
      };
      groupMap.set(groupKey, grp);
    }

    let sub = grp.rowsMap.get(subKey);
    if (!sub) {
      sub = {
        subKey,
        buckets: emptyBuckets(),
        total: 0,
        qty: 0,
        packedQty: 0,
        cartons: 0,
        orders: 0,
      };
      grp.rowsMap.set(subKey, sub);
    }

    const val = metricValue(r, metric);
    sub.buckets[r.activeBucket] += val;
    sub.total += val;
    sub.qty += r.qty;
    sub.packedQty += r.packedQty;
    sub.cartons += r.cartons;
    sub.orders += 1;

    grp.buckets[r.activeBucket] += val;
    grp.total += val;
    grp.qty += r.qty;
    grp.packedQty += r.packedQty;
    grp.cartons += r.cartons;
    grp.orders += 1;

    grandBuckets[r.activeBucket] += val;
    grandTotal += val;
  }

  const groups: MatrixGroup[] = [...groupMap.values()]
    .map((g) => ({
      groupKey: g.groupKey,
      rows: [...g.rowsMap.values()].sort((a, b) => b.total - a.total || a.subKey.localeCompare(b.subKey)),
      buckets: g.buckets,
      total: g.total,
      qty: g.qty,
      packedQty: g.packedQty,
      cartons: g.cartons,
      orders: g.orders,
    }))
    .sort((a, b) => {
      if (groupMode === 'pdate_shift') {
        if (a.groupKey === 'Unplanned' && b.groupKey !== 'Unplanned') return 1;
        if (b.groupKey === 'Unplanned' && a.groupKey !== 'Unplanned') return -1;
        return b.groupKey.localeCompare(a.groupKey);
      }
      return b.total - a.total || a.groupKey.localeCompare(b.groupKey);
    });

  const byPlannedDate = summarizeDimension(filtered, (r) => r.plannedDate || 'Unplanned').sort(
    (a, b) => {
      if (a.name === 'Unplanned' && b.name !== 'Unplanned') return 1;
      if (b.name === 'Unplanned' && a.name !== 'Unplanned') return -1;
      return b.name.localeCompare(a.name);
    },
  );

  return {
    records: filtered,
    allNonDispatchedCount: allCount,
    hasCreatedDates,
    hasDeliveryDates,
    hasPlannedDates,
    hasShifts,
    missingActiveDateCount,
    kpis: {
      lineCount: filtered.length,
      uniqueObds: obds.size || filtered.length,
      totalQty,
      packedQty,
      openQty,
      cartons,
      packRate: totalQty ? packedQty / totalQty : 0,
      aged7PlusQty,
      aged7PlusPct: totalQty ? aged7PlusQty / totalQty : 0,
      avgDeliveryAge: delivCnt ? delivSum / delivCnt : null,
      avgCreatedAge: createdCnt ? createdSum / createdCnt : null,
    },
    matrix: {
      groups,
      grandBuckets,
      grandTotal,
    },
    byBU: summarizeDimension(filtered, (r) => r.bu),
    byScenario: summarizeDimension(filtered, (r) => r.scenario),
    byWhse: summarizeDimension(filtered, (r) => r.whse),
    byPlannedDate,
    byShift: summarizeDimension(filtered, (r) => r.shift || 'No Shift'),
    byPackStatus: summarizeDimension(filtered, (r) => r.packStatus),
    byDispatchStatus: summarizeDimension(filtered, (r) => r.dispatchStatus),
    filterOptions,
  };
}
