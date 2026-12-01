import React, { useMemo } from 'react';
import { Calendar, X } from 'lucide-react';
import type {
  AvailableMetricsResult,
  AvailDateFilter,
  AvailGroupBy,
} from '../types/dispatch';
import { buildAvailableSummary, fmt, fmtDate } from '../utils/dispatchEngine';

interface AvailableOrdersPanelProps {
  availMetrics: AvailableMetricsResult;
  groupBy: AvailGroupBy;
  dateFilter: AvailDateFilter;
  onChangeGroupBy: (groupBy: AvailGroupBy) => void;
  onChangeDateFilter: <K extends keyof AvailDateFilter>(key: K, value: string) => void;
  onClearDateFilter: (which?: 'dep' | 'created' | 'all') => void;
  desktopFit?: boolean;
}

export const AvailableOrdersPanel: React.FC<AvailableOrdersPanelProps> = ({
  availMetrics,
  groupBy,
  dateFilter,
  onChangeGroupBy,
  onChangeDateFilter,
  onClearDateFilter,
  desktopFit = false,
}) => {
  const list = useMemo(
    () => buildAvailableSummary(availMetrics, groupBy),
    [availMetrics, groupBy],
  );

  const firstColLabel =
    groupBy === 'type'
      ? 'Whse Type'
      : groupBy === 'bu'
        ? 'Business Unit'
        : 'Scenario';

  const hasDepFilter = Boolean(dateFilter.depFrom || dateFilter.depTo);
  const hasCreatedFilter = Boolean(dateFilter.createdFrom || dateFilter.createdTo);
  const hasAnyDateFilter = hasDepFilter || hasCreatedFilter;

  const depRangeTitle = availMetrics.depBounds.min
    ? `Available/Over-cap Planned Route Departure Dates (Col C): ${fmtDate(
        availMetrics.depBounds.min,
      )} – ${fmtDate(availMetrics.depBounds.max)}`
    : 'Planned Route Departure Date (Col C)';

  const createdRangeTitle = availMetrics.hasCreatedDates
    ? `Available/Over-cap Created On Dates (Col H): ${fmtDate(
        availMetrics.createdBounds.min,
      )} – ${fmtDate(availMetrics.createdBounds.max)}`
    : 'Upload an Excel/CSV workbook containing Column H (Created on) to search by Created On date';

  return (
    <section
      className="bg-[var(--card)] border border-[var(--line)] rounded-[12px] flex flex-col overflow-hidden min-w-0 min-h-0 h-full"
      style={{ boxShadow: 'var(--shadow)' }}
    >
      <div
        className={`flex items-center justify-between gap-1 text-white font-display font-bold tracking-[-0.005em] ${
          desktopFit
            ? 'min-h-[30px] flex-nowrap px-2.5 py-1 text-[13px]'
            : 'min-h-[36px] flex-wrap px-3.5 py-2 text-[14px] sm:text-[15px]'
        }`}
        style={{ background: 'linear-gradient(90deg, var(--hd1), var(--hd2))' }}
      >
        <span className="whitespace-nowrap truncate">Available Orders Summary</span>
        <div
          role="group"
          aria-label="Group available orders by"
          className="inline-flex border border-white/45 rounded-[7px] overflow-hidden shrink-0"
        >
          {(
            [
              ['type', 'Process type'],
              ['bu', 'Business unit'],
              ['scenario', 'Business scenario'],
            ] as Array<[AvailGroupBy, string]>
          ).map(([val, label]) => {
            const active = groupBy === val;
            return (
              <button
                key={val}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeGroupBy(val)}
                className={`border-0 font-semibold font-sans cursor-pointer whitespace-nowrap transition-colors ${
                  desktopFit ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-1 text-[11px]'
                } ${
                  active
                    ? 'bg-white text-[#0a3f9c]'
                    : 'bg-transparent text-white hover:bg-white/15'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div
        className={`${
          desktopFit ? 'p-2 pt-1.5 gap-1' : 'p-3 pt-2.5 gap-2'
        } flex-1 min-h-0 flex flex-col`}
      >
        {/* Date Search for Column C (Planned Route Departure Date) & Column H (Created On) */}
        <div
          role="group"
          aria-label="Available orders and over-cap date search"
          className={`bg-[var(--chip)]/75 border border-[var(--line)] rounded-[8px] flex flex-col ${
            desktopFit ? 'px-2 py-1 gap-1' : 'px-2 py-1.5 gap-1'
          }`}
        >
          {/* Column C: Planned Route Departure Date */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-1" title={depRangeTitle}>
            <span
              className={`inline-flex items-center gap-1 font-bold uppercase tracking-[0.03em] text-[var(--ink2)] shrink-0 whitespace-nowrap ${
                desktopFit ? 'text-[10px] w-[86px]' : 'text-[10.5px] w-[92px]'
              }`}
            >
              <Calendar className="w-3 h-3 text-[var(--planned)] shrink-0" aria-hidden="true" />
              Route Dep. (C)
            </span>
            <input
              type="date"
              aria-label="Planned Route Departure Date from (Col C)"
              min={availMetrics.depBounds.min || undefined}
              max={availMetrics.depBounds.max || undefined}
              value={dateFilter.depFrom}
              onChange={(e) => onChangeDateFilter('depFrom', e.target.value)}
              className={`bg-[var(--card)] border border-[var(--line)] rounded-[6px] px-1.5 text-[var(--ink)] flex-1 sm:flex-none ${
                desktopFit ? 'h-[21px] text-[10.5px] w-[112px]' : 'h-[30px] sm:h-[26px] text-[11.5px] w-[124px]'
              }`}
            />
            <span className="text-[10px] font-semibold uppercase text-[var(--muted)] shrink-0">
              to
            </span>
            <input
              type="date"
              aria-label="Planned Route Departure Date to (Col C)"
              min={availMetrics.depBounds.min || undefined}
              max={availMetrics.depBounds.max || undefined}
              value={dateFilter.depTo}
              onChange={(e) => onChangeDateFilter('depTo', e.target.value)}
              className={`bg-[var(--card)] border border-[var(--line)] rounded-[6px] px-1.5 text-[var(--ink)] flex-1 sm:flex-none ${
                desktopFit ? 'h-[21px] text-[10.5px] w-[112px]' : 'h-[30px] sm:h-[26px] text-[11.5px] w-[124px]'
              }`}
            />
            {hasDepFilter && (
              <button
                type="button"
                aria-label="Clear Route Departure date search"
                title="Clear Route Departure (Col C) dates"
                onClick={() => onClearDateFilter('dep')}
                className="p-0.5 rounded text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--hover)] cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Column H: Created On */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-1" title={createdRangeTitle}>
            <span
              className={`inline-flex items-center gap-1 font-bold uppercase tracking-[0.03em] text-[var(--ink2)] shrink-0 whitespace-nowrap ${
                desktopFit ? 'text-[10px] w-[86px]' : 'text-[10.5px] w-[92px]'
              }`}
            >
              <Calendar className="w-3 h-3 text-[var(--held)] shrink-0" aria-hidden="true" />
              Created On (H)
            </span>
            <input
              type="date"
              aria-label="Created on date from (Col H)"
              disabled={!availMetrics.hasCreatedDates}
              min={availMetrics.createdBounds.min || undefined}
              max={availMetrics.createdBounds.max || undefined}
              value={dateFilter.createdFrom}
              onChange={(e) => onChangeDateFilter('createdFrom', e.target.value)}
              className={`bg-[var(--card)] border border-[var(--line)] rounded-[6px] px-1.5 text-[var(--ink)] flex-1 sm:flex-none ${
                desktopFit ? 'h-[21px] text-[10.5px] w-[112px]' : 'h-[30px] sm:h-[26px] text-[11.5px] w-[124px]'
              } ${!availMetrics.hasCreatedDates ? 'opacity-50 cursor-not-allowed' : ''}`}
            />
            <span className="text-[10px] font-semibold uppercase text-[var(--muted)] shrink-0">
              to
            </span>
            <input
              type="date"
              aria-label="Created on date to (Col H)"
              disabled={!availMetrics.hasCreatedDates}
              min={availMetrics.createdBounds.min || undefined}
              max={availMetrics.createdBounds.max || undefined}
              value={dateFilter.createdTo}
              onChange={(e) => onChangeDateFilter('createdTo', e.target.value)}
              className={`bg-[var(--card)] border border-[var(--line)] rounded-[6px] px-1.5 text-[var(--ink)] flex-1 sm:flex-none ${
                desktopFit ? 'h-[21px] text-[10.5px] w-[112px]' : 'h-[30px] sm:h-[26px] text-[11.5px] w-[124px]'
              } ${!availMetrics.hasCreatedDates ? 'opacity-50 cursor-not-allowed' : ''}`}
            />
            {hasCreatedFilter ? (
              <button
                type="button"
                aria-label="Clear Created on date search"
                title="Clear Created On (Col H) dates"
                onClick={() => onClearDateFilter('created')}
                className="p-0.5 rounded text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--hover)] cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            ) : !availMetrics.hasCreatedDates ? (
              <span
                className="text-[9px] font-semibold text-[var(--muted)] whitespace-nowrap ml-auto"
                title={createdRangeTitle}
              >
                Upload Col H
              </span>
            ) : null}
          </div>
        </div>

        <div
          className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[var(--ink2)] ${
            desktopFit ? 'text-[10.5px]' : 'text-[11.5px]'
          }`}
        >
          <span
            className={`${
              desktopFit ? 'text-[10.5px]' : 'text-[11px]'
            } text-[var(--muted)] mr-auto inline-flex items-center gap-1`}
          >
            <span>{hasAnyDateFilter ? 'Date-filtered' : 'Next schedules / over-cap'}</span>
            {hasAnyDateFilter && (
              <button
                type="button"
                onClick={() => onClearDateFilter('all')}
                className="text-[10px] font-semibold text-[var(--planned)] hover:underline cursor-pointer"
              >
                Clear
              </button>
            )}
          </span>
          <span className="inline-flex items-center gap-1">
            <i
              className="inline-block w-[7px] h-[7px] rounded-[2px]"
              style={{ background: 'var(--held)' }}
              aria-hidden="true"
            />
            Next schedules <b className="text-[var(--ink)] num">{fmt(availMetrics.avq)}</b>
          </span>
          <span className="inline-flex items-center gap-1">
            <i
              className="inline-block w-[7px] h-[7px] rounded-[2px]"
              style={{ background: 'var(--affected)' }}
              aria-hidden="true"
            />
            Over-cap <b className="text-[var(--ink)] num">{fmt(availMetrics.ocq)}</b>
          </span>
        </div>

        <div
          className={`overflow-auto flex-1 min-h-0 border border-[var(--line)] rounded-[8px] dash-scroll ${
            desktopFit ? 'max-h-[148px]' : 'max-h-[360px] 2xl:max-h-none'
          }`}
        >
          <table
            className={`w-full border-collapse ${
              desktopFit ? 'text-[11.5px]' : 'text-[12px] sm:text-[12.5px]'
            }`}
          >
            <thead>
              <tr>
                <th
                  className={`sticky top-0 z-10 bg-[var(--chip)] ${
                    desktopFit ? 'text-[10.5px] py-1 px-1.5' : 'text-[11px] py-1.5 px-1.5'
                  } leading-[1.15] text-[var(--ink)] font-bold border-b border-[var(--line)] text-left align-bottom`}
                >
                  {firstColLabel}
                </th>
                <th
                  className={`sticky top-0 z-10 bg-[var(--chip)] ${
                    desktopFit ? 'text-[10.5px] py-1 px-1.5' : 'text-[11px] py-1.5 px-1.5'
                  } leading-[1.15] text-[var(--ink)] font-bold border-b border-[var(--line)] text-right align-bottom`}
                >
                  Source
                </th>
                <th
                  className={`sticky top-0 z-10 bg-[var(--chip)] ${
                    desktopFit ? 'text-[10.5px] py-1 px-1.5' : 'text-[11px] py-1.5 px-1.5'
                  } leading-[1.15] text-[var(--ink)] font-bold border-b border-[var(--line)] text-right align-bottom`}
                >
                  Avail{desktopFit ? ' Qty' : <><br />Qty</>}
                </th>
                <th
                  className={`sticky top-0 z-10 bg-[var(--chip)] ${
                    desktopFit ? 'text-[10.5px] py-1 px-1.5' : 'text-[11px] py-1.5 px-1.5'
                  } leading-[1.15] text-[var(--ink)] font-bold border-b border-[var(--line)] text-right align-bottom`}
                >
                  Disp.{desktopFit ? ' Qty' : <><br />Qty</>}
                </th>
                <th
                  className={`sticky top-0 z-10 bg-[var(--chip)] ${
                    desktopFit ? 'text-[10.5px] py-1 px-1.5' : 'text-[11px] py-1.5 px-1.5'
                  } leading-[1.15] text-[var(--ink)] font-bold border-b border-[var(--line)] text-right align-bottom`}
                >
                  Cartons
                </th>
              </tr>
            </thead>
            <tbody>
              {list.length ? (
                list.map((row) => {
                  const rowH = desktopFit ? 'h-[22px]' : 'h-[25px]';
                  return (
                    <tr key={`${row.l1}-${row.l2}`} className="hover:bg-[var(--hover)]">
                      <td className={`text-left px-1.5 ${rowH} border-b border-[var(--line)] whitespace-nowrap font-medium`}>
                        {row.l1}
                      </td>
                      <td className={`text-right px-1.5 ${rowH} border-b border-[var(--line)] whitespace-nowrap`}>
                        {row.l2}
                      </td>
                      <td className={`text-right px-1.5 ${rowH} border-b border-[var(--line)] whitespace-nowrap num`}>
                        {fmt(row.q)}
                      </td>
                      <td className={`text-right px-1.5 ${rowH} border-b border-[var(--line)] whitespace-nowrap num`}>
                        {fmt(row.d)}
                      </td>
                      <td className={`text-right px-1.5 ${rowH} border-b border-[var(--line)] whitespace-nowrap num`}>
                        {fmt(row.c)}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5} className="p-4 text-center text-[var(--muted)]">
                    No available or over-cap orders match these dates
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr>
                <td className={`text-left px-1.5 ${desktopFit ? 'h-[23px]' : 'h-[26px]'} font-bold bg-[var(--chip)]`}>Total</td>
                <td className={`text-right px-1.5 ${desktopFit ? 'h-[23px]' : 'h-[26px]'} font-bold bg-[var(--chip)]`}>-</td>
                <td className={`text-right px-1.5 ${desktopFit ? 'h-[23px]' : 'h-[26px]'} font-bold bg-[var(--chip)] num`}>
                  {fmt(availMetrics.aq)}
                </td>
                <td className={`text-right px-1.5 ${desktopFit ? 'h-[23px]' : 'h-[26px]'} font-bold bg-[var(--chip)] num`}>
                  {fmt(availMetrics.adq)}
                </td>
                <td className={`text-right px-1.5 ${desktopFit ? 'h-[23px]' : 'h-[26px]'} font-bold bg-[var(--chip)] num`}>
                  {fmt(availMetrics.ac)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </section>
  );
};
