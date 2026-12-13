import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownUp,
  ArrowUpDown,
  Boxes,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Filter,
  Layers,
  PackageCheck,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import type {
  AgeingBasis,
  AgeingBucketKey,
  AgeingGroupMode,
  AgeingMetricKey,
  Dataset,
} from '../types/dispatch';
import {
  AGEING_BUCKETS,
  analyzePendingRecords,
  buildPendingRecords,
  filterPendingRecords,
  getSuggestedAsOfDate,
  type DimensionSummaryRow,
  type PendingFilterState,
  type PendingOrderRecord,
} from '../utils/ageingEngine';
import { fmt, fmtDate, pct } from '../utils/dispatchEngine';

interface PendingAgeingPageProps {
  dataset: Dataset;
}

const INITIAL_PENDING_FILTERS: PendingFilterState = {
  bu: '',
  scenario: '',
  whse: '',
  plannedDate: '',
  shift: '',
  packStatus: '',
  dispatchStatus: '',
  remarks: '',
  search: '',
};

type SummaryTab =
  | 'bu'
  | 'scenario'
  | 'whse'
  | 'plannedDate'
  | 'shift'
  | 'pack'
  | 'status';

type DetailSortKey =
  | 'obd'
  | 'bu'
  | 'scenario'
  | 'whse'
  | 'plannedDate'
  | 'shift'
  | 'createdDate'
  | 'createdAgeDays'
  | 'deliveryDate'
  | 'deliveryAgeDays'
  | 'qty'
  | 'packedQty'
  | 'cartons'
  | 'packStatus'
  | 'dispatchStatus';

interface DrillSelection {
  groupKey?: string;
  subKey?: string;
  bucket?: AgeingBucketKey;
  label: string;
}

const METRIC_LABELS: Record<AgeingMetricKey, { title: string; col: string }> = {
  qty: { title: 'EWM OBDO Item Total QTY', col: 'Units' },
  packed: { title: 'Packed QTY', col: 'Packed' },
  openQty: { title: 'Unpacked Balance QTY', col: 'Unpacked' },
  cartons: { title: 'Number of Cartons', col: 'Cartons' },
  orders: { title: 'Order Line Count', col: 'Lines' },
};

const BASIS_LABELS: Record<AgeingBasis, string> = {
  delivery: 'Delivery Date (Planned Route Departure · Col C)',
  created: 'Created Date (Col H)',
  span: 'Created Date (Col H) → Delivery Date (Col C) Span',
};

const PAGE_SIZE = 50;

const BUCKET_HEADER_CLASS: Record<AgeingBucketKey, string> = {
  h24: 'bg-[#1f5425] text-white dark:bg-[#194a20] dark:text-emerald-50',
  d1: 'bg-[#1f5425] text-white dark:bg-[#194a20] dark:text-emerald-50',
  d2: 'bg-[#1f5425] text-white dark:bg-[#194a20] dark:text-emerald-50',
  d3_4: 'bg-[#d9ead3] text-[#143618] dark:bg-[#234229] dark:text-lime-200',
  d5_6: 'bg-[#e2efd9] text-[#143618] dark:bg-[#29482e] dark:text-emerald-100',
  d7_9: 'bg-[#fff200] text-[#1f1a00] dark:bg-[#854d0e] dark:text-yellow-100',
  d10_15: 'bg-[#ffd966] text-[#2b1b00] dark:bg-[#92400e] dark:text-amber-100',
  d16_30: 'bg-[#f6b26b] text-[#2c1400] dark:bg-[#9a3412] dark:text-orange-100',
  gt1m: 'bg-[#e00000] text-white dark:bg-[#991b1b] dark:text-red-50',
};

function formatAgeBadge(days: number | null): { text: string; tone: string } {
  if (days === null) {
    return { text: '—', tone: 'text-[var(--muted)]' };
  }
  if (days <= 0) {
    return {
      text: days === 0 ? '24 Hrs' : `${days}d (Future)`,
      tone: 'text-emerald-700 dark:text-emerald-300 font-semibold',
    };
  }
  if (days <= 6) {
    return {
      text: `${days}d`,
      tone: 'text-emerald-700 dark:text-emerald-300 font-semibold',
    };
  }
  if (days <= 15) {
    return {
      text: `${days}d`,
      tone: 'text-amber-700 dark:text-amber-300 font-bold',
    };
  }
  return {
    text: `${days}d`,
    tone: 'text-red-600 dark:text-red-400 font-bold',
  };
}

