import React from 'react';
import { AlertTriangle, ClipboardList, Database, PieChart, Truck } from 'lucide-react';
import type { AggregatedMetrics } from '../types/dispatch';
import { fmt, pct } from '../utils/dispatchEngine';

interface KpiStripProps {
  metrics: AggregatedMetrics;
  desktopFit?: boolean;
}

export const KpiStrip: React.FC<KpiStripProps> = ({ metrics, desktopFit = false }) => {
  const cards = [
    {
      key: 'planned',
      label: 'Total Planned Orders',
      value: fmt(metrics.P),
      sub: '100% of plan',
      bar: 1,
      gradient: 'linear-gradient(135deg, #1254d4, #1ea1f2)',
      Icon: ClipboardList,
    },
    {
      key: 'affected',
      label: 'Affected Orders',
      value: fmt(metrics.U),
      sub: `${pct(metrics.aff)} of planned`,
      bar: metrics.aff,
      gradient: 'linear-gradient(135deg, #e04a1b, #ff933c)',
      Icon: AlertTriangle,
    },
    {
      key: 'dispatched',
      label: 'Final Dispatched Orders',
      value: fmt(metrics.D),
      sub: `${pct(metrics.rate)} dispatch rate`,
      bar: metrics.rate,
      gradient: 'linear-gradient(135deg, #0b9d58, #24d17c)',
      Icon: Truck,
    },
    {
      key: 'cap',
      label: 'Total Store Capacity (CAP)',
      value: fmt(metrics.cap),
      sub: 'Sum of CAP (Col AH) per store',
      bar: 1,
      gradient: 'linear-gradient(135deg, #5e38dc, #9873ff)',
      Icon: Database,
    },
    {
      key: 'util',
      label: 'Store Capacity Utilization',
      value: pct(metrics.util),
      sub: `${fmt(metrics.D)} Dispatched / ${fmt(metrics.cap)} Total Cap`,
      bar: metrics.util,
      gradient: 'linear-gradient(135deg, #078f8c, #1cc7b3)',
      Icon: PieChart,
    },
  ];

  const gridClass = desktopFit
    ? 'grid grid-cols-5 gap-2'
    : 'grid grid-cols-2 md:grid-cols-6 xl:grid-cols-5 gap-2.5 sm:gap-3';

  return (
    <section aria-label="Headline numbers" className={gridClass}>
      {cards.map((card, index) => {
        const Icon = card.Icon;
        const fillPct = Math.min(100, Math.max(0, card.bar * 100));
        const responsiveSpan = desktopFit
          ? 'col-span-1'
          : index === 4
            ? 'col-span-2 md:col-span-3 xl:col-span-1'
            : index === 3
              ? 'col-span-1 md:col-span-3 xl:col-span-1'
              : 'col-span-1 md:col-span-2 xl:col-span-1';

        return (
          <div
            key={card.key}
            className={`${responsiveSpan} rounded-[12px] text-white ${
              desktopFit
                ? 'px-3 py-1.5 grid-cols-[38px_minmax(0,1fr)] gap-x-2 min-h-[84px]'
                : 'p-3 sm:p-3.5 grid-cols-[34px_minmax(0,1fr)] sm:grid-cols-[44px_minmax(0,1fr)] gap-x-2.5 sm:gap-x-3 min-h-[112px] sm:min-h-[120px]'
            } relative overflow-hidden grid grid-rows-[auto_1fr_auto] border border-white/15`}
            style={{
              background: card.gradient,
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
            <Icon
              className={`${
                desktopFit ? 'w-8 h-8' : 'w-7 h-7 sm:w-9 sm:h-9'
              } row-span-2 self-center opacity-95 stroke-[1.5]`}
              aria-hidden="true"
            />
            <div
              className={`${
                desktopFit ? 'text-[12px]' : 'text-[12px] sm:text-[13.5px]'
              } font-semibold opacity-95 self-end leading-tight`}
            >
              {card.label}
            </div>
            <div
              className={`font-display font-bold ${
                desktopFit ? 'text-[25px]' : 'text-[22px] sm:text-[29px]'
              } leading-[1.06] tracking-[-0.02em] self-start num mt-0.5`}
            >
              {card.value}
            </div>
            <div
              className={`col-span-2 flex flex-wrap sm:flex-nowrap items-center gap-1.5 sm:gap-2 ${
                desktopFit ? 'mt-0.5 text-[11px]' : 'mt-1 text-[11.5px]'
              }`}
            >
              <span className="leading-tight sm:whitespace-nowrap">{card.sub}</span>
              <div className="relative h-[7px] rounded-full bg-white/30 flex-1 min-w-[44px]">
                <div
                  className="h-full rounded-full bg-white/95 transition-all duration-300 relative"
                  style={{ width: `${fillPct}%` }}
                >
                  <span
                    className="absolute right-0 top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-white shadow"
                    aria-hidden="true"
                  />
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
};
