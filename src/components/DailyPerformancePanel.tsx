import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { CheckCircle2, XCircle } from 'lucide-react';
import type {
  AggregatedMetrics,
  PlanBasis,
  RawOrderRow,
  TooltipData,
  TrendBucket,
  TrendGrain,
} from '../types/dispatch';
import { buildTrendBuckets, fmt, pct, shortNum } from '../utils/dispatchEngine';
import { SvgRing } from './SvgRing';

interface DailyPerformancePanelProps {
  metrics: AggregatedMetrics;
  rows: RawOrderRow[];
  basis: PlanBasis;
  grain: TrendGrain;
  onChangeGrain: (grain: TrendGrain) => void;
  onShowTip: (tip: TooltipData) => void;
  onHideTip: () => void;
  desktopFit?: boolean;
}

export const DailyPerformancePanel: React.FC<DailyPerformancePanelProps> = ({
  metrics,
  rows,
  basis,
  grain,
  onChangeGrain,
  onShowTip,
  onHideTip,
  desktopFit = false,
}) => {
  const chartWrapRef = useRef<HTMLDivElement | null>(null);
  const [chartWidth, setChartWidth] = useState(320);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const gradId = useId();

  useEffect(() => {
    const el = chartWrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width;
      if (w && w > 0) setChartWidth(Math.round(w));
    });
    ro.observe(el);
    setChartWidth(el.clientWidth || 320);
    return () => ro.disconnect();
  }, []);

  const buckets = useMemo(() => buildTrendBuckets(rows, basis, grain), [rows, basis, grain]);

  const H = desktopFit ? 86 : 136;
  const margin = { top: 8, right: 10, bottom: 20, left: 36 };
  const innerW = Math.max(40, chartWidth - margin.left - margin.right);
  const innerH = H - margin.top - margin.bottom;

  const d3Chart = useMemo(() => {
    if (!buckets.length) return null;

    const maxVal = Math.max(
      d3.max(buckets, (b) => Math.max(b.p, b.d, b.a)) || 1,
      1,
    );

    const xScale = d3
      .scalePoint<string>()
      .domain(buckets.map((b) => b.k))
      .range([0, innerW])
      .padding(buckets.length === 1 ? 0.5 : 0.25);

    const yScale = d3
      .scaleLinear()
      .domain([0, maxVal])
      .nice(4)
      .range([innerH, 0]);

    const yTicks = yScale.ticks(3);

    const lineDispatched = d3
      .line<TrendBucket>()
      .x((b) => xScale(b.k) ?? 0)
      .y((b) => yScale(b.d))
      .curve(d3.curveMonotoneX);

    const lineAffected = d3
      .line<TrendBucket>()
      .x((b) => xScale(b.k) ?? 0)
      .y((b) => yScale(b.a))
      .curve(d3.curveMonotoneX);

    const linePlanned = d3
      .line<TrendBucket>()
      .x((b) => xScale(b.k) ?? 0)
      .y((b) => yScale(b.p))
      .curve(d3.curveMonotoneX);

    const areaDispatched = d3
      .area<TrendBucket>()
      .x((b) => xScale(b.k) ?? 0)
      .y0(innerH)
      .y1((b) => yScale(b.d))
      .curve(d3.curveMonotoneX);

    const areaAffected = d3
      .area<TrendBucket>()
      .x((b) => xScale(b.k) ?? 0)
      .y0(innerH)
      .y1((b) => yScale(b.a))
      .curve(d3.curveMonotoneX);

    return {
      xScale,
      yScale,
      yTicks,
      dispatchedPath: lineDispatched(buckets) || '',
      affectedPath: lineAffected(buckets) || '',
      plannedPath: linePlanned(buckets) || '',
      dispatchedAreaPath: areaDispatched(buckets) || '',
      affectedAreaPath: areaAffected(buckets) || '',
    };
  }, [buckets, innerW, innerH]);

  const every = Math.ceil((buckets.length || 1) / Math.max(2, Math.floor(innerW / 62)));
  const bandStep = buckets.length ? innerW / buckets.length : innerW;
  const activeBucket = hoverIdx !== null ? buckets[hoverIdx] : null;
  const activeX =
    activeBucket && d3Chart ? (d3Chart.xScale(activeBucket.k) ?? 0) : null;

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
        <span className="whitespace-nowrap truncate">Daily Dispatch Performance</span>
        <div
          role="group"
          aria-label="Group trend by"
          className="inline-flex border border-white/45 rounded-[7px] overflow-hidden shrink-0"
        >
          {(
            [
              ['day', 'Day'],
              ['week', 'Week'],
              ['month', 'Month'],
            ] as Array<[TrendGrain, string]>
          ).map(([val, label]) => {
            const active = grain === val;
            return (
              <button
                key={val}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeGrain(val)}
                className={`border-0 font-semibold font-sans cursor-pointer whitespace-nowrap transition-colors ${
                  desktopFit ? 'px-2 py-0.5 text-[10.5px]' : 'px-2.5 py-1 text-[11.5px]'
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

      <div className={`${desktopFit ? 'p-2 gap-1' : 'p-3 gap-2'} flex-1 min-h-0 flex flex-col`}>
        <div className="flex items-center justify-center">
          <SvgRing
            value={metrics.rate}
            label="Dispatch Rate"
            tipLabel="Dispatched / planned"
            size={desktopFit ? 84 : 128}
            onShowTip={onShowTip}
            onHideTip={onHideTip}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-1">
          <span className={`${desktopFit ? 'text-[10.5px]' : 'text-[11.5px]'} text-[var(--muted)]`}>
            Order trends over time
          </span>
          <div className={`flex items-center gap-2 ${desktopFit ? 'text-[10px]' : 'text-[11px]'} text-[var(--ink2)] whitespace-nowrap`}>
            <span className="inline-flex items-center gap-1">
              <i
                className="inline-block w-2.5 h-[2px] rounded-full"
                style={{ background: 'var(--planned)' }}
                aria-hidden="true"
              />
              Planned
            </span>
            <span className="inline-flex items-center gap-1">
              <i
                className="inline-block w-2.5 h-[2.5px] rounded-full"
                style={{ background: 'var(--dispatched)' }}
                aria-hidden="true"
              />
              Dispatched
            </span>
            <span className="inline-flex items-center gap-1">
              <i
                className="inline-block w-2.5 h-[2.5px] rounded-full"
                style={{ background: 'var(--affected)' }}
                aria-hidden="true"
              />
              Affected
            </span>
          </div>
        </div>

        <div ref={chartWrapRef} className={`w-full min-w-0 ${desktopFit ? 'min-h-[86px]' : 'min-h-[136px]'}`}>
          {!buckets.length || !d3Chart ? (
            <div className="py-6 text-center text-[var(--muted)] text-[12.5px]">
              No dispatched or affected units for the current filters.
            </div>
          ) : (
            <svg
              width={chartWidth}
              height={H}
              viewBox={`0 0 ${chartWidth} ${H}`}
              role="img"
              aria-label="D3 line chart of planned, dispatched, and affected order trends over time"
              className="block w-full select-none"
            >
              <defs>
                <linearGradient id={`${gradId}-disp`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--dispatched)" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="var(--dispatched)" stopOpacity="0.02" />
                </linearGradient>
                <linearGradient id={`${gradId}-aff`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--affected)" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="var(--affected)" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              <g transform={`translate(${margin.left}, ${margin.top})`}>
                {/* Horizontal gridlines & Y ticks */}
                {d3Chart.yTicks.map((tick) => {
                  const y = d3Chart.yScale(tick);
                  return (
                    <g key={tick}>
                      <line
                        x1={0}
                        x2={innerW}
                        y1={y}
                        y2={y}
                        stroke="var(--line)"
                        strokeDasharray={tick === 0 ? undefined : '2,3'}
                        strokeWidth={1}
                      />
                      <text
                        x={-6}
                        y={y + 3.5}
                        textAnchor="end"
                        fontSize={10}
                        fill="var(--muted)"
                        className="num"
                      >
                        {shortNum(tick)}
                      </text>
                    </g>
                  );
                })}

                {/* Translucent area fills */}
                {buckets.length > 1 && (
                  <>
                    <path d={d3Chart.dispatchedAreaPath} fill={`url(#${gradId}-disp)`} />
                    <path d={d3Chart.affectedAreaPath} fill={`url(#${gradId}-aff)`} />
                  </>
                )}

                {/* Trend lines */}
                {buckets.length > 1 && (
                  <>
                    <path
                      d={d3Chart.plannedPath}
                      fill="none"
                      stroke="var(--planned)"
                      strokeWidth={1.5}
                      strokeDasharray="4,3"
                      strokeLinecap="round"
                      opacity={0.85}
                    />
                    <path
                      d={d3Chart.dispatchedPath}
                      fill="none"
                      stroke="var(--dispatched)"
                      strokeWidth={2.25}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d={d3Chart.affectedPath}
                      fill="none"
                      stroke="var(--affected)"
                      strokeWidth={2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </>
                )}

                {/* Active hover crosshair */}
                {activeX !== null && (
                  <line
                    x1={activeX}
                    x2={activeX}
                    y1={0}
                    y2={innerH}
                    stroke="var(--muted)"
                    strokeWidth={1}
                    strokeDasharray="3,3"
                  />
                )}

                {/* Data points */}
                {buckets.map((bucket, i) => {
                  const cx = d3Chart.xScale(bucket.k) ?? 0;
                  const isHovered = hoverIdx === i;
                  const showDot = buckets.length <= 14 || isHovered;
                  return (
                    <g key={bucket.k}>
                      {showDot && (
                        <>
                          {isHovered && (
                            <circle
                              cx={cx}
                              cy={d3Chart.yScale(bucket.p)}
                              r={3.5}
                              fill="var(--planned)"
                              stroke="var(--card)"
                              strokeWidth={1.5}
                            />
                          )}
                          <circle
                            cx={cx}
                            cy={d3Chart.yScale(bucket.d)}
                            r={isHovered ? 4.5 : buckets.length === 1 ? 4.5 : 2.5}
                            fill="var(--dispatched)"
                            stroke="var(--card)"
                            strokeWidth={isHovered ? 1.75 : 1}
                          />
                          <circle
                            cx={cx}
                            cy={d3Chart.yScale(bucket.a)}
                            r={isHovered ? 4 : buckets.length === 1 ? 4 : 2.25}
                            fill="var(--affected)"
                            stroke="var(--card)"
                            strokeWidth={isHovered ? 1.5 : 1}
                          />
                        </>
                      )}

                      {i % every === 0 && (
                        <text
                          x={cx}
                          y={innerH + 15}
                          textAnchor="middle"
                          fontSize={10}
                          fill={isHovered ? 'var(--ink)' : 'var(--muted)'}
                          fontWeight={isHovered ? 700 : 400}
                        >
                          {bucket.label}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Invisible interactive pointer zones */}
                {buckets.map((bucket, i) => {
                  const cx = d3Chart.xScale(bucket.k) ?? 0;
                  const xStart =
                    i === 0
                      ? 0
                      : cx - (cx - (d3Chart.xScale(buckets[i - 1].k) ?? 0)) / 2;
                  const xEnd =
                    i === buckets.length - 1
                      ? innerW
                      : cx + ((d3Chart.xScale(buckets[i + 1].k) ?? innerW) - cx) / 2;
                  const zoneW = Math.max(bandStep * 0.5, xEnd - xStart);

                  return (
                    <rect
                      key={`hit-${bucket.k}`}
                      x={xStart}
                      y={0}
                      width={zoneW}
                      height={innerH}
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseMove={(e) => {
                        setHoverIdx(i);
                        const periodRate = bucket.p ? bucket.d / bucket.p : 0;
                        onShowTip({
                          x: e.clientX,
                          y: e.clientY,
                          title: bucket.full,
                          rows: [
                            {
                              color: 'var(--dispatched)',
                              label: 'Dispatched',
                              value: fmt(bucket.d),
                            },
                            {
                              color: 'var(--affected)',
                              label: 'Affected',
                              value: fmt(bucket.a),
                            },
                            {
                              color: 'var(--planned)',
                              label: 'Planned',
                              value: fmt(bucket.p),
                            },
                            {
                              label: 'Dispatch rate',
                              value: pct(periodRate),
                            },
                          ],
                        });
                      }}
                      onMouseLeave={() => {
                        setHoverIdx(null);
                        onHideTip();
                      }}
                    />
                  );
                })}
              </g>
            </svg>
          )}
        </div>

        <div className={`grid grid-cols-2 ${desktopFit ? 'gap-2' : 'gap-2.5'} mt-auto`}>
          <div
            className={`rounded-[9px] ${
              desktopFit ? 'px-2 py-1.5 gap-1.5' : 'px-2.5 py-2 gap-2.5'
            } flex items-center border border-[var(--line)] min-w-0`}
            style={{ background: 'color-mix(in srgb, var(--dispatched) 14%, var(--card))' }}
          >
            <CheckCircle2
              className={`${desktopFit ? 'w-5 h-5' : 'w-7 h-7'} shrink-0`}
              style={{ color: 'var(--dispatched)' }}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <small
                className={`block text-[var(--ink2)] font-semibold ${
                  desktopFit ? 'text-[10.5px]' : 'text-[11.5px] sm:text-[12px]'
                } truncate`}
              >
                Dispatched Orders
              </small>
              <b
                className={`font-display font-bold ${
                  desktopFit ? 'text-[17px]' : 'text-[19px] sm:text-[21px]'
                } leading-[1.08] text-[var(--ink)] num`}
              >
                {fmt(metrics.D)}
              </b>
            </div>
          </div>

          <div
            className={`rounded-[9px] ${
              desktopFit ? 'px-2 py-1.5 gap-1.5' : 'px-2.5 py-2 gap-2.5'
            } flex items-center border border-[var(--line)] min-w-0`}
            style={{ background: 'color-mix(in srgb, var(--affected) 14%, var(--card))' }}
          >
            <XCircle
              className={`${desktopFit ? 'w-5 h-5' : 'w-7 h-7'} shrink-0`}
              style={{ color: 'var(--affected)' }}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <small
                className={`block text-[var(--ink2)] font-semibold ${
                  desktopFit ? 'text-[10.5px]' : 'text-[11.5px] sm:text-[12px]'
                } truncate`}
              >
                Unfulfilled Orders
              </small>
              <b
                className={`font-display font-bold ${
                  desktopFit ? 'text-[17px]' : 'text-[19px] sm:text-[21px]'
                } leading-[1.08] text-[var(--ink)] num`}
              >
                {fmt(metrics.U)}
              </b>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
