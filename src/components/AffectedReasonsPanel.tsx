import React from 'react';
import { AlertTriangle } from 'lucide-react';
import type { AggregatedMetrics } from '../types/dispatch';
import { fmt, pct } from '../utils/dispatchEngine';

interface AffectedReasonsPanelProps {
  metrics: AggregatedMetrics;
  reasonClasses: Record<string, number>;
  desktopFit?: boolean;
}

export const AffectedReasonsPanel: React.FC<AffectedReasonsPanelProps> = ({
  metrics,
  reasonClasses,
  desktopFit = false,
}) => {
  const getColorVar = (reasonName: string): string => {
    const idx = reasonClasses[reasonName] || 4;
    return `var(--s${idx})`;
  };

  const getBadgeBg = (reasonName: string): string => {
    const idx = reasonClasses[reasonName] || 3;
    const clamped = Math.min(Math.max(idx, 1), 3);
    const ratio = clamped === 1 ? '26%' : '28%';
    return `color-mix(in srgb, var(--s${clamped}) ${ratio}, var(--card))`;
  };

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
        } flex items-center text-white font-display font-bold tracking-[-0.005em]`}
        style={{ background: 'linear-gradient(90deg, var(--hd1), var(--hd2))' }}
      >
        Affected Orders by Reason
      </div>

      <div className={`${desktopFit ? 'p-2 gap-1.5' : 'p-3 gap-2.5'} flex-1 min-h-0 flex flex-col`}>
        <div
          className={`overflow-auto border border-[var(--line)] rounded-[8px] dash-scroll ${
            desktopFit ? 'max-h-[120px]' : 'max-h-[210px]'
          }`}
        >
          <table className={`w-full border-collapse ${desktopFit ? 'text-[11.5px]' : 'text-[13px]'}`}>
            <thead>
              <tr>
                <th
                  className={`sticky top-0 z-10 bg-[var(--chip)] ${
                    desktopFit ? 'text-[11px] h-[25px]' : 'text-[12px] h-[30px]'
                  } text-[var(--ink)] font-bold px-2 border-b border-[var(--line)] text-left whitespace-nowrap`}
                >
                  Reason / Remarks
                </th>
                <th
                  className={`sticky top-0 z-10 bg-[var(--chip)] ${
                    desktopFit ? 'text-[11px] h-[25px]' : 'text-[12px] h-[30px]'
                  } text-[var(--ink)] font-bold px-2 border-b border-[var(--line)] text-right whitespace-nowrap`}
                >
                  Qty Impact
                </th>
                <th
                  className={`sticky top-0 z-10 bg-[var(--chip)] ${
                    desktopFit ? 'text-[11px] h-[25px]' : 'text-[12px] h-[30px]'
                  } text-[var(--ink)] font-bold px-2 border-b border-[var(--line)] text-right whitespace-nowrap`}
                >
                  % of Affected
                </th>
              </tr>
            </thead>
            <tbody>
              {metrics.rs.length ? (
                metrics.rs.map((r) => (
                  <tr key={r.n} className="hover:bg-[var(--hover)]">
                    <td className="text-left px-2 py-1 border-b border-[var(--line)] whitespace-normal leading-[1.2] text-[var(--ink)]">
                      <i
                        className="inline-block w-[8px] h-[8px] rounded-[2px] mr-1.5 align-middle"
                        style={{ background: getColorVar(r.n) }}
                        aria-hidden="true"
                      />
                      {r.n}
                    </td>
                    <td className="text-right px-2 py-1 border-b border-[var(--line)] whitespace-nowrap num">
                      {fmt(r.q)}
                    </td>
                    <td className="text-right px-2 py-1 border-b border-[var(--line)] whitespace-nowrap num">
                      <span
                        className={`inline-block min-w-[48px] text-center rounded-[6px] px-1.5 py-0.5 font-bold ${
                          desktopFit ? 'text-[10.5px]' : 'text-[12px]'
                        } text-[var(--ink)]`}
                        style={{ background: getBadgeBg(r.n) }}
                      >
                        {metrics.U ? pct(r.q / metrics.U) : '0.0%'}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={3} className="p-5 text-center text-[var(--muted)]">
                    No affected orders
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr>
                <td className={`text-left px-2 ${desktopFit ? 'h-[24px]' : 'h-[28px]'} font-bold bg-[var(--chip)]`}>Total</td>
                <td className={`text-right px-2 ${desktopFit ? 'h-[24px]' : 'h-[28px]'} font-bold bg-[var(--chip)] num`}>
                  {fmt(metrics.U)}
                </td>
                <td className={`text-right px-2 ${desktopFit ? 'h-[24px]' : 'h-[28px]'} font-bold bg-[var(--chip)] num`}>
                  {metrics.U ? '100.0%' : '0.0%'}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div
          className={`flex ${desktopFit ? 'h-[8px]' : 'h-[10px]'} rounded-[5px] overflow-hidden gap-[2px] bg-[var(--track)] shrink-0`}
          aria-hidden="true"
        >
          {metrics.U > 0 &&
            metrics.rs.map((r) => (
              <i
                key={r.n}
                title={r.n}
                className="block h-full"
                style={{
                  width: `${(r.q / metrics.U) * 100}%`,
                  background: getColorVar(r.n),
                }}
              />
            ))}
        </div>

        <div
          className={`flex items-center gap-2 rounded-[9px] font-semibold border text-[var(--ink)] ${
            desktopFit ? 'px-2.5 py-1.5 text-[11.5px]' : 'px-3 py-2 text-[12.5px] sm:text-[13px]'
          }`}
          style={{
            background: 'color-mix(in srgb, var(--affected) 14%, var(--card))',
            borderColor: 'color-mix(in srgb, var(--affected) 40%, var(--card))',
          }}
        >
          <AlertTriangle
            className={`${desktopFit ? 'w-5 h-5' : 'w-6 h-6'} shrink-0`}
            style={{ color: 'var(--affected)' }}
            aria-hidden="true"
          />
          <span>
            Total of cartons failed but pick and pack fully completed:{' '}
            <b className={`font-display font-bold ${desktopFit ? 'text-[14px]' : 'text-[15px] sm:text-[16px]'} num`}>
              {fmt(metrics.fc)}
            </b>
          </span>
        </div>

        <div
          className={`flex items-center gap-2 rounded-[9px] font-semibold border text-[var(--ink)] ${
            desktopFit ? 'px-2.5 py-1.5 text-[11.5px]' : 'px-3 py-2 text-[12.5px] sm:text-[13px]'
          }`}
          style={{
            background: 'color-mix(in srgb, var(--s4) 16%, var(--card))',
            borderColor: 'color-mix(in srgb, var(--s4) 45%, var(--card))',
          }}
        >
          <AlertTriangle
            className={`${desktopFit ? 'w-5 h-5' : 'w-6 h-6'} shrink-0`}
            style={{ color: 'var(--s4)' }}
            aria-hidden="true"
          />
          <span>
            Count of OBDs failed but pick and pack fully completed:{' '}
            <b className={`font-display font-bold ${desktopFit ? 'text-[14px]' : 'text-[15px] sm:text-[16px]'} num`}>
              {fmt(metrics.fo)}
            </b>
          </span>
        </div>
      </div>
    </section>
  );
};
