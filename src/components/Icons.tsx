import React from 'react';

export function LogoIcon({ className = 'w-10 h-10 sm:w-11 sm:h-11 shrink-0' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
      <rect x="6" y="28" width="8" height="14" rx="2" fill="#ffb020" />
      <rect x="18" y="20" width="8" height="22" rx="2" fill="#ff7a2f" />
      <rect x="30" y="12" width="8" height="30" rx="2" fill="#4ee3a0" />
      <path
        d="m6 20 11-9 8 6 15-12M33 5h7v7"
        stroke="#4ee3a0"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}
