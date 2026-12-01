import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Info, RotateCcw, Search, X } from 'lucide-react';
import type { Dataset, FilterState, PlanBasis } from '../types/dispatch';
import { fmt, fmtDate, getAllScenarios } from '../utils/dispatchEngine';

interface FilterBarProps {
  dataset: Dataset;
  filters: FilterState;
  filteredCount: number;
  dateBounds: { min: string; max: string };
  notesOpen: boolean;
  onToggleBU: (buIndex: number) => void;
  onChangeFilter: <K extends keyof FilterState>(key: K, value: FilterState[K]) => void;
  onReset: () => void;
  onToggleNotes: () => void;
  desktopFit?: boolean;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  dataset,
  filters,
  filteredCount,
  dateBounds,
  notesOpen,
  onToggleBU,
  onChangeFilter,
  onReset,
  onToggleNotes,
  desktopFit = false,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const buOptions = useMemo(() => {
    const counts = new Array<number>(dataset.T.bu.length).fill(0);
    for (const r of dataset.R) {
      counts[r[1]] = (counts[r[1]] || 0) + 1;
    }
    return dataset.T.bu
      .map((name, idx) => ({ name, idx, count: counts[idx] || 0 }))
      .filter((x) => Boolean(x.name))
      .sort((a, b) => b.count - a.count);
  }, [dataset]);

  const brands = useMemo(
    () => [...dataset.T.brand].filter(Boolean).sort(),
    [dataset.T.brand],
  );

  const docs = useMemo(
    () => [...dataset.T.doc].filter(Boolean).sort(),
    [dataset.T.doc],
  );

  const scenarios = useMemo(() => getAllScenarios(dataset), [dataset]);

  const plannedDates = useMemo(
    () => [...new Set(dataset.R.map((r) => r[18]).filter(Boolean))].sort().reverse(),
    [dataset.R],
  );

  const shifts = useMemo(
    () =>
      (dataset.T.shift || [])
        .map((name, idx) => ({ name, idx }))
        .filter((x) => Boolean(x.name)),
    [dataset.T.shift],
  );

  const searchTrimmed = filters.search.trim();
  const showingSummary = `${searchTrimmed ? `"${searchTrimmed}" · ` : ''}${
    filters.pdate ? fmtDate(filters.pdate) : 'all planned dates'
  } · ${filters.shift ? `${filters.shift} shift` : 'all shifts'} · ${fmt(
    filteredCount,
  )} order lines`;

  const hasActiveFilters = Boolean(
    filters.bus.length ||
      filters.brand ||
      filters.doc ||
      filters.scenario ||
      searchTrimmed ||
      filters.from ||
      filters.to ||
      filters.pdate ||
      filters.shift,
  );

  const buSet = new Set(filters.bus);

  return (
    <div className="flex flex-col gap-2">
      {/* Mobile sticky filter toggle */}
      {!desktopFit && (
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          className="md:hidden sticky top-0 z-20 flex items-center justify-between gap-2.5 w-full min-h-[44px] px-3.5 py-2 rounded-[12px] border border-[var(--line)] bg-[var(--card)] text-[var(--ink)] font-semibold cursor-pointer"
          style={{ boxShadow: 'var(--shadow)' }}
        >
          <span className="inline-flex items-center gap-1.5 font-bold shrink-0 text-[13px]">
            Filters
            {mobileOpen ? (
              <ChevronUp className="w-4 h-4 text-[var(--muted)]" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[var(--muted)]" aria-hidden="true" />
            )}
          </span>
          <span className="text-[12px] font-medium text-[var(--muted)] truncate">
            {showingSummary}
          </span>
        </button>
      )}

      {/* Primary & secondary filter bars */}
      <div
        className={`${desktopFit ? 'flex' : mobileOpen ? 'flex' : 'hidden'} md:flex flex-col ${
          desktopFit ? 'gap-1' : 'gap-1.5'
        }`}
      >
        {/* Bar 1: BUs, Brand, Doc Type, Business Scenario, Plan Basis, Reset, Notes */}
        <div
          role="group"
          aria-label="Filters"
          className={`flex flex-wrap items-center bg-[var(--card)] border border-[var(--line)] rounded-[10px] px-2 ${
            desktopFit ? 'gap-1.5 py-1 min-h-[36px]' : 'gap-1.5 sm:gap-2 py-2 xl:py-1.5 xl:min-h-[44px]'
          }`}
          style={{ boxShadow: 'var(--shadow)' }}
        >
          <div className="flex flex-wrap items-center gap-1">
            {buOptions.map((b) => {
              const active = buSet.has(b.idx);
              return (
                <button
                  key={b.idx}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onToggleBU(b.idx)}
                  className={`rounded-[999px] border font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                    desktopFit
                      ? 'px-2 py-0.5 text-[11px] min-h-0'
                      : 'px-2.5 py-1.5 xl:py-1 text-[12px] xl:text-[11.5px] min-h-[34px] xl:min-h-0'
                  } ${
                    active
                      ? 'bg-[var(--hd2)] border-[var(--hd2)] text-white'
                      : 'bg-[var(--chip)] border-[var(--line)] text-[var(--ink2)] hover:bg-[var(--hover)]'
                  }`}
                >
                  {b.name}
                </button>
              );
            })}
          </div>

