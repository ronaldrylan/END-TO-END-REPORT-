export interface DictionaryTables {
  bu: string[];
  brand: string[];
  ship: string[];
  doc: string[];
  whse: string[];
  pack: string[];
  stat: string[];
  shift: string[];
  scen?: string[];
  rem?: string[];
}

/**
 * Tuple indices:
 * 0: obd (string)
 * 1: bu index (number)
 * 2: brand index (number)
 * 3: ship index (number)
 * 4: route departure date YYYY-MM-DD (string)
 * 5: planned item qty (number)
 * 6: packed qty (number)
 * 7: cartons (number)
 * 8: store capacity / Col AH (number)
 * 9: packing status index (number)
 * 10: doc type index (number)
 * 11: whse proc type index (number)
 * 12: nextSched flag 0|1
 * 13: initialPlanned flag 0|1
 * 14: dispatched flag 0|1
 * 15: pickpackDone flag 0|1
 * 16: dispatch status index (number)
 * 17: overCap flag 0|1
 * 18: planned date YYYY-MM-DD (string)
 * 19: shift index (-1 if none)
 * 20: optional business scenario index (-1 or undefined if derived)
 * 21: optional created on date YYYY-MM-DD from Column H (string)
 * 22: optional extra searchable columns (ERP Document, Route, Ship-To code, comments)
 * 23: optional remarks index (-1 or undefined if derived)
 */
export type RawOrderRow = [
  string,
  number,
  number,
  number,
  string,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  string,
  number,
  number?,
  string?,
  string?,
  number?,
];

export interface Dataset {
  T: DictionaryTables;
  R: RawOrderRow[];
}

export type AppPage = 'overview' | 'pending';
export type AgeingBasis = 'delivery' | 'created' | 'span';
export type AgeingGroupMode =
  | 'whse_bu'
  | 'scen_bu'
  | 'whse_scen'
  | 'shift_bu'
  | 'pdate_shift';
export type AgeingMetricKey = 'qty' | 'packed' | 'openQty' | 'cartons' | 'orders';
export type AgeingBucketKey =
  | 'h24'
  | 'd1'
  | 'd2'
  | 'd3_4'
  | 'd5_6'
  | 'd7_9'
  | 'd10_15'
  | 'd16_30'
  | 'gt1m';

export type PlanBasis = 'initial' | 'all';
export type TrendGrain = 'day' | 'week' | 'month';
export type AvailGroupBy = 'type' | 'bu' | 'scenario';
export type ThemeMode = 'auto' | 'light' | 'dark';
export type SortKey = 'n' | 'p' | 'a' | 'd' | 'r';

export interface SortState {
  k: SortKey;
  dir: 1 | -1;
}

export interface AvailDateFilter {
  depFrom: string;
  depTo: string;
  createdFrom: string;
  createdTo: string;
}

export interface AvailableMetricsResult {
  av: AvailableDetailRow[];
  avq: number;
  ocq: number;
  aq: number;
  adq: number;
  ac: number;
  depBounds: { min: string; max: string };
  createdBounds: { min: string; max: string };
  hasCreatedDates: boolean;
}

export interface FilterState {
  bus: number[];
  brand: string;
  doc: string;
  scenario: string;
  search: string;
  from: string;
  to: string;
  pdate: string;
  shift: string;
  basis: PlanBasis;
}

export interface BusinessUnitRow {
  n: string;
  p: number;
  d: number;
  a: number;
  r: number;
}

export interface ScenarioRow {
  n: string;
  p: number;
  d: number;
  a: number;
  r: number;
}

export interface ReasonRow {
  n: string;
  q: number;
}

export interface AvailableDetailRow {
  src: 'Next schedules' | 'Over-cap';
  w: string;
  bu: string;
  scen: string;
  q: number;
  d: number;
  c: number;
}

export interface AvailableSummaryRow {
  l1: string;
  l2: 'Next schedules' | 'Over-cap';
  q: number;
  d: number;
  c: number;
}

export interface AggregatedMetrics {
  P: number;
  U: number;
  D: number;
  pc: number;
  dc: number;
  fc: number;
  fo: number;
  avq: number;
  ocq: number;
  cap: number;
  rate: number;
  aff: number;
  util: number;
  obp: number;
  obd: number;
  stp: number;
  std: number;
  bup: number;
  bud: number;
  scp: number;
  scd: number;
  bu: Omit<BusinessUnitRow, 'r'>[];
  scen: Omit<ScenarioRow, 'r'>[];
  rs: ReasonRow[];
  av: AvailableDetailRow[];
  aq: number;
  adq: number;
  ac: number;
}

export interface TrendBucket {
  k: string;
  d: number;
  a: number;
  p: number;
  label: string;
  full: string;
}

export interface TooltipData {
  x: number;
  y: number;
  title: string;
  rows: Array<{ color?: string; label: string; value: string }>;
}
