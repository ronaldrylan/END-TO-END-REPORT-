import React, { useLayoutEffect, useRef, useState } from 'react';
import type { TooltipData } from '../types/dispatch';

interface TooltipPortalProps {
  tooltip: TooltipData | null;
}

export const TooltipPortal: React.FC<TooltipPortalProps> = ({ tooltip }) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: 8, top: 8 });

  useLayoutEffect(() => {
    if (!tooltip || !ref.current) return;
    const w = ref.current.offsetWidth || 180;
    const h = ref.current.offsetHeight || 60;
    let x = tooltip.x + 14;
    let y = tooltip.y + 14;
    if (x + w > window.innerWidth - 8) x = tooltip.x - w - 14;
    if (y + h > window.innerHeight - 8) y = tooltip.y - h - 14;
    setPos({ left: Math.max(8, x), top: Math.max(8, y) });
  }, [tooltip]);

  if (!tooltip) return null;

  return (
    <div
      ref={ref}
      role="status"
      className="fixed z-[60] pointer-events-none bg-[#0d2146] text-white rounded-[8px] px-2.5 py-2 text-[12px] leading-[1.5] max-w-[280px]"
      style={{
        left: `${pos.left}px`,
        top: `${pos.top}px`,
        boxShadow: '0 6px 20px rgba(0, 0, 0, 0.3)',
      }}
    >
      <b className="block mb-0.5">{tooltip.title}</b>
      {tooltip.rows.map((r) => (
        <div key={r.label} className="flex justify-between gap-3.5">
          <span className="inline-flex items-center">
            {r.color && (
              <i
                className="inline-block w-[9px] h-[9px] rounded-[3px] mr-1.5"
                style={{ background: r.color }}
                aria-hidden="true"
              />
            )}
            {r.label}
          </span>
          <span className="num font-bold">{r.value}</span>
        </div>
      ))}
    </div>
  );
};
