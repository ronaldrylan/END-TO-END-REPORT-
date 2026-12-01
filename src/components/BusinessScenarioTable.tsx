import React, { useMemo, useState } from 'react';
import type { AggregatedMetrics, SortKey, SortState } from '../types/dispatch';
import { fmt, pct } from '../utils/dispatchEngine';

interface BusinessScenarioTableProps {
  metrics: AggregatedMetrics;
  selectedScenario: string;
  onSelectScenario: (scenario: string) => void;
  desktopFit?: boolean;
}

export const BusinessScenarioTable: React.FC<BusinessScenarioTableProps> = ({
  metrics,
  selectedScenario,
  onSelectScenario,
  desktopFit = false,
}) => {
  const [sort, setSort] = useState<SortState>({ k: 'p', dir: -1 });

  const rows = useMemo(() => {
    return metrics.scen
      .map((s) => ({ ...s, r: s.p ? s.d / s.p : 0 }))
      .sort((a, b) => {
        const av = a[sort.k];
        const bv = b[sort.k];
        if (typeof av === 'string' && typeof bv === 'string') {
          return sort.dir * av.localeCompare(bv);
        }
        return sort.dir * ((av as number) - (bv as number));
      });
  }, [metrics.scen, sort]);

  const handleSort = (k: SortKey) => {
    setSort((prev) =>
      prev.k === k
        ? { k, dir: prev.dir === 1 ? -1 : 1 }
        : { k, dir: k === 'n' ? 1 : -1 },
    );
  };

  const cols: Array<{ label: React.ReactNode; key: SortKey }> = [
    { label: <>Business<br />Scenario</>, key: 'n' },
    { label: <>Planned<br />Orders</>, key: 'p' },
    { label: <>Affected<br />Orders</>, key: 'a' },
    { label: <>Final<br />Dispatched</>, key: 'd' },
    { label: <>Dispatch<br />Rate</>, key: 'r' },
  ];

  return (
    <section
      className="bg-[var(--card)] border border-[var(--line)] rounded-[12px] flex flex-col overflow-hidden min-w-0 min-h-0 h-full"
      style={{ boxShadow: 'var(--shadow)' }}
    >
      <div
        className={`${
          desktopFit
            ? 'min-h-[30px] px-3 py-1 text-[13px]'
            : 'min-h-[36px] px-3.5 py-1.5 text-[14px] sm:text-[15px]'
        } flex items-center justify-between gap-2 text-white font-display font-bold tracking-[-0.005em]`}
        style={{ background: 'linear-gradient(90deg, var(--hd1), var(--hd2))' }}
      >
        <span>Business Scenario Performance</span>
        {selectedScenario && (
          <span className="text-[11px] font-sans font-semibold bg-white/15 px-2 py-0.5 rounded-md truncate max-w-[140px]">
            {selectedScenario}
          </span>
        )}
      </div>

      <div
        className={`overflow-auto flex-1 min-h-0 dash-scroll ${
          desktopFit ? 'max-h-[222px]' : 'max-h-[400px] 2xl:max-h-none'
        }`}
      >
        <table
          className={`w-full border-collapse ${
            desktopFit ? 'text-[11.5px]' : 'text-[12px] sm:text-[12.5px]'
          }`}
        >
          <thead>
            <tr>
              {cols.map((col, idx) => {
                const isSorted = sort.k === col.key;
                const arrow = isSorted ? (sort.dir > 0 ? ' ▲' : ' ▼') : '';
                return (
                  <th
                    key={col.key}
                    onClick={() => handleSort(col.key)}
                    aria-sort={
                      isSorted ? (sort.dir > 0 ? 'ascending' : 'descending') : 'none'
                    }
                    className={`sticky top-0 z-10 bg-[var(--chip)] ${
                      desktopFit ? 'text-[10.5px] py-1 px-1.5' : 'text-[11px] py-1.5 px-1.5'
                    } leading-[1.15] text-[var(--ink)] font-bold border-b border-[var(--line)] cursor-pointer select-none hover:text-[var(--hd2)] align-bottom ${
                      idx === 0 ? 'text-left' : 'text-right'
                    }`}
                  >
                    {col.label}
                    {arrow}
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody>
            {rows.length ? (
              rows.map((row) => {
                const isSelected = selectedScenario === row.n;
                const badgeBg =
                  row.r >= 0.9
                    ? 'color-mix(in srgb, var(--dispatched) 24%, var(--card))'
                    : row.r >= 0.75
                      ? 'color-mix(in srgb, var(--s4) 30%, var(--card))'
                      : 'color-mix(in srgb, var(--affected) 26%, var(--card))';
                const rowH = desktopFit ? 'h-[24px]' : 'h-[28px]';

                return (
                  <tr
                    key={row.n}
                    onClick={() => onSelectScenario(isSelected ? '' : row.n)}
                    title="Click to filter by this Business Scenario"
                    className={`cursor-pointer transition-colors hover:bg-[var(--hover)] ${
                      isSelected ? 'bg-[var(--chip)] font-semibold' : ''
                    }`}
                  >
                    <td className={`text-left px-1.5 ${rowH} border-b border-[var(--line)] whitespace-nowrap text-[var(--ink)] font-medium`}>
                      {row.n}
                    </td>
                    <td className={`text-right px-1.5 ${rowH} border-b border-[var(--line)] whitespace-nowrap num`}>
                      {fmt(row.p)}
                    </td>
                    <td className={`text-right px-1.5 ${rowH} border-b border-[var(--line)] whitespace-nowrap num`}>
                      {fmt(row.a)}
                    </td>
                    <td className={`text-right px-1.5 ${rowH} border-b border-[var(--line)] whitespace-nowrap num`}>
                      {fmt(row.d)}
                    </td>
                    <td className={`text-right px-1.5 ${rowH} border-b border-[var(--line)] whitespace-nowrap num`}>
                      <span
                        className={`inline-block min-w-[46px] text-center rounded-[6px] px-1.5 py-0.5 font-bold ${
                          desktopFit ? 'text-[10.5px]' : 'text-[11px] sm:text-[11.5px]'
                        } text-[var(--ink)]`}
                        style={{ background: badgeBg }}
                      >
                        {pct(row.r)}
                      </span>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={5} className="p-5 text-center text-[var(--muted)]">
                  No scenario orders for the current filters
                </td>
              </tr>
            )}
          </tbody>

          <tfoot>
            <tr>
              <td className={`text-left px-1.5 ${desktopFit ? 'h-[25px]' : 'h-[28px]'} font-bold bg-[var(--chip)]`}>Total</td>
              <td className={`text-right px-1.5 ${desktopFit ? 'h-[25px]' : 'h-[28px]'} font-bold bg-[var(--chip)] num`}>
                {fmt(metrics.P)}
              </td>
              <td className={`text-right px-1.5 ${desktopFit ? 'h-[25px]' : 'h-[28px]'} font-bold bg-[var(--chip)] num`}>
                {fmt(metrics.U)}
              </td>
              <td className={`text-right px-1.5 ${desktopFit ? 'h-[25px]' : 'h-[28px]'} font-bold bg-[var(--chip)] num`}>
                {fmt(metrics.D)}
              </td>
              <td className={`text-right px-1.5 ${desktopFit ? 'h-[25px]' : 'h-[28px]'} font-bold bg-[var(--chip)] num`}>
                {pct(metrics.rate)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
};
