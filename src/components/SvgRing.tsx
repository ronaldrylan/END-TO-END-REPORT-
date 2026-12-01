import React from 'react';
import type { TooltipData } from '../types/dispatch';
import { pct, pctSmart } from '../utils/dispatchEngine';

interface SvgRingProps {
  value: number;
  label: string;
  tipLabel: string;
  color?: string;
  size?: number;
  onShowTip: (tip: TooltipData) => void;
  onHideTip: () => void;
}

export const SvgRing: React.FC<SvgRingProps> = ({
  value,
  label,
  tipLabel,
  color = 'var(--ring)',
  size = 180,
  onShowTip,
  onHideTip,
}) => {
  const clamped = Math.min(Math.max(value, 0), 0.9999);
  const th = Math.max(14, size * 0.11);
  const r = size / 2 - 8;
  const radius = r - th / 2;
  const cx = size / 2;
  const cy = size / 2;

  const a0 = -Math.PI / 2;
  const a1 = a0 + clamped * Math.PI * 2;
  const x1 = cx + radius * Math.cos(a0);
  const y1 = cy + radius * Math.sin(a0);
  const x2 = cx + radius * Math.cos(a1);
  const y2 = cy + radius * Math.sin(a1);

  const words = label.split(' ');
  const half = Math.ceil(words.length / 2);
  const lines = [words.slice(0, half).join(' '), words.slice(half).join(' ')].filter(Boolean);
  const subFontSize = Math.max(10.5, size * 0.062);

  const handleMove = (e: React.MouseEvent<SVGPathElement>) => {
    onShowTip({
      x: e.clientX,
      y: e.clientY,
      title: label,
      rows: [{ color, label: tipLabel, value: pct(value) }],
    });
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="mx-auto block max-w-full"
      role="img"
      aria-label={`${label} ${pct(value)}`}
    >
      <circle
        cx={cx}
        cy={cy}
        r={radius}
        fill="none"
        stroke="var(--track)"
        strokeWidth={th}
      />
      {clamped > 0 && (
        <path
          d={`M${x1},${y1}A${radius},${radius} 0 ${clamped > 0.5 ? 1 : 0} 1 ${x2},${y2}`}
          fill="none"
          stroke={color}
          strokeWidth={th}
          strokeLinecap="round"
          className="cursor-pointer transition-opacity hover:opacity-90"
          onMouseMove={handleMove}
          onMouseLeave={onHideTip}
        />
      )}
      <text
        x={cx}
        y={cy + 2}
        textAnchor="middle"
        fontSize={size * 0.17}
        fontWeight={700}
        fill="var(--ink)"
        className="font-display num"
      >
        {pctSmart(value)}
      </text>
      {lines.map((line, i) => (
        <text
          key={line}
          x={cx}
          y={cy + size * 0.06 + 12 + i * (subFontSize + 2)}
          textAnchor="middle"
          fontSize={subFontSize}
          fill="var(--ink2)"
        >
          {line}
        </text>
      ))}
    </svg>
  );
};
