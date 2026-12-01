import React, { useEffect, useRef, useState } from 'react';
import type { AggregatedMetrics, TooltipData } from '../types/dispatch';
import { fmt, niceMax, pct } from '../utils/dispatchEngine';
import { SvgRing } from './SvgRing';

interface CapacitySummaryPanelProps {
  metrics: AggregatedMetrics;
  onShowTip: (tip: TooltipData) => void;
  onHideTip: () => void;
  desktopFit?: boolean;
}

function barPath(x: number, y: number, w: number, h: number, r: number): string {
  const rad = Math.min(r, w, h / 2);
  if (w <= 0) return '';
  return `M${x},${y}H${x + w - rad}A${rad},${rad} 0 0 1 ${x + w},${y + rad}V${y + h - rad}A${rad},${rad} 0 0 1 ${x + w - rad},${y + h}H${x}Z`;
}

export const CapacitySummaryPanel: React.FC<CapacitySummaryPanelProps> = ({
  metrics,
  onShowTip,
  onHideTip,
  desktopFit = false,
}) => {
  const barWrapRef = useRef<HTMLDivElement | null>(null);
  const [barWidth, setBarWidth] = useState(250);

  useEffect(() => {
    const el = barWrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w && w > 0) setBarWidth(Math.round(w));
    });
    ro.observe(el);
    setBarWidth(el.clientWidth || 250);
    return () => ro.disconnect();
  }, []);

  const cats = [
    { label: 'Planned demand', value: metrics.P, color: 'var(--planned)' },
    { label: 'Store capacity', value: metrics.cap, color: 'var(--held)' },
    { label: 'Dispatched', value: metrics.D, color: 'var(--dispatched)' },
  ];

  const lw = barWidth < 240 ? 92 : 104;
  const rp = 56;
  const bh = 13;
  const gap = 7;
  const svgH = cats.length * (bh + gap);
  const pw = Math.max(36, barWidth - lw - rp);
  const { max } = niceMax(Math.max(metrics.P, metrics.cap, metrics.D, 1));

  return (
    <section
      className="bg-[var(--card)] border border-[var(--line)] rounded-[12px] flex flex-col overflow-hidden min-w-0 min-h-0 h-full"
      style={{ boxShadow: 'var(--shadow)' }}
    >
      <div
        className={`${
          desktopFit ? 'min-h-[30px] px-3 py-1 text-[13px]' : 'min-h-[34px] px-3.5 py-1.5 text-[14px]'
        } flex items-center text-white font-display font-bold tracking-[-0.005em]`}
        style={{ background: 'linear-gradient(90deg, var(--hdg1), var(--hdg2))' }}
      >
        Store Capacity vs Demand Summary
      </div>

      <div
        className={`${
          desktopFit
            ? 'p-2 grid-cols-[142px_minmax(0,1fr)] gap-2.5'
            : 'p-3 grid-cols-1 sm:grid-cols-[152px_minmax(0,1fr)] gap-3'
        } flex-1 grid items-center min-h-0`}
      >
        <div className="flex items-center justify-center">
          <SvgRing
            value={metrics.util}
            label="Capacity Utilization"
            tipLabel="Dispatched / capacity"
            size={desktopFit ? 138 : 152}
            onShowTip={onShowTip}
            onHideTip={onHideTip}
          />
        </div>

        <div className="min-w-0 flex flex-col gap-1.5">
          <div className={`grid gap-0 ${desktopFit ? 'text-[12px]' : 'text-[12.5px] sm:text-[13px]'}`}>
            <div className={`flex justify-between gap-2 ${desktopFit ? 'py-0.5' : 'py-1'} border-b border-dashed border-[var(--line)]`}>
              <span className="text-[var(--ink2)] font-semibold">Capacity Source:</span>
              <b className="text-[var(--ink)] num">CAP (Col AH)</b>
            </div>
            <div className={`flex justify-between gap-2 ${desktopFit ? 'py-0.5' : 'py-1'} border-b border-dashed border-[var(--line)]`}>
              <span className="text-[var(--ink2)] font-semibold">Total Store Capacity:</span>
              <b className="text-[var(--dispatched)] num">{fmt(metrics.cap)}</b>
            </div>
            <div className={`flex justify-between gap-2 ${desktopFit ? 'py-0.5' : 'py-1'} border-b border-dashed border-[var(--line)]`}>
              <span className="text-[var(--ink2)] font-semibold">Planned Demand:</span>
              <b className="text-[var(--ink)] num">{fmt(metrics.P)}</b>
            </div>
            <div className={`flex justify-between gap-2 ${desktopFit ? 'py-0.5' : 'py-1'} border-b border-dashed border-[var(--line)]`}>
              <span className="text-[var(--ink2)] font-semibold">Dispatched Orders:</span>
              <b className="text-[var(--ink)] num">{fmt(metrics.D)}</b>
            </div>
            <div className={`flex justify-between gap-2 ${desktopFit ? 'py-0.5' : 'py-1'}`}>
              <span className="text-[var(--ink2)] font-semibold">Capacity Utilization:</span>
              <b className="text-[var(--dispatched)] num">{pct(metrics.util)}</b>
            </div>
          </div>

          <div ref={barWrapRef} className="w-full min-w-0">
            <svg
              width={barWidth}
              height={svgH}
              viewBox={`0 0 ${barWidth} ${svgH}`}
              role="img"
              aria-label="Demand, capacity and dispatched units"
              className="block w-full"
            >
              {cats.map((cat, i) => {
                const y = i * (bh + gap);
                const bw = (pw * cat.value) / max;
                const drawW = Math.max(bw, 3);
                return (
                  <g key={cat.label}>
                    <text
                      x={lw - 7}
                      y={y + bh - 2}
                      textAnchor="end"
                      fontSize={11}
                      fill="var(--ink2)"
                    >
                      {cat.label}
                    </text>
                    <rect
                      x={lw}
                      y={y}
                      width={pw}
                      height={bh}
                      rx={5}
                      fill="var(--track)"
                    />
                    <path d={barPath(lw, y, drawW, bh, 5)} fill={cat.color} />
                    <text
                      x={lw + drawW + 5}
                      y={y + bh - 2}
                      fontSize={11.5}
                      fontWeight={700}
                      fill="var(--ink)"
                      className="num"
                    >
                      {fmt(cat.value)}
                    </text>
                    <rect
                      x={0}
                      y={y - 3}
                      width={barWidth}
                      height={bh + 6}
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseMove={(e) =>
                        onShowTip({
                          x: e.clientX,
                          y: e.clientY,
                          title: cat.label,
                          rows: [{ color: cat.color, label: 'Units', value: fmt(cat.value) }],
                        })
                      }
                      onMouseLeave={onHideTip}
                    />
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      </div>
    </section>
  );
};