          <span
            className={`${desktopFit ? 'block' : 'hidden xl:block'} w-px h-[20px] bg-[var(--line)]`}
            aria-hidden="true"
          />

          <select
            aria-label="Brand"
            value={filters.brand}
            onChange={(e) => onChangeFilter('brand', e.target.value)}
            className={`bg-[var(--chip)] border border-[var(--line)] rounded-[7px] px-2 py-0.5 text-[var(--ink)] ${
              desktopFit
                ? 'h-[26px] text-[11.5px] flex-none min-w-[104px]'
                : 'h-[36px] xl:h-[30px] text-[12.5px] flex-1 sm:flex-none min-w-[122px]'
            }`}
          >
            <option value="">All brands</option>
            {brands.map((brand) => (
              <option key={brand} value={brand}>
                {brand}
              </option>
            ))}
          </select>

          <select
            aria-label="Document type"
            value={filters.doc}
            onChange={(e) => onChangeFilter('doc', e.target.value)}
            className={`bg-[var(--chip)] border border-[var(--line)] rounded-[7px] px-2 py-0.5 text-[var(--ink)] ${
              desktopFit
                ? 'h-[26px] text-[11.5px] flex-none min-w-[110px]'
                : 'h-[36px] xl:h-[30px] text-[12.5px] flex-1 sm:flex-none min-w-[132px]'
            }`}
          >
            <option value="">All doc types</option>
            {docs.map((doc) => (
              <option key={doc} value={doc}>
                {doc}
              </option>
            ))}
          </select>

          <select
            aria-label="Business scenario"
            value={filters.scenario}
            onChange={(e) => onChangeFilter('scenario', e.target.value)}
            className={`bg-[var(--chip)] border border-[var(--line)] rounded-[7px] px-2 py-0.5 text-[var(--ink)] ${
              desktopFit
                ? 'h-[26px] text-[11.5px] flex-none min-w-[122px]'
                : 'h-[36px] xl:h-[30px] text-[12.5px] flex-1 sm:flex-none min-w-[144px]'
            }`}
          >
            <option value="">All scenarios</option>
            {scenarios.map((scen) => (
              <option key={scen} value={scen}>
                {scen}
              </option>
            ))}
          </select>

          <span
            className={`${desktopFit ? 'block' : 'hidden xl:block'} w-px h-[20px] bg-[var(--line)]`}
            aria-hidden="true"
          />

