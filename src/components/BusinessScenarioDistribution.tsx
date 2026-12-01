import React, { useMemo } from 'react';
import type { AggregatedMetrics, TooltipData } from '../types/dispatch';
import { fmt, pct } from '../utils/dispatchEngine';

interface BusinessScenarioDistributionProps {
  metrics: AggregatedMetrics;
  selectedScenario: string;
  onSelectScenario: (scenario: string) => void;
  onShowTip: (tip: TooltipData) => void;
  onHideTip: () => void;
  desktopFit?: boolean;
}

const SLICE_COLORS = [
  'var(--dispatched)',
  'var(--planned)',
  'var(--s6)',
  'var(--s4)',
  'var(--s2)',
  'var(--held)',
];

function arcPath(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number,
): string {
  const x1 = cx + r * Math.cos(startAngle);
  const y1 = cy + r * Math.sin(startAngle);
  const x2 = cx + r * Math.cos(endAngle);
  const y2 = cy + r * Math.sin(endAngle);
  const large = endAngle - startAngle > Math.PI ? 1 : 0;
  return `M${x1},${y1}A${r},${r} 0 ${large} 1 ${x2},${y2}`;
}

export const BusinessScenarioDistribution: React.FC<BusinessScenarioDistributionProps> = ({
  metrics,
  selectedScenario,
  onSelectScenario,
  onShowTip,
  onHideTip,
  desktopFit = false,
}) => {
  const slices = useMemo(() => {
    const dispatchedRows = metrics.scen
      .filter((s) => s.d > 0)
      .sort((a, b) => b.d - a.d);
    const total = dispatchedRows.reduce((sum, s) => sum + s.d, 0);
    if (!total) return [];

    let cursor = -Math.PI / 2;
    return dispatchedRows.map((s, idx) => {
      const share = s.d / total;
      const sweep = share * Math.PI * 2;
      const start = cursor;
      const end = cursor + Math.max(sweep - (dispatchedRows.length > 1 ? 0.025 : 0), 0.02);
      cursor += sweep;
      return {
        name: s.n,
        dispatched: s.d,
        share,
        start,
        end: dispatchedRows.length === 1 ? start + Math.PI * 1.999 : end,
        color: SLICE_COLORS[idx % SLICE_COLORS.length],
      };
    });
  }, [metrics.scen]);

  const size = desktopFit ? 144 : 186;
  const cx = size / 2;
  const cy = size / 2;
  const r = desktopFit ? 53 : 68;
  const strokeWidth = desktopFit ? 20 : 26;

  return (
    <section
      className="bg-[var(--card)] border border-[var(--line)] rounded-[12px] flex flex-col overflow-hidden min-w-0 min-h-0 h-full"
      style={{ boxShadow: 'var(--shadow)' }}
    >
      <div
        className={`${
          desktopFit ? 'min-h-[30px] px-3 py-1 text-[13px]' : 'min-h-[34px] px-3.5 py-1.5 text-[14px]'
        } flex items-center justify-between gap-2 text-white font-display font-bold tracking-[-0.005em]`}
        style={{ background: 'linear-gradient(90deg, var(--hd1), var(--hd2))' }}
      >
        <span>Business Scenario Distribution</span>
      </div>

      <div
        className={`${
          desktopFit ? 'p-2 flex-row gap-2' : 'p-3 flex-col sm:flex-row gap-3.5'
        } flex-1 min-h-0 flex items-center justify-center`}
      >
        {!slices.length ? (
          <div className="py-6 text-center text-[var(--muted)] text-[12.5px]">
            No dispatched orders for the current filters.
          </div>
        ) : (
          <>
            <div className="shrink-0">
              <svg
                width={size}
                height={size}
                viewBox={`0 0 ${size} ${size}`}
                role="img"
                aria-label={`Dispatched orders distribution totaling ${fmt(metrics.D)}`}
                className="block"
              >
                <circle
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill="none"
                  stroke="var(--track)"
                  strokeWidth={strokeWidth}
                />
                {slices.map((sl) => {
                  const isSelected = selectedScenario === sl.name;
                  return (
                    <path
                      key={sl.name}
                      d={arcPath(cx, cy, r, sl.start, sl.end)}
                      fill="none"
                      stroke={sl.color}
                      strokeWidth={isSelected ? strokeWidth + 4 : strokeWidth}
                      className="cursor-pointer transition-all hover:opacity-85"
                      onClick={() => onSelectScenario(isSelected ? '' : sl.name)}
                      onMouseMove={(e) =>
                        onShowTip({
                          x: e.clientX,
                          y: e.clientY,
                          title: sl.name,
                          rows: [
                            { color: sl.color, label: 'Dispatched', value: fmt(sl.dispatched) },
                            { label: 'Share', value: pct(sl.share) },
                          ],
                        })
                      }
                      onMouseLeave={onHideTip}
                    />
                  );
                })}
                <text
                  x={cx}
                  y={cy - 2}
                  textAnchor="middle"
                  fontSize={desktopFit ? 18 : 22}
                  fontWeight={700}
                  fill="var(--ink)"
                  className="font-display num"
                >
                  {fmt(metrics.D)}
                </text>
                <text
                  x={cx}
                  y={cy + (desktopFit ? 12 : 15)}
                  textAnchor="middle"
                  fontSize={desktopFit ? 9.5 : 11}
                  fill="var(--ink2)"
                >
                  Dispatched
                </text>
                <text
                  x={cx}
                  y={cy + (desktopFit ? 23 : 28)}
                  textAnchor="middle"
                  fontSize={desktopFit ? 9.5 : 11}
                  fill="var(--ink2)"
                >
                  Orders
                </text>
              </svg>
            </div>

            <div className={`flex flex-col ${desktopFit ? 'gap-1' : 'gap-2'} min-w-0 w-full sm:w-auto flex-1`}>
              {slices.map((sl) => {
                const isSelected = selectedScenario === sl.name;
                return (
                  <button
                    key={sl.name}
                    type="button"
                    onClick={() => onSelectScenario(isSelected ? '' : sl.name)}
                    className={`flex items-start gap-1.5 text-left rounded-[8px] ${
                      desktopFit ? 'px-1.5 py-0.5' : 'px-2 py-1'
                    } cursor-pointer transition-colors ${
                      isSelected ? 'bg-[var(--chip)] ring-1 ring-[var(--planned)]' : 'hover:bg-[var(--hover)]'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full mt-1 shrink-0"
                      style={{ background: sl.color }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 leading-tight">
                      <div className={`${desktopFit ? 'text-[11px]' : 'text-[12px]'} font-semibold text-[var(--ink2)] truncate`}>
                        {sl.name}
                      </div>
                      <div className={`${desktopFit ? 'text-[11.5px]' : 'text-[12.5px]'} font-bold text-[var(--ink)] num`}>
                        {fmt(sl.dispatched)}{' '}
                        <span className="font-medium text-[var(--muted)]">
                          ({pct(sl.share)})
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </section>
  );
};