function escapeCsv(val: string | number | null): string {
  const s = val == null ? '' : String(val);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export const PendingAgeingPage: React.FC<PendingAgeingPageProps> = ({ dataset }) => {
  const suggestedAsOf = useMemo(() => getSuggestedAsOfDate(dataset.R), [dataset.R]);

  const [basis, setBasis] = useState<AgeingBasis>('delivery');
  const [asOfDate, setAsOfDate] = useState<string>(suggestedAsOf);
  const [groupMode, setGroupMode] = useState<AgeingGroupMode>('whse_bu');
  const [metric, setMetric] = useState<AgeingMetricKey>('qty');
  const [filters, setFilters] = useState<PendingFilterState>(INITIAL_PENDING_FILTERS);
  const [drill, setDrill] = useState<DrillSelection | null>(null);
  const [summaryTab, setSummaryTab] = useState<SummaryTab>('bu');
  const [detailSort, setDetailSort] = useState<{ k: DetailSortKey; dir: 1 | -1 }>({
    k: 'deliveryAgeDays',
    dir: -1,
  });
  const [pageIdx, setPageIdx] = useState<number>(0);

  useEffect(() => {
    setAsOfDate(suggestedAsOf);
    setFilters(INITIAL_PENDING_FILTERS);
    setDrill(null);
    setPageIdx(0);
  }, [suggestedAsOf, dataset]);

  const {
    records,
    hasCreatedDates,
    hasDeliveryDates,
    hasPlannedDates,
    hasShifts,
    filterOptions,
  } = useMemo(
    () => buildPendingRecords(dataset, basis, asOfDate),
    [dataset, basis, asOfDate],
  );

  const filteredRecords = useMemo(
    () => filterPendingRecords(records, filters),
    [records, filters],
  );

  const analysis = useMemo(
    () =>
      analyzePendingRecords(
        filteredRecords,
        records.length,
        hasCreatedDates,
        hasDeliveryDates,
        hasPlannedDates,
        hasShifts,
        filterOptions,
        groupMode,
        metric,
      ),
    [
      filteredRecords,
      records.length,
      hasCreatedDates,
      hasDeliveryDates,
      hasPlannedDates,
      hasShifts,
      filterOptions,
      groupMode,
      metric,
    ],
  );

  const drilledRecords = useMemo(() => {
    if (!drill) return filteredRecords;
    return filteredRecords.filter((rec) => {
      const gVal =
        groupMode === 'scen_bu'
          ? rec.scenario
          : groupMode === 'shift_bu'
            ? rec.shift
            : groupMode === 'pdate_shift'
              ? rec.plannedDate || 'Unplanned'
              : rec.whse;
      const sVal =
        groupMode === 'whse_scen'
          ? rec.scenario
          : groupMode === 'pdate_shift'
            ? rec.shift
            : rec.bu;
      if (drill.groupKey && gVal !== drill.groupKey) return false;
      if (drill.subKey && sVal !== drill.subKey) return false;
      if (drill.bucket && rec.activeBucket !== drill.bucket) return false;
      return true;
    });
  }, [filteredRecords, drill, groupMode]);

  const sortedDetailRecords = useMemo(() => {
    const arr = [...drilledRecords];
    const { k, dir } = detailSort;
    arr.sort((a, b) => {
      const av = a[k];
      const bv = b[k];
      if (av === null && bv === null) return 0;
      if (av === null) return 1;
      if (bv === null) return -1;
      if (typeof av === 'number' && typeof bv === 'number') {
        return dir * (av - bv);
      }
      return dir * String(av).localeCompare(String(bv));
    });
    return arr;
  }, [drilledRecords, detailSort]);

  const totalPages = Math.max(1, Math.ceil(sortedDetailRecords.length / PAGE_SIZE));
  const safePageIdx = Math.min(pageIdx, totalPages - 1);
  const pageRecords = useMemo(
    () =>
      sortedDetailRecords.slice(safePageIdx * PAGE_SIZE, (safePageIdx + 1) * PAGE_SIZE),
    [sortedDetailRecords, safePageIdx],
  );

  const activeSummaryRows: DimensionSummaryRow[] = useMemo(() => {
    switch (summaryTab) {
      case 'scenario':
        return analysis.byScenario;
      case 'whse':
        return analysis.byWhse;
      case 'plannedDate':
        return analysis.byPlannedDate;
      case 'shift':
        return analysis.byShift;
      case 'pack':
        return analysis.byPackStatus;
      case 'status':
        return analysis.byDispatchStatus;
      case 'bu':
      default:
        return analysis.byBU;
    }
  }, [analysis, summaryTab]);

  const summaryDimensionLabel =
    summaryTab === 'bu'
      ? 'Business Unit (BU)'
      : summaryTab === 'scenario'
        ? 'Business Scenario'
        : summaryTab === 'whse'
          ? 'Whse Proc. Type'
          : summaryTab === 'plannedDate'
            ? 'Planned Date (Col AM)'
            : summaryTab === 'shift'
              ? 'Shift (Col AN)'
              : summaryTab === 'pack'
                ? 'Packing Status'
                : 'Dispatch Status (Non-Final)';

  const hasActiveFilter = Boolean(
    filters.bu ||
      filters.scenario ||
      filters.whse ||
      filters.plannedDate ||
      filters.shift ||
      filters.packStatus ||
      filters.dispatchStatus ||
      filters.remarks ||
      filters.search.trim() ||
      drill,
  );

  const handleFilterChange = <K extends keyof PendingFilterState>(
    key: K,
    val: PendingFilterState[K],
  ) => {
    setFilters((prev) => ({ ...prev, [key]: val }));
    setPageIdx(0);
  };

  const handleReset = () => {
    setFilters(INITIAL_PENDING_FILTERS);
    setDrill(null);
    setPageIdx(0);
  };

  const handleSortDetails = (key: DetailSortKey) => {
    setDetailSort((prev) =>
      prev.k === key
        ? { k: key, dir: prev.dir === 1 ? -1 : 1 }
        : { k: key, dir: typeof pageRecords[0]?.[key] === 'string' ? 1 : -1 },
    );
    setPageIdx(0);
  };

  const handleSummaryRowClick = (name: string) => {
    setPageIdx(0);
    if (summaryTab === 'bu') {
      handleFilterChange('bu', filters.bu === name ? '' : name);
    } else if (summaryTab === 'scenario') {
      handleFilterChange('scenario', filters.scenario === name ? '' : name);
    } else if (summaryTab === 'whse') {
      handleFilterChange('whse', filters.whse === name ? '' : name);
    } else if (summaryTab === 'plannedDate') {
      handleFilterChange('plannedDate', filters.plannedDate === name ? '' : name);
    } else if (summaryTab === 'shift') {
      handleFilterChange('shift', filters.shift === name ? '' : name);
    } else if (summaryTab === 'pack') {
      handleFilterChange('packStatus', filters.packStatus === name ? '' : name);
    } else if (summaryTab === 'status') {
      handleFilterChange('dispatchStatus', filters.dispatchStatus === name ? '' : name);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Document (OBDO)',
      'BU',
      'Business Scenario',
      'Whse Proc. Type',
      'Planned Date (Col AM)',
      'Shift (Col AN)',
      'Created Date (Col H)',
      'Created Age (Days)',
      'Planned Route Departure Date (Col C)',
      'Delivery Age (Days)',
      'Created to Delivery Span (Days)',
      'EWM OBDO Item Total QTY',
      'Packed QTY',
      'Unpacked QTY',
      'Number of Cartons',
      'Packing Status',
      'Dispatch Status',
      'Remarks',
      'Ship-To',
      'Brand',
    ];
    const lines = [
      headers.map(escapeCsv).join(','),
      ...sortedDetailRecords.map((r) =>
        [
          r.obd,
          r.bu,
          r.scenario,
          r.whse,
          r.plannedDate || 'Unplanned',
          r.shift,
          r.createdDate,
          r.createdAgeDays,
          r.deliveryDate,
          r.deliveryAgeDays,
          r.spanDays,
          r.qty,
          r.packedQty,
          r.openQty,
          r.cartons,
          r.packStatus,
          r.dispatchStatus,
          r.remarks,
          r.shipTo,
          r.brand,
        ]
          .map(escapeCsv)
          .join(','),
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pending-non-dispatched-ageing-${asOfDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const groupHeaderLeft =
    groupMode === 'scen_bu'
      ? 'Business Scenario'
      : groupMode === 'shift_bu'
        ? 'Shift (Col AN)'
        : groupMode === 'pdate_shift'
          ? 'Planned Date (Col AM)'
          : 'Whse Proc. Type';
  const groupHeaderSub =
    groupMode === 'whse_scen'
      ? 'Business Scenario'
      : groupMode === 'pdate_shift'
        ? 'Shift'
        : 'BU';
  const metricInfo = METRIC_LABELS[metric];

  return (
    <div className="w-full max-w-[1640px] mx-auto px-3 py-3 sm:px-5 sm:py-4 flex flex-col gap-3.5">
      {/* Control & Filter Toolbar */}
      <section
        aria-label="Ageing and pending order controls"
        className="bg-[var(--card)] border border-[var(--line)] rounded-[12px] p-3 flex flex-col gap-2.5"
        style={{ boxShadow: 'var(--shadow)' }}
      >
        {/* Row 1: Ageing Calculation Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2.5 border-b border-[var(--line)]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.05em] text-[var(--ink2)]">
              <Clock className="w-3.5 h-3.5 text-[var(--planned)]" aria-hidden="true" />
              Ageing Basis:
            </span>
            <div
              role="group"
              aria-label="Select ageing calculation basis"
              className="inline-flex flex-wrap border border-[var(--line)] rounded-[8px] overflow-hidden bg-[var(--chip)]"
            >
              {(
                [
                  ['delivery', 'Delivery Date (Col C)'],
                  ['created', 'Created Date (Col H)'],
                  ['span', 'Created → Delivery Span'],
                ] as Array<[AgeingBasis, string]>
              ).map(([val, label]) => {
                const active = basis === val;
                return (
                  <button
                    key={val}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setBasis(val);
                      setDrill(null);
                      setPageIdx(0);
                    }}
                    className={`px-2.5 py-1.5 text-[11.5px] font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[var(--hd2)] text-white'
                        : 'text-[var(--ink2)] hover:bg-[var(--hover)]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {basis !== 'span' && (
              <div className="flex items-center gap-1.5 ml-0 sm:ml-2">
                <label
                  htmlFor="ageing-asof-date"
                  className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--ink2)] whitespace-nowrap"
                >
                  <Calendar className="w-3.5 h-3.5 text-[var(--planned)]" aria-hidden="true" />
                  As-Of:
                </label>
                <input
                  id="ageing-asof-date"
                  type="date"
                  value={asOfDate}
                  onChange={(e) => {
                    if (e.target.value) setAsOfDate(e.target.value);
                  }}
                  className="h-[30px] bg-[var(--chip)] border border-[var(--line)] rounded-[7px] px-2 text-[12px] text-[var(--ink)] num"
                />
                <button
                  type="button"
                  onClick={() => setAsOfDate(new Date().toISOString().slice(0, 10))}
                  className="h-[30px] px-2.5 text-[11.5px] font-semibold border border-[var(--line)] bg-[var(--chip)] hover:bg-[var(--hover)] text-[var(--ink2)] rounded-[7px] cursor-pointer whitespace-nowrap"
                >
                  Today
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--ink2)]">
              <span>Matrix Group:</span>
              <select
                value={groupMode}
                onChange={(e) => {
                  setGroupMode(e.target.value as AgeingGroupMode);
                  setDrill(null);
                }}
                className="h-[30px] bg-[var(--chip)] border border-[var(--line)] rounded-[7px] px-2 text-[12px] font-semibold text-[var(--ink)] cursor-pointer"
              >
                <option value="whse_bu">Whse Proc. Type × BU</option>
                <option value="scen_bu">Business Scenario × BU</option>
                <option value="whse_scen">Whse Proc. Type × Scenario</option>
                <option value="shift_bu">Shift (Col AN) × BU</option>
                <option value="pdate_shift">Planned Date (Col AM) × Shift</option>
              </select>
            </label>

            <label className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--ink2)]">
              <span>Measure:</span>
              <select
                value={metric}
                onChange={(e) => setMetric(e.target.value as AgeingMetricKey)}
                className="h-[30px] bg-[var(--chip)] border border-[var(--line)] rounded-[7px] px-2 text-[12px] font-semibold text-[var(--ink)] cursor-pointer"
              >
                <option value="qty">Item Total QTY</option>
                <option value="packed">Packed QTY</option>
                <option value="openQty">Unpacked Balance QTY</option>
                <option value="cartons">Number of Cartons</option>
                <option value="orders">Order Line Count</option>
              </select>
            </label>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 h-[30px] px-3 rounded-[7px] bg-[var(--hd2)] hover:bg-[var(--hd1)] text-white text-[12px] font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export CSV
            </button>
          </div>
        </div>

        {/* Row 2: Dimensional Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px] max-w-[280px]">
            <Search
              className="w-3.5 h-3.5 text-[var(--muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => handleFilterChange('search', e.target.value)}
              placeholder="Search OBDO, Ship-To, Remarks..."
              aria-label="Search pending orders"
              className="w-full h-[32px] pl-8 pr-7 bg-[var(--chip)] border border-[var(--line)] rounded-[8px] text-[12px] text-[var(--ink)] placeholder:text-[var(--muted)]"
            />
            {filters.search && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => handleFilterChange('search', '')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <select
            aria-label="Filter by Business Unit"
            value={filters.bu}
            onChange={(e) => handleFilterChange('bu', e.target.value)}
            className="h-[32px] bg-[var(--chip)] border border-[var(--line)] rounded-[8px] px-2 text-[12px] text-[var(--ink)] cursor-pointer"
          >
            <option value="">All BUs ({analysis.filterOptions.bus.length})</option>
            {analysis.filterOptions.bus.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Business Scenario"
            value={filters.scenario}
            onChange={(e) => handleFilterChange('scenario', e.target.value)}
            className="h-[32px] bg-[var(--chip)] border border-[var(--line)] rounded-[8px] px-2 text-[12px] text-[var(--ink)] cursor-pointer"
          >
            <option value="">All Scenarios ({analysis.filterOptions.scenarios.length})</option>
            {analysis.filterOptions.scenarios.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Warehouse Process Type"
            value={filters.whse}
            onChange={(e) => handleFilterChange('whse', e.target.value)}
            className="h-[32px] bg-[var(--chip)] border border-[var(--line)] rounded-[8px] px-2 text-[12px] text-[var(--ink)] cursor-pointer"
          >
            <option value="">All Whse Types ({analysis.filterOptions.whses.length})</option>
            {analysis.filterOptions.whses.map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Planned Date Column AM"
            value={filters.plannedDate}
            onChange={(e) => handleFilterChange('plannedDate', e.target.value)}
            className="h-[32px] bg-[var(--chip)] border border-[var(--line)] rounded-[8px] px-2 text-[12px] text-[var(--ink)] cursor-pointer"
          >
            <option value="">All Planned Dates (AM)</option>
            {analysis.filterOptions.plannedDates.map((pd) => (
              <option key={pd} value={pd}>
                {pd === 'Unplanned' ? 'Unplanned' : fmtDate(pd)}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Shift Column AN"
            value={filters.shift}
            onChange={(e) => handleFilterChange('shift', e.target.value)}
            className="h-[32px] bg-[var(--chip)] border border-[var(--line)] rounded-[8px] px-2 text-[12px] text-[var(--ink)] cursor-pointer"
          >
            <option value="">All Shifts (AN)</option>
            {analysis.filterOptions.shifts.map((sh) => (
              <option key={sh} value={sh}>
                {sh}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Packing Status"
            value={filters.packStatus}
            onChange={(e) => handleFilterChange('packStatus', e.target.value)}
            className="h-[32px] bg-[var(--chip)] border border-[var(--line)] rounded-[8px] px-2 text-[12px] text-[var(--ink)] cursor-pointer"
          >
            <option value="">All Packing Status</option>
            {analysis.filterOptions.packStatuses.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Dispatch Status"
            value={filters.dispatchStatus}
            onChange={(e) => handleFilterChange('dispatchStatus', e.target.value)}
            className="h-[32px] bg-[var(--chip)] border border-[var(--line)] rounded-[8px] px-2 text-[12px] text-[var(--ink)] cursor-pointer max-w-[230px]"
          >
            <option value="">All Non-Final Statuses</option>
            {analysis.filterOptions.dispatchStatuses.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          {analysis.filterOptions.remarks.length > 1 && (
            <select
              aria-label="Filter by Remarks"
              value={filters.remarks}
              onChange={(e) => handleFilterChange('remarks', e.target.value)}
              className="h-[32px] bg-[var(--chip)] border border-[var(--line)] rounded-[8px] px-2 text-[12px] text-[var(--ink)] cursor-pointer max-w-[210px]"
            >
              <option value="">All Remarks</option>
              {analysis.filterOptions.remarks.map((rm) => (
                <option key={rm} value={rm}>
                  {rm}
                </option>
              ))}
            </select>
          )}

          {hasActiveFilter && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 h-[32px] px-2.5 rounded-[8px] border border-[var(--line)] bg-[var(--chip)] hover:bg-[var(--hover)] text-[12px] font-semibold text-[var(--ink2)] cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset
            </button>
          )}

          <span className="ml-auto text-[11.5px] font-medium text-[var(--muted)] num whitespace-nowrap">
            Showing {fmt(drilledRecords.length)} of {fmt(analysis.allNonDispatchedCount)} non-dispatched lines
          </span>
        </div>

        {(basis === 'created' || basis === 'span') && !analysis.hasCreatedDates && (
          <div className="flex items-center gap-2 rounded-[8px] px-3 py-2 text-[12px] bg-amber-500/10 border border-amber-500/35 text-[var(--ink)]">
            <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" aria-hidden="true" />
            <span>
              The currently loaded sample dataset does not include Column H (<strong>Created On</strong>). Upload your Excel/CSV dispatch workbook to compute ageing from Column H, or switch Ageing Basis to{' '}
              <button
                type="button"
                onClick={() => setBasis('delivery')}
                className="font-bold text-[var(--planned)] underline cursor-pointer"
              >
                Delivery Date (Col C)
              </button>
              .
            </span>
          </div>
        )}
      </section>

      {/* KPI Summary Strip */}
      <section
        aria-label="Pending order key metrics"
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5"
      >
        <div
          className="bg-[var(--card)] border border-[var(--line)] rounded-[12px] px-3.5 py-2.5"
          style={{ boxShadow: 'var(--shadow)' }}
        >
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--muted)]">
            <span>Pending OBDs</span>
            <Layers className="w-4 h-4 text-[var(--planned)]" aria-hidden="true" />
          </div>
          <div className="font-display font-bold text-[22px] text-[var(--ink)] mt-1 num leading-tight">
            {fmt(analysis.kpis.uniqueObds)}
          </div>
          <div className="text-[11px] text-[var(--muted)] mt-0.5 num">
            {fmt(analysis.kpis.lineCount)} order lines (excl. Final Dispatched)
          </div>
        </div>

        <div
          className="bg-[var(--card)] border border-[var(--line)] rounded-[12px] px-3.5 py-2.5"
          style={{ boxShadow: 'var(--shadow)' }}
        >
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--muted)]">
            <span>EWM Item Total QTY</span>
            <Boxes className="w-4 h-4 text-[var(--s1)]" aria-hidden="true" />
          </div>
          <div className="font-display font-bold text-[22px] text-[var(--ink)] mt-1 num leading-tight">
            {fmt(analysis.kpis.totalQty)}
          </div>
          <div className="text-[11px] text-[var(--muted)] mt-0.5">
            Total pending units across selection
          </div>
        </div>

        <div
          className="bg-[var(--card)] border border-[var(--line)] rounded-[12px] px-3.5 py-2.5"
          style={{ boxShadow: 'var(--shadow)' }}
        >
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--muted)]">
            <span>Packed QTY</span>
            <PackageCheck className="w-4 h-4 text-[var(--dispatched)]" aria-hidden="true" />
          </div>
          <div className="font-display font-bold text-[22px] text-[var(--ink)] mt-1 num leading-tight">
            {fmt(analysis.kpis.packedQty)}
          </div>
          <div className="text-[11px] text-[var(--dispatched)] font-semibold mt-0.5 num">
            {pct(analysis.kpis.packRate)} packed completion
          </div>
        </div>

        <div
          className="bg-[var(--card)] border border-[var(--line)] rounded-[12px] px-3.5 py-2.5"
          style={{ boxShadow: 'var(--shadow)' }}
        >
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--muted)]">
            <span>Unpacked Balance</span>
            <Clock className="w-4 h-4 text-[var(--s4)]" aria-hidden="true" />
          </div>
          <div className="font-display font-bold text-[22px] text-[var(--ink)] mt-1 num leading-tight">
            {fmt(analysis.kpis.openQty)}
          </div>
          <div className="text-[11px] text-[var(--muted)] mt-0.5">
            Remaining QTY to pick / pack
          </div>
        </div>

        <div
          className="bg-[var(--card)] border border-[var(--line)] rounded-[12px] px-3.5 py-2.5"
          style={{ boxShadow: 'var(--shadow)' }}
        >
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--muted)]">
            <span>Number of Cartons</span>
            <CheckCircle2 className="w-4 h-4 text-[var(--s6)]" aria-hidden="true" />
          </div>
          <div className="font-display font-bold text-[22px] text-[var(--ink)] mt-1 num leading-tight">
            {fmt(analysis.kpis.cartons)}
          </div>
          <div className="text-[11px] text-[var(--muted)] mt-0.5">
            Cartons staged on pending OBDs
          </div>
        </div>

        <div
          className="bg-[var(--card)] border border-[var(--line)] rounded-[12px] px-3.5 py-2.5"
          style={{ boxShadow: 'var(--shadow)' }}
        >
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.04em] text-[var(--muted)]">
            <span>Aged 7+ Days</span>
            <AlertCircle className="w-4 h-4 text-[var(--affected)]" aria-hidden="true" />
          </div>
          <div className="font-display font-bold text-[22px] text-[var(--affected)] mt-1 num leading-tight">
            {fmt(analysis.kpis.aged7PlusQty)}
          </div>
          <div className="text-[11px] text-[var(--muted)] mt-0.5 num">
            {pct(analysis.kpis.aged7PlusPct)} of total pending QTY
          </div>
        </div>
      </section>

      {/* Primary Visual Anchor: Picking & Pending Balance by Ageing Matrix (Screenshot-faithful design) */}
      <section
        aria-label="Picking and pending dispatch balance by ageing matrix"
        className="bg-[var(--card)] border border-[var(--line)] rounded-[12px] overflow-hidden"
        style={{ boxShadow: 'var(--shadow)' }}
      >
        <div
          className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-white"
          style={{ background: 'linear-gradient(90deg, var(--hd1), var(--hd2))' }}
        >
          <div className="flex flex-wrap items-baseline gap-2">
            <h2 className="font-display font-bold text-[15px] tracking-[-0.005em]">
              Pending Dispatch Balance by Ageing Matrix
            </h2>
            <span className="text-[11.5px] text-white/80">
              {metricInfo.title} · {BASIS_LABELS[basis]}
              {basis !== 'span' ? ` · As of ${fmtDate(asOfDate)}` : ''}
            </span>
          </div>

          {drill && (
            <button
              type="button"
              onClick={() => {
                setDrill(null);
                setPageIdx(0);
              }}
              className="inline-flex items-center gap-1.5 bg-white text-[#0a3f9c] rounded-[7px] px-2.5 py-1 text-[11.5px] font-bold cursor-pointer hover:bg-[#e8f0ff]"
            >
              <Filter className="w-3 h-3" aria-hidden="true" />
              Drill: {drill.label}
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="overflow-x-auto dash-scroll">
          <table className="w-full border-collapse text-[12px] min-w-[1060px]">
            <thead>
              <tr>
                <th
                  rowSpan={2}
                  className="bg-[var(--chip)] text-[var(--ink)] font-bold px-3 py-2 border border-[var(--line)] text-center align-middle whitespace-nowrap"
                >
                  {groupHeaderLeft}
                </th>
                <th
                  rowSpan={2}
                  className="bg-[var(--chip)] text-[var(--ink)] font-bold px-3 py-2 border border-[var(--line)] text-center align-middle whitespace-nowrap"
                >
                  {groupHeaderSub}
                </th>
                <th
                  colSpan={9}
                  className="bg-[var(--chip)] text-[var(--ink)] font-bold px-3 py-1.5 border border-[var(--line)] text-center tracking-[0.01em]"
                >
                  Pending Balance in Mega DC by Ageing ({basis === 'delivery' ? 'Planned Delivery Date · Col C' : basis === 'created' ? 'Created Date · Col H' : 'Created → Delivery Span'})
                </th>
                <th
                  rowSpan={2}
                  className="bg-[var(--chip)] text-[var(--ink)] font-bold px-2.5 py-2 border border-[var(--line)] text-center align-middle whitespace-nowrap"
                >
                  {metricInfo.col} per {groupHeaderSub}
                </th>
                <th
                  rowSpan={2}
                  className="bg-[var(--chip)] text-[var(--ink)] font-bold px-3 py-2 border border-[var(--line)] text-center align-middle whitespace-nowrap"
                >
                  Total {metricInfo.col}
                </th>
              </tr>
              <tr>
                {AGEING_BUCKETS.map((b) => (
                  <th
                    key={b.key}
                    className={`font-bold text-[11.5px] px-2 py-1.5 border border-[var(--line)] text-center whitespace-nowrap ${BUCKET_HEADER_CLASS[b.key]}`}
                  >
                    {b.label}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {analysis.matrix.groups.length === 0 ? (
                <tr>
                  <td colSpan={13} className="p-8 text-center text-[var(--muted)]">
                    No non-Final-Dispatched records match the selected filters.
                  </td>
                </tr>
              ) : (
                analysis.matrix.groups.map((grp) => (
                  <React.Fragment key={grp.groupKey}>
                    {grp.rows.map((sub, rIdx) => {
                      const isRowActive =
                        drill?.groupKey === grp.groupKey &&
                        drill?.subKey === sub.subKey &&
                        !drill.bucket;
                      return (
                        <tr
                          key={`${grp.groupKey}::${sub.subKey}`}
                          className={`transition-colors ${
                            isRowActive
                              ? 'bg-sky-100/70 dark:bg-sky-950/50'
                              : 'hover:bg-[var(--hover)]'
                          }`}
                        >
                          {rIdx === 0 && (
                            <td
                              rowSpan={grp.rows.length + 1}
                              onClick={() => {
                                setPageIdx(0);
                                const dispGroup =
                                  groupMode === 'pdate_shift' && grp.groupKey !== 'Unplanned'
                                    ? fmtDate(grp.groupKey)
                                    : grp.groupKey;
                                setDrill((prev) =>
                                  prev?.groupKey === grp.groupKey && !prev.subKey && !prev.bucket
                                    ? null
                                    : { groupKey: grp.groupKey, label: dispGroup },
                                );
                              }}
                              title={`Click to filter order details to ${
                                groupMode === 'pdate_shift' && grp.groupKey !== 'Unplanned'
                                  ? fmtDate(grp.groupKey)
                                  : grp.groupKey
                              }`}
                              className="bg-[var(--card)] border border-[var(--line)] px-3 py-2 text-center align-middle font-bold text-[13px] text-[var(--ink)] cursor-pointer hover:bg-[var(--hover)] whitespace-nowrap"
                            >
                              {groupMode === 'pdate_shift' && grp.groupKey !== 'Unplanned'
                                ? fmtDate(grp.groupKey)
                                : grp.groupKey}
                            </td>
                          )}

                          <td
                            onClick={() => {
                              setPageIdx(0);
                              setDrill((prev) =>
                                prev?.groupKey === grp.groupKey &&
                                prev.subKey === sub.subKey &&
                                !prev.bucket
                                  ? null
                                  : {
                                      groupKey: grp.groupKey,
                                      subKey: sub.subKey,
                                      label: `${grp.groupKey} · ${sub.subKey}`,
                                    },
                              );
                            }}
                            title="Click to filter order details for this row"
                            className="border border-[var(--line)] px-2.5 py-1 text-left font-semibold text-[var(--ink)] whitespace-nowrap cursor-pointer"
                          >
                            {sub.subKey}
                          </td>

                          {AGEING_BUCKETS.map((b) => {
                            const val = sub.buckets[b.key];
                            const isCellActive =
                              drill?.groupKey === grp.groupKey &&
                              drill?.subKey === sub.subKey &&
                              drill?.bucket === b.key;
                            return (
                              <td
                                key={b.key}
                                onClick={() => {
                                  if (!val) return;
                                  setPageIdx(0);
                                  setDrill((prev) =>
                                    prev?.groupKey === grp.groupKey &&
                                    prev.subKey === sub.subKey &&
                                    prev.bucket === b.key
                                      ? null
                                      : {
                                          groupKey: grp.groupKey,
                                          subKey: sub.subKey,
                                          bucket: b.key,
                                          label: `${grp.groupKey} · ${sub.subKey} · ${b.label}`,
                                        },
                                  );
                                }}
                                className={`border border-[var(--line)] px-2 py-1 text-right num whitespace-nowrap ${
                                  val > 0
                                    ? 'cursor-pointer font-semibold text-[var(--ink)] hover:bg-sky-500/10'
                                    : 'text-[var(--muted)]/60'
                                } ${
                                  isCellActive
                                    ? 'ring-2 ring-inset ring-[var(--planned)] bg-sky-500/15'
                                    : ''
                                }`}
                              >
                                {fmt(val)}
                              </td>
                            );
                          })}

                          <td className="border border-[var(--line)] px-2.5 py-1 text-right font-bold num whitespace-nowrap bg-[#fcead2] text-[#2a1c06] dark:bg-amber-950/45 dark:text-amber-200">
                            {fmt(sub.total)}
                          </td>

                          {rIdx === 0 && (
                            <td
                              rowSpan={grp.rows.length + 1}
                              className="bg-[var(--card)] border border-[var(--line)] px-3 py-2 text-center align-middle font-display font-bold text-[14px] text-[var(--ink)] num whitespace-nowrap"
                            >
                              {fmt(grp.total)}
                            </td>
                          )}
                        </tr>
                      );
                    })}

                    {/* Group Subtotal Row */}
                    <tr className="bg-[#ffe099] text-[#1d1400] dark:bg-amber-900/45 dark:text-amber-100 font-bold">
                      <td className="border border-[var(--line)] px-2.5 py-1 text-center">
                        Total
                      </td>
                      {AGEING_BUCKETS.map((b) => (
                        <td
                          key={b.key}
                          onClick={() => {
                            const val = grp.buckets[b.key];
                            if (!val) return;
                            setPageIdx(0);
                            setDrill((prev) =>
                              prev?.groupKey === grp.groupKey &&
                              !prev.subKey &&
                              prev.bucket === b.key
                                ? null
                                : {
                                    groupKey: grp.groupKey,
                                    bucket: b.key,
                                    label: `${grp.groupKey} · ${b.label}`,
                                  },
                            );
                          }}
                          className={`border border-[var(--line)] px-2 py-1 text-right num whitespace-nowrap ${
                            grp.buckets[b.key] > 0 ? 'cursor-pointer hover:underline' : ''
                          }`}
                        >
                          {fmt(grp.buckets[b.key])}
                        </td>
                      ))}
                      <td className="border border-[var(--line)] px-2.5 py-1 text-right num whitespace-nowrap">
                        {fmt(grp.total)}
                      </td>
                    </tr>
                  </React.Fragment>
                ))
              )}
            </tbody>

            {analysis.matrix.groups.length > 0 && (
              <tfoot>
                <tr className="bg-[#ffe099] text-[#110c00] dark:bg-amber-800/55 dark:text-amber-50 font-display font-bold text-[13px]">
                  <td
                    colSpan={2}
                    className="border border-[var(--line)] px-3 py-2 text-center"
                  >
                    Grand Total
                  </td>
                  {AGEING_BUCKETS.map((b) => (
                    <td
                      key={b.key}
                      onClick={() => {
                        const val = analysis.matrix.grandBuckets[b.key];
                        if (!val) return;
                        setPageIdx(0);
                        setDrill((prev) =>
                          !prev?.groupKey && !prev?.subKey && prev?.bucket === b.key
                            ? null
                            : { bucket: b.key, label: `All · ${b.label}` },
                        );
                      }}
                      className={`border border-[var(--line)] px-2 py-2 text-right num whitespace-nowrap ${
                        analysis.matrix.grandBuckets[b.key] > 0
                          ? 'cursor-pointer hover:underline'
                          : ''
                      }`}
                    >
                      {fmt(analysis.matrix.grandBuckets[b.key])}
                    </td>
                  ))}
                  <td
                    colSpan={2}
                    className="border border-[var(--line)] px-3 py-2 text-center text-[14px] num whitespace-nowrap"
                  >
                    {fmt(analysis.matrix.grandTotal)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>

      {/* Multi-Dimensional Executive Summary (BU, Business Scenario, Whse Proc. Type, Packing Status, Dispatch Status) */}
      <section
        aria-label="Summary breakdown by BU, Scenario, Process Type, Packing Status, and Dispatch Status"
        className="bg-[var(--card)] border border-[var(--line)] rounded-[12px] overflow-hidden"
        style={{ boxShadow: 'var(--shadow)' }}
      >
        <div
          className="px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-white"
          style={{ background: 'linear-gradient(90deg, var(--hd1), var(--hd2))' }}
        >
          <h2 className="font-display font-bold text-[14.5px] tracking-[-0.005em]">
            Summary Breakdown — {summaryDimensionLabel}
          </h2>
          <div
            role="tablist"
            aria-label="Summary grouping dimension"
            className="inline-flex flex-wrap border border-white/40 rounded-[8px] overflow-hidden"
          >
            {(
              [
                ['bu', 'BU (Business)'],
                ['scenario', 'Business Scenario'],
                ['whse', 'Whse Proc. Type'],
                ['plannedDate', 'Planned Date (Col AM)'],
                ['shift', 'Shift (Col AN)'],
                ['pack', 'Packing Status'],
                ['status', 'Dispatch Status / Remarks'],
              ] as Array<[SummaryTab, string]>
            ).map(([tab, label]) => {
              const active = summaryTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSummaryTab(tab)}
                  className={`px-2.5 py-1 text-[11.5px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white text-[#0a3f9c]'
                      : 'text-white hover:bg-white/15'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="overflow-x-auto max-h-[300px] overflow-y-auto dash-scroll">
          <table className="w-full border-collapse text-[12.5px] min-w-[820px]">
            <thead>
              <tr>
                <th className="sticky top-0 z-10 bg-[var(--chip)] text-[11.5px] text-[var(--ink)] font-bold py-2 px-3 border-b border-[var(--line)] text-left">
                  {summaryDimensionLabel}
                </th>
                <th className="sticky top-0 z-10 bg-[var(--chip)] text-[11.5px] text-[var(--ink)] font-bold py-2 px-2.5 border-b border-[var(--line)] text-right">
                  OBDs
                </th>
                <th className="sticky top-0 z-10 bg-[var(--chip)] text-[11.5px] text-[var(--ink)] font-bold py-2 px-2.5 border-b border-[var(--line)] text-right">
                  Lines
                </th>
                <th className="sticky top-0 z-10 bg-[var(--chip)] text-[11.5px] text-[var(--ink)] font-bold py-2 px-2.5 border-b border-[var(--line)] text-right">
                  EWM Item Total QTY
                </th>
                <th className="sticky top-0 z-10 bg-[var(--chip)] text-[11.5px] text-[var(--ink)] font-bold py-2 px-2.5 border-b border-[var(--line)] text-right">
                  Packed QTY
                </th>
                <th className="sticky top-0 z-10 bg-[var(--chip)] text-[11.5px] text-[var(--ink)] font-bold py-2 px-2.5 border-b border-[var(--line)] text-right">
                  Unpacked QTY
                </th>
                <th className="sticky top-0 z-10 bg-[var(--chip)] text-[11.5px] text-[var(--ink)] font-bold py-2 px-2.5 border-b border-[var(--line)] text-right">
                  Number of Cartons
                </th>
                <th className="sticky top-0 z-10 bg-[var(--chip)] text-[11.5px] text-[var(--ink)] font-bold py-2 px-2.5 border-b border-[var(--line)] text-right">
                  Packing %
                </th>
                <th className="sticky top-0 z-10 bg-[var(--chip)] text-[11.5px] text-[var(--ink)] font-bold py-2 px-2.5 border-b border-[var(--line)] text-right">
                  Avg Created Age
                </th>
                <th className="sticky top-0 z-10 bg-[var(--chip)] text-[11.5px] text-[var(--ink)] font-bold py-2 px-3 border-b border-[var(--line)] text-right">
                  Avg Delivery Age
                </th>
              </tr>
            </thead>
            <tbody>
              {activeSummaryRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="p-5 text-center text-[var(--muted)]">
                    No records for this breakdown.
                  </td>
                </tr>
              ) : (
                activeSummaryRows.map((row) => {
                  const isSelected =
                    (summaryTab === 'bu' && filters.bu === row.name) ||
                    (summaryTab === 'scenario' && filters.scenario === row.name) ||
                    (summaryTab === 'whse' && filters.whse === row.name) ||
                    (summaryTab === 'plannedDate' && filters.plannedDate === row.name) ||
                    (summaryTab === 'shift' && filters.shift === row.name) ||
                    (summaryTab === 'pack' && filters.packStatus === row.name) ||
                    (summaryTab === 'status' && filters.dispatchStatus === row.name);
                  const displayName =
                    summaryTab === 'plannedDate' && row.name !== 'Unplanned'
                      ? fmtDate(row.name)
                      : row.name;
                  return (
                    <tr
                      key={row.name}
                      onClick={() => handleSummaryRowClick(row.name)}
                      title="Click to toggle filter on this item"
                      className={`cursor-pointer transition-colors hover:bg-[var(--hover)] ${
                        isSelected ? 'bg-[var(--chip)] font-semibold' : ''
                      }`}
                    >
                      <td className="px-3 py-1.5 border-b border-[var(--line)] text-left font-medium text-[var(--ink)] whitespace-nowrap">
                        {displayName}
                      </td>
                      <td className="px-2.5 py-1.5 border-b border-[var(--line)] text-right num">
                        {fmt(row.orders)}
                      </td>
                      <td className="px-2.5 py-1.5 border-b border-[var(--line)] text-right num text-[var(--muted)]">
                        {fmt(row.lines)}
                      </td>
                      <td className="px-2.5 py-1.5 border-b border-[var(--line)] text-right num font-semibold">
                        {fmt(row.qty)}
                      </td>
                      <td className="px-2.5 py-1.5 border-b border-[var(--line)] text-right num text-[var(--dispatched)] font-semibold">
                        {fmt(row.packedQty)}
                      </td>
                      <td className="px-2.5 py-1.5 border-b border-[var(--line)] text-right num">
                        {fmt(row.openQty)}
                      </td>
                      <td className="px-2.5 py-1.5 border-b border-[var(--line)] text-right num">
                        {fmt(row.cartons)}
                      </td>
                      <td className="px-2.5 py-1.5 border-b border-[var(--line)] text-right num">
                        <div className="inline-flex items-center gap-2 justify-end">
                          <div className="w-12 h-1.5 rounded-full bg-[var(--track)] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[var(--dispatched)]"
                              style={{ width: `${Math.min(row.packRate * 100, 100)}%` }}
                            />
                          </div>
                          <span className="w-[42px] text-right font-semibold">
                            {pct(row.packRate)}
                          </span>
                        </div>
                      </td>
                      <td className="px-2.5 py-1.5 border-b border-[var(--line)] text-right num">
                        {row.avgCreatedAge !== null ? `${row.avgCreatedAge.toFixed(1)}d` : '—'}
                      </td>
                      <td className="px-3 py-1.5 border-b border-[var(--line)] text-right num">
                        {row.avgDeliveryAge !== null ? `${row.avgDeliveryAge.toFixed(1)}d` : '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {activeSummaryRows.length > 0 && (
              <tfoot>
                <tr className="bg-[var(--chip)] font-bold">
                  <td className="px-3 py-2 text-left">Total</td>
                  <td className="px-2.5 py-2 text-right num">{fmt(analysis.kpis.uniqueObds)}</td>
                  <td className="px-2.5 py-2 text-right num">{fmt(analysis.kpis.lineCount)}</td>
                  <td className="px-2.5 py-2 text-right num">{fmt(analysis.kpis.totalQty)}</td>
                  <td className="px-2.5 py-2 text-right num">{fmt(analysis.kpis.packedQty)}</td>
                  <td className="px-2.5 py-2 text-right num">{fmt(analysis.kpis.openQty)}</td>
                  <td className="px-2.5 py-2 text-right num">{fmt(analysis.kpis.cartons)}</td>
                  <td className="px-2.5 py-2 text-right num">{pct(analysis.kpis.packRate)}</td>
                  <td className="px-2.5 py-2 text-right num">
                    {analysis.kpis.avgCreatedAge !== null
                      ? `${analysis.kpis.avgCreatedAge.toFixed(1)}d`
                      : '—'}
                  </td>
                  <td className="px-3 py-2 text-right num">
                    {analysis.kpis.avgDeliveryAge !== null
                      ? `${analysis.kpis.avgDeliveryAge.toFixed(1)}d`
                      : '—'}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>

      {/* Detailed Non-Dispatched Orders Ledger */}
      <section
        aria-label="Detailed non-final-dispatched order records"
        className="bg-[var(--card)] border border-[var(--line)] rounded-[12px] overflow-hidden"
        style={{ boxShadow: 'var(--shadow)' }}
      >
        <div
          className="px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-white"
          style={{ background: 'linear-gradient(90deg, var(--hd1), var(--hd2))' }}
        >
          <div className="flex items-center gap-2">
            <h2 className="font-display font-bold text-[14.5px] tracking-[-0.005em]">
              Pending Orders Detail Register
            </h2>
            <span className="text-[11.5px] text-white/80 num">
              {fmt(sortedDetailRecords.length)} records
            </span>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center gap-1.5 text-[11.5px]">
              <button
                type="button"
                disabled={safePageIdx === 0}
                onClick={() => setPageIdx((p) => Math.max(0, p - 1))}
                className="px-2 py-0.5 rounded bg-white/15 hover:bg-white/25 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed font-semibold"
              >
                Prev
              </button>
              <span className="num px-1">
                Page {safePageIdx + 1} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePageIdx >= totalPages - 1}
                onClick={() => setPageIdx((p) => Math.min(totalPages - 1, p + 1))}
                className="px-2 py-0.5 rounded bg-white/15 hover:bg-white/25 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed font-semibold"
              >
                Next
              </button>
            </div>
          )}
        </div>

        <div className="overflow-x-auto max-h-[420px] overflow-y-auto dash-scroll">
          <table className="w-full border-collapse text-[12px] min-w-[1460px]">
            <thead>
              <tr>
                {(
                  [
                    ['obd', 'Document (OBDO)', 'left'],
                    ['bu', 'BU', 'left'],
                    ['scenario', 'Business Scenario', 'left'],
                    ['whse', 'Whse Proc. Type', 'left'],
                    ['plannedDate', 'Planned Date (AM)', 'left'],
                    ['shift', 'Shift (AN)', 'left'],
                    ['createdDate', 'Created Date (Col H)', 'left'],
                    ['createdAgeDays', 'Created Age', 'right'],
                    ['deliveryDate', 'Delivery Date (Col C)', 'left'],
                    ['deliveryAgeDays', 'Delivery Age', 'right'],
                    ['qty', 'EWM Item Total QTY', 'right'],
                    ['packedQty', 'Packed QTY', 'right'],
                    ['cartons', 'Cartons', 'right'],
                    ['packStatus', 'Packing Status', 'left'],
                    ['dispatchStatus', 'Dispatch Status', 'left'],
                  ] as Array<[DetailSortKey, string, 'left' | 'right']>
                ).map(([key, label, align]) => {
                  const active = detailSort.k === key;
                  return (
                    <th
                      key={key}
                      onClick={() => handleSortDetails(key)}
                      className={`sticky top-0 z-10 bg-[var(--chip)] text-[11px] font-bold text-[var(--ink)] py-2 px-2 border-b border-[var(--line)] cursor-pointer select-none hover:text-[var(--hd2)] whitespace-nowrap ${
                        align === 'right' ? 'text-right' : 'text-left'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1">
                        {label}
                        {active ? (
                          <ArrowDownUp className="w-3 h-3 text-[var(--planned)]" aria-hidden="true" />
                        ) : (
                          <ArrowUpDown className="w-3 h-3 opacity-35" aria-hidden="true" />
                        )}
                      </span>
                    </th>
                  );
                })}
                <th className="sticky top-0 z-10 bg-[var(--chip)] text-[11px] font-bold text-[var(--ink)] py-2 px-2 border-b border-[var(--line)] text-left whitespace-nowrap">
                  Remarks
                </th>
              </tr>
            </thead>

            <tbody>
              {pageRecords.length === 0 ? (
                <tr>
                  <td colSpan={16} className="p-6 text-center text-[var(--muted)]">
                    No pending orders match your current filter criteria.
                  </td>
                </tr>
              ) : (
                pageRecords.map((rec: PendingOrderRecord) => {
                  const cAge = formatAgeBadge(rec.createdAgeDays);
                  const dAge = formatAgeBadge(rec.deliveryAgeDays);
                  return (
                    <tr
                      key={`${rec.idx}-${rec.obd}`}
                      className="hover:bg-[var(--hover)] transition-colors"
                    >
                      <td className="px-2 py-1.5 border-b border-[var(--line)] font-semibold text-[var(--ink)] num whitespace-nowrap">
                        {rec.obd}
                      </td>
                      <td className="px-2 py-1.5 border-b border-[var(--line)] whitespace-nowrap font-medium">
                        {rec.bu}
                      </td>
                      <td className="px-2 py-1.5 border-b border-[var(--line)] whitespace-nowrap">
                        {rec.scenario}
                      </td>
                      <td className="px-2 py-1.5 border-b border-[var(--line)] whitespace-nowrap">
                        {rec.whse}
                      </td>
                      <td className="px-2 py-1.5 border-b border-[var(--line)] whitespace-nowrap num text-[var(--ink2)]">
                        {rec.plannedDate ? fmtDate(rec.plannedDate) : 'Unplanned'}
                      </td>
                      <td className="px-2 py-1.5 border-b border-[var(--line)] whitespace-nowrap font-medium text-[var(--ink2)]">
                        {rec.shift}
                      </td>
                      <td className="px-2 py-1.5 border-b border-[var(--line)] whitespace-nowrap num text-[var(--ink2)]">
                        {rec.createdDate ? fmtDate(rec.createdDate) : '—'}
                      </td>
                      <td className={`px-2 py-1.5 border-b border-[var(--line)] text-right num whitespace-nowrap ${cAge.tone}`}>
                        {cAge.text}
                      </td>
                      <td className="px-2 py-1.5 border-b border-[var(--line)] whitespace-nowrap num text-[var(--ink2)]">
                        {rec.deliveryDate ? fmtDate(rec.deliveryDate) : '—'}
                      </td>
                      <td className={`px-2 py-1.5 border-b border-[var(--line)] text-right num whitespace-nowrap ${dAge.tone}`}>
                        {dAge.text}
                      </td>
                      <td className="px-2 py-1.5 border-b border-[var(--line)] text-right num font-semibold">
                        {fmt(rec.qty)}
                      </td>
                      <td className="px-2 py-1.5 border-b border-[var(--line)] text-right num text-[var(--dispatched)] font-semibold">
                        {fmt(rec.packedQty)}
                      </td>
                      <td className="px-2 py-1.5 border-b border-[var(--line)] text-right num">
                        {fmt(rec.cartons)}
                      </td>
                      <td className="px-2 py-1.5 border-b border-[var(--line)] whitespace-nowrap">
                        {rec.packStatus}
                      </td>
                      <td className="px-2 py-1.5 border-b border-[var(--line)] max-w-[230px] truncate" title={rec.dispatchStatus}>
                        {rec.dispatchStatus}
                      </td>
                      <td className="px-2 py-1.5 border-b border-[var(--line)] max-w-[180px] truncate text-[var(--ink2)]" title={rec.remarks}>
                        {rec.remarks}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