          <div
            role="group"
            aria-label="Plan basis"
            className="inline-flex border border-[var(--line)] rounded-[7px] overflow-hidden shrink-0"
          >
            {(
              [
                ['initial', 'Initial plan', 'Plan = Initial Planned rows only'],
                [
                  'all',
                  '+ Next schedules',
                  'Plan also includes orders available for next schedules (workbook basis)',
                ],
              ] as Array<[PlanBasis, string, string]>
            ).map(([basis, label, title]) => {
              const active = filters.basis === basis;
              return (
                <button
                  key={basis}
                  type="button"
                  aria-pressed={active}
                  title={title}
                  onClick={() => onChangeFilter('basis', basis)}
                  className={`border-0 font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                    desktopFit
                      ? 'px-2 py-0.5 text-[11.5px] min-h-[24px]'
                      : 'px-2.5 py-1.5 xl:py-1 text-[12px] min-h-[36px] xl:min-h-[28px]'
                  } ${
                    active
                      ? 'bg-[var(--planned)] text-white'
                      : 'bg-[var(--chip)] text-[var(--ink2)] hover:bg-[var(--hover)]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 ml-auto">
            <button
              type="button"
              onClick={onReset}
              title={`Showing ${fmt(filteredCount)} of ${fmt(dataset.R.length)} order lines${
                hasActiveFilters ? ' (filtered)' : ''
              }.`}
              className={`inline-flex items-center gap-1 border border-[var(--line)] bg-[var(--chip)] hover:bg-[var(--hover)] rounded-[7px] px-2 cursor-pointer font-semibold text-[var(--ink2)] whitespace-nowrap ${
                desktopFit ? 'h-[26px] text-[11.5px]' : 'h-[36px] xl:h-[30px] text-[12px]'
              }`}
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              Reset
            </button>

            <button
              type="button"
              aria-expanded={notesOpen}
              onClick={onToggleNotes}
              className={`inline-flex items-center gap-1 border rounded-[7px] px-2 cursor-pointer font-semibold whitespace-nowrap transition-colors ${
                desktopFit ? 'h-[26px] text-[11.5px]' : 'h-[36px] xl:h-[30px] text-[12px]'
              } ${
                notesOpen
                  ? 'bg-[var(--planned)] text-white border-[var(--planned)]'
                  : 'border-[var(--line)] bg-[var(--chip)] hover:bg-[var(--hover)] text-[var(--ink2)]'
              }`}
            >
              <Info className="w-3 h-3" aria-hidden="true" />
              Notes
            </button>
          </div>
        </div>

        {/* Bar 2: Search, Planned date, Shift, Route departure, Showing scope */}
        <div
          role="group"
          aria-label="Search, planned date and shift"
          className={`flex flex-wrap items-center bg-[var(--card)] border border-[var(--line)] rounded-[10px] px-2 ${
            desktopFit ? 'gap-1.5 py-1 min-h-[34px]' : 'gap-2 py-2 xl:py-1.5 xl:min-h-[42px]'
          }`}
          style={{ boxShadow: 'var(--shadow)' }}
        >
          <div className={`relative shrink-0 ${desktopFit ? 'w-[205px]' : 'w-full sm:w-[230px] lg:w-[250px]'}`}>
            <Search
              className="w-3.5 h-3.5 text-[var(--muted)] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              role="searchbox"
              aria-label="Search order IDs or keywords"
              placeholder="Search OBD ID, store, brand, status..."
              value={filters.search}
              onChange={(e) => onChangeFilter('search', e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && filters.search) {
                  onChangeFilter('search', '');
                }
              }}
              className={`w-full bg-[var(--chip)] border border-[var(--line)] rounded-[7px] pl-7 pr-6 py-0.5 text-[var(--ink)] placeholder:text-[var(--muted)] ${
                desktopFit ? 'h-[26px] text-[11.5px]' : 'h-[36px] xl:h-[30px] text-[12.5px]'
              }`}
            />
            {filters.search && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => onChangeFilter('search', '')}
                className="absolute right-1 top-1/2 -translate-y-1/2 p-1 rounded text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
              >
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            )}
          </div>

          <span
            className={`${desktopFit ? 'block' : 'hidden xl:block'} w-px h-[20px] bg-[var(--line)]`}
            aria-hidden="true"
          />

          <span className="text-[10px] font-bold tracking-[0.06em] uppercase text-[var(--muted)] whitespace-nowrap">
            Planned date
          </span>

          {!plannedDates.length ? (
            <span className="text-[11.5px] text-[var(--muted)]">
              No Planned date column in this file
            </span>
          ) : plannedDates.length <= 4 ? (
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                aria-pressed={filters.pdate === ''}
                onClick={() => onChangeFilter('pdate', '')}
                className={`rounded-[999px] border font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                  desktopFit
                    ? 'px-2.5 py-0.5 text-[11.5px] min-h-0'
                    : 'px-3 py-1.5 xl:py-1 text-[12px] min-h-[34px] xl:min-h-0'
                } ${
                  filters.pdate === ''
                    ? 'bg-[var(--hd2)] border-[var(--hd2)] text-white'
                    : 'bg-[var(--chip)] border-[var(--line)] text-[var(--ink2)] hover:bg-[var(--hover)]'
                }`}
              >
                All
              </button>
              {plannedDates.map((d) => {
                const active = filters.pdate === d;
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChangeFilter('pdate', d)}
                    className={`rounded-[999px] border font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                      desktopFit
                        ? 'px-2.5 py-0.5 text-[11.5px] min-h-0'
                        : 'px-3 py-1.5 xl:py-1 text-[12px] min-h-[34px] xl:min-h-0'
                    } ${
                      active
                        ? 'bg-[var(--hd2)] border-[var(--hd2)] text-white'
                        : 'bg-[var(--chip)] border-[var(--line)] text-[var(--ink2)] hover:bg-[var(--hover)]'
                    }`}
                  >
                    {fmtDate(d)}
                  </button>
                );
              })}
            </div>
          ) : (
            <select
              aria-label="Planned date"
              value={filters.pdate}
              onChange={(e) => onChangeFilter('pdate', e.target.value)}
              className={`bg-[var(--chip)] border border-[var(--line)] rounded-[7px] px-2 py-0.5 text-[var(--ink)] min-w-[130px] ${
                desktopFit ? 'h-[26px] text-[11.5px]' : 'h-[36px] xl:h-[30px] text-[12.5px]'
              }`}
            >
              <option value="">All dates</option>
              {plannedDates.map((d) => (
                <option key={d} value={d}>
                  {fmtDate(d)}
                </option>
              ))}
            </select>
          )}

          <span
            className={`${desktopFit ? 'block' : 'hidden xl:block'} w-px h-[20px] bg-[var(--line)]`}
            aria-hidden="true"
          />

          <span className="text-[10px] font-bold tracking-[0.06em] uppercase text-[var(--muted)] whitespace-nowrap">
            Shift
          </span>

          {!shifts.length ? (
            <span className="text-[11.5px] text-[var(--muted)]">
              No Shift column in this file
            </span>
          ) : (
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                aria-pressed={filters.shift === ''}
                onClick={() => onChangeFilter('shift', '')}
                className={`rounded-[999px] border font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                  desktopFit
                    ? 'px-2.5 py-0.5 text-[11.5px] min-h-0'
                    : 'px-3 py-1.5 xl:py-1 text-[12px] min-h-[34px] xl:min-h-0'
                } ${
                  filters.shift === ''
                    ? 'bg-[var(--hd2)] border-[var(--hd2)] text-white'
                    : 'bg-[var(--chip)] border-[var(--line)] text-[var(--ink2)] hover:bg-[var(--hover)]'
                }`}
              >
                All
              </button>
              {shifts.map((s) => {
                const active = filters.shift === s.name;
                return (
                  <button
                    key={s.idx}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChangeFilter('shift', s.name)}
                    className={`rounded-[999px] border font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                      desktopFit
                        ? 'px-2.5 py-0.5 text-[11.5px] min-h-0'
                        : 'px-3 py-1.5 xl:py-1 text-[12px] min-h-[34px] xl:min-h-0'
                    } ${
                      active
                        ? 'bg-[var(--hd2)] border-[var(--hd2)] text-white'
                        : 'bg-[var(--chip)] border-[var(--line)] text-[var(--ink2)] hover:bg-[var(--hover)]'
                    }`}
                  >
                    {s.name}
                  </button>
                );
              })}
            </div>
          )}

          <span
            className={`${desktopFit ? 'block' : 'hidden xl:block'} w-px h-[20px] bg-[var(--line)]`}
            aria-hidden="true"
          />

          <div className="flex flex-wrap items-center gap-1">
            <span className="text-[10px] font-bold tracking-[0.06em] uppercase text-[var(--muted)] whitespace-nowrap">
              Route departure
            </span>
            <input
              type="date"
              aria-label="Departure from"
              min={dateBounds.min}
              max={dateBounds.max}
              value={filters.from}
              onChange={(e) => onChangeFilter('from', e.target.value)}
              className={`bg-[var(--chip)] border border-[var(--line)] rounded-[7px] px-1.5 py-0.5 text-[var(--ink)] ${
                desktopFit ? 'h-[26px] text-[11.5px] w-[118px]' : 'h-[36px] xl:h-[30px] text-[12px] w-[126px]'
              }`}
            />
            <span className="text-[10px] font-bold tracking-[0.06em] uppercase text-[var(--muted)] whitespace-nowrap">
              to
            </span>
            <input
              type="date"
              aria-label="Departure to"
              min={dateBounds.min}
              max={dateBounds.max}
              value={filters.to}
              onChange={(e) => onChangeFilter('to', e.target.value)}
              className={`bg-[var(--chip)] border border-[var(--line)] rounded-[7px] px-1.5 py-0.5 text-[var(--ink)] ${
                desktopFit ? 'h-[26px] text-[11.5px] w-[118px]' : 'h-[36px] xl:h-[30px] text-[12px] w-[126px]'
              }`}
            />
          </div>

          <div
            className={`${
              desktopFit
                ? 'ml-auto whitespace-nowrap text-[11.5px]'
                : 'xl:ml-auto whitespace-normal sm:whitespace-nowrap text-[12px]'
            } text-[var(--ink2)] font-semibold`}
          >
            Showing: {showingSummary}
          </div>
        </div>
      </div>
    </div>
  );
};
