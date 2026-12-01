import React from 'react';
import { AlertTriangle, CheckCircle2, FileText } from 'lucide-react';
import type { AggregatedMetrics, PlanBasis } from '../types/dispatch';
import { fmt, pct } from '../utils/dispatchEngine';

interface OrderFlowPanelProps {
  metrics: AggregatedMetrics;
  basis: PlanBasis;
  className?: string;
  desktopFit?: boolean;
}

export const OrderFlowPanel: React.FC<OrderFlowPanelProps> = ({
  metrics,
  basis,
  className = '',
  desktopFit = false,
}) => {
  const blocks = [
    {
      label: 'Planned Orders (100%)',
      value: fmt(metrics.P),
      gradient: 'linear-gradient(135deg, #1558d6, #1d9bf0)',
      Icon: FileText,
    },
    {
      label: `Not Dispatched (${pct(metrics.aff)})`,
      value: fmt(metrics.U),
      gradient: 'linear-gradient(135deg, #e5481e, #ff9a3c)',
      Icon: AlertTriangle,
    },
    {
      label: `Final Dispatched Orders (${pct(metrics.rate)})`,
      value: fmt(metrics.D),
      gradient: 'linear-gradient(135deg, #0a9a55, #2ccf7a)',
      Icon: CheckCircle2,
    },
  ];

  return (
    <section
      className={`bg-[var(--card)] border border-[var(--line)] rounded-[12px] flex flex-col overflow-hidden min-w-0 min-h-0 h-full ${className}`}
      style={{ boxShadow: 'var(--shadow)' }}
    >
      <div
        className={`${
          desktopFit ? 'min-h-[30px] px-3 py-1 text-[13px]' : 'min-h-[34px] px-3.5 py-1.5 text-[14px]'
        } flex items-center text-white font-display font-bold tracking-[-0.005em]`}
        style={{ background: 'linear-gradient(90deg, var(--hd1), var(--hd2))' }}
      >
        Order Flow – From Plan to Dispatch
      </div>

      <div className={`${desktopFit ? 'p-2 gap-1' : 'p-3 gap-2'} flex-1 flex flex-col`}>
        {blocks.map((block, idx) => {
          const Icon = block.Icon;
          return (
            <React.Fragment key={block.label}>
              <div
                className={`${
                  desktopFit ? 'min-h-[46px] px-3 py-1' : 'min-h-[74px] sm:min-h-[80px] px-4 py-2.5'
                } rounded-[10px] text-white flex items-center gap-2.5`}
                style={{
                  background: block.gradient,
                  boxShadow: '0 2px 8px rgba(13, 33, 70, 0.15)',
                }}
              >
                <Icon
                  className={`${desktopFit ? 'w-6 h-6' : 'w-8 h-8'} shrink-0 stroke-[1.6]`}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className={`${desktopFit ? 'text-[11.5px]' : 'text-[12.5px] sm:text-[13px]'} font-semibold leading-snug`}>
                    {block.label}
                  </div>
                  <div
                    className={`font-display font-bold ${
                      desktopFit ? 'text-[19px]' : 'text-[24px] sm:text-[28px]'
                    } leading-[1.08] tracking-[-0.01em] num`}
                  >
                    {block.value}
                  </div>
                </div>
              </div>
              {idx < blocks.length - 1 && (
                <div
                  className={`text-center text-[var(--muted)] ${desktopFit ? 'text-[11px]' : 'text-[14px]'} leading-none select-none`}
                  aria-hidden="true"
                >
                  ▼
                </div>
              )}
            </React.Fragment>
          );
        })}

        <div
          className={`${desktopFit ? 'text-[10.5px] px-2 py-1' : 'text-[11.5px] px-3 py-2.5'} text-[var(--muted)] leading-[1.3] bg-[var(--chip)] rounded-[8px] mt-auto`}
        >
          {basis === 'initial' ? (
            <>
              <b className="text-[var(--ink2)]">Outside the plan:</b> {fmt(metrics.avq)} units
              available for next schedules and {fmt(metrics.ocq)} units over store capacity.
            </>
          ) : (
            <>
              <b className="text-[var(--ink2)]">Plan includes</b> {fmt(metrics.avq)} units available
              for next schedules, so planned is larger than dispatched plus affected. Over-cap units (
              {fmt(metrics.ocq)}) stay outside the plan.
            </>
          )}
        </div>
      </div>
    </section>
  );
};
