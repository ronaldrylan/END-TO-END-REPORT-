import React from 'react';
import { Building2, FileText, GitBranch, Package, ShoppingCart, Target } from 'lucide-react';
import type { AggregatedMetrics } from '../types/dispatch';
import { fmt, pct } from '../utils/dispatchEngine';

interface CountsStripProps {
  metrics: AggregatedMetrics;
  className?: string;
  desktopFit?: boolean;
}

export const CountsStrip: React.FC<CountsStripProps> = ({
  metrics,
  className = '',
  desktopFit = false,
}) => {
  const items = [
    {
      key: 'obd',
      label: 'Plan Total OBDs',
      initial: fmt(metrics.obp),
      final: fmt(metrics.obd),
      accent: 'var(--s1)',
      Icon: FileText,
    },
    {
      key: 'ship',
      label: 'Top Ship-To',
      initial: fmt(metrics.stp),
      final: fmt(metrics.std),
      accent: 'var(--s2)',
      Icon: ShoppingCart,
    },
    {
      key: 'cartons',
      label: 'Cartons',
      initial: fmt(metrics.pc),
      final: fmt(metrics.dc),
      accent: 'var(--s6)',
      Icon: Package,
    },
    {
      key: 'bu',
      label: 'Business Units',
      initial: fmt(metrics.bup),
      final: fmt(metrics.bud),
      accent: 'var(--s3)',
      Icon: Building2,
    },
    {
      key: 'scen',
      label: 'Business Scenarios',
      initial: fmt(metrics.scp),
      final: fmt(metrics.scd),
      accent: 'var(--s6)',
      Icon: GitBranch,
    },
    {
      key: 'success',
      label: 'Success %',
      initial: pct(metrics.P ? 1 : 0),
      final: pct(metrics.rate),
      accent: 'var(--dispatched)',
      Icon: Target,
    },
  ];

  return (
    <section
      aria-label="Plan versus final counts"
      className={
        desktopFit
          ? `grid grid-cols-6 gap-2 ${className}`
          : `grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5 ${className}`
      }
    >
      {items.map((item) => {
        const Icon = item.Icon;
        return (
          <div
            key={item.key}
            className={`rounded-[10px] ${
              desktopFit ? 'px-2.5 py-1.5 gap-2' : 'px-3 py-2.5 gap-2.5'
            } flex items-center border border-[var(--line)] min-w-0`}
            style={{
              background: `color-mix(in srgb, ${item.accent} 10%, var(--card))`,
              boxShadow: 'var(--shadow)',
            }}
          >
            <Icon
              className={`${desktopFit ? 'w-6 h-6' : 'w-7 h-7'} shrink-0 stroke-[1.7]`}
              style={{ color: item.accent }}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <div
                className={`${
                  desktopFit ? 'text-[9.5px]' : 'text-[10.5px]'
                } font-bold tracking-[0.05em] uppercase text-[var(--ink2)] truncate`}
              >
                {item.label}
              </div>
              <div className="flex items-baseline gap-2.5 mt-0.5">
                <div>
                  <small className="block text-[9px] text-[var(--muted)] font-bold tracking-[0.05em]">
                    INITIAL
                  </small>
                  <b
                    className={`font-display font-bold ${
                      desktopFit ? 'text-[16px]' : 'text-[17px] sm:text-[18px]'
                    } leading-[1.08] tracking-[-0.01em] text-[var(--ink)] num`}
                  >
                    {item.initial}
                  </b>
                </div>
                <div>
                  <small className="block text-[9px] text-[var(--muted)] font-bold tracking-[0.05em]">
                    FINAL
                  </small>
                  <b
                    className={`font-display font-bold ${
                      desktopFit ? 'text-[16px]' : 'text-[17px] sm:text-[18px]'
                    } leading-[1.08] tracking-[-0.01em] text-[var(--ink)] num`}
                  >
                    {item.final}
                  </b>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
};
