import React from 'react';
import { ShoppingBag, Warehouse } from 'lucide-react';
import type { AggregatedMetrics } from '../types/dispatch';
import { fmt, pct } from '../utils/dispatchEngine';

interface BusinessScenarioSummaryProps {
  metrics: AggregatedMetrics;
  selectedScenario: string;
  onSelectScenario: (scenario: string) => void;
  desktopFit?: boolean;
}

const CARD_STYLES = [
  {
    gradient: 'linear-gradient(135deg, #0b9d58 0%, #24d17c 100%)',
    Icon: ShoppingBag,
  },
  {
    gradient: 'linear-gradient(135deg, #1254d4 0%, #1ea1f2 100%)',
    Icon: ShoppingBag,
  },
  {
    gradient: 'linear-gradient(135deg, #5e38dc 0%, #9873ff 100%)',
    Icon: Warehouse,
  },
  {
    gradient: 'linear-gradient(135deg, #e04a1b 0%, #ff933c 100%)',
    Icon: Warehouse,
  },
];

export const BusinessScenarioSummary: React.FC<BusinessScenarioSummaryProps> = ({
  metrics,
  selectedScenario,
  onSelectScenario,
  desktopFit = false,
}) => {
  const topScenarios = metrics.scen.slice(0, 4);

  return (
    <section aria-label="Business Scenario Summary" className={`flex flex-col ${desktopFit ? 'gap-1' : 'gap-1.5'}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        <h2
          className={`m-0 font-display font-bold ${
            desktopFit ? 'text-[13.5px]' : 'text-[14.5px] sm:text-[15.5px]'
          } text-[var(--ink)] tracking-[-0.01em]`}
        >
          Business Scenario Summary
        </h2>
        <span className={`${desktopFit ? 'text-[11px]' : 'text-[12px]'} text-[var(--muted)] font-medium`}>
          Dispatched Orders by Business Scenario
        </span>
      </div>

      {topScenarios.length ? (
        <div
          className={
            desktopFit
              ? 'grid grid-cols-4 gap-2'
              : 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-3'
          }
        >
          {topScenarios.map((sc, idx) => {
            const style = CARD_STYLES[idx % CARD_STYLES.length];
            const Icon = style.Icon;
            const rate = sc.p ? sc.d / sc.p : 0;
            const isSelected = selectedScenario === sc.n;

            return (
              <button
                key={sc.n}
                type="button"
                onClick={() => onSelectScenario(isSelected ? '' : sc.n)}
                title={
                  isSelected
                    ? `Clear ${sc.n} filter`
                    : `Filter dashboard by ${sc.n}`
                }
                aria-pressed={isSelected}
                className={`text-left rounded-[12px] text-white ${
                  desktopFit ? 'px-3 py-1.5' : 'p-3.5'
                } relative overflow-hidden cursor-pointer transition-transform active:scale-[0.99] border ${
                  isSelected
                    ? 'border-white ring-2 ring-white/60'
                    : 'border-white/15 hover:brightness-105'
                }`}
                style={{
                  background: style.gradient,
                  boxShadow: 'var(--shadow)',
                }}
              >
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      'radial-gradient(120% 90% at 100% 0, rgba(255,255,255,0.22), transparent 55%)',
                  }}
                  aria-hidden="true"
                />

                <div className="relative flex items-center gap-2.5">
                  <Icon
                    className={`${desktopFit ? 'w-6 h-6' : 'w-8 h-8'} shrink-0 opacity-90 stroke-[1.6]`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <div
                      className={`font-display font-bold ${
                        desktopFit ? 'text-[12.5px]' : 'text-[13.5px]'
                      } leading-tight truncate`}
                    >
                      {sc.n}
                    </div>
                    <div className="text-[10.5px] opacity-90 font-medium leading-tight">
                      Planned Orders
                    </div>
                    <div
                      className={`font-display font-bold ${
                        desktopFit ? 'text-[18px]' : 'text-[22px] sm:text-[24px]'
                      } leading-[1.08] tracking-[-0.02em] num`}
                    >
                      {fmt(sc.p)}
                    </div>
                  </div>
                </div>

                <div
                  className={`relative ${
                    desktopFit ? 'mt-1.5 pt-1' : 'mt-2.5 pt-2'
                  } border-t border-white/25 grid grid-cols-3 gap-1.5 items-center text-center`}
                >
                  <div>
                    <div className="text-[10px] opacity-85">Dispatched</div>
                    <div className={`font-display font-bold ${desktopFit ? 'text-[13.5px]' : 'text-[15px]'} num`}>
                      {fmt(sc.d)}
                    </div>
                  </div>
                  <div className="border-x border-white/20 px-1">
                    <div className="text-[10px] opacity-85">Affected</div>
                    <div className={`font-display font-bold ${desktopFit ? 'text-[13.5px]' : 'text-[15px]'} num`}>
                      {fmt(sc.a)}
                    </div>
                  </div>
                  <div>
                    <div className={`font-display font-bold ${desktopFit ? 'text-[13.5px]' : 'text-[15px]'} num leading-tight`}>
                      {pct(rate)}
                    </div>
                    <div className="text-[9.5px] opacity-85">Dispatch Rate</div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="bg-[var(--card)] border border-[var(--line)] rounded-[12px] p-4 text-center text-[var(--muted)]">
          No business scenarios in the current filter scope.
        </div>
      )}
    </section>
  );
};
