"use client";

import React from "react";

interface SchedoraLogoProps {
  size?: number;
  subtitle?: string;
}

/**
 * Crisp Swiss/architectural timetable emblem for SCHEDORA.
 * Adapts cleanly across both Matte Obsidian dark and Editorial light themes.
 */
export function SchedoraLogo({
  size = 34,
  subtitle = "Timetable Studio",
}: SchedoraLogoProps) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none group">
      <div
        className="relative shrink-0 rounded-[9px] ring-1 ring-[var(--border-strong)] overflow-hidden transition-transform duration-200 group-hover:scale-[1.04]"
        style={{ width: size, height: size }}
      >
        <svg
          width={size}
          height={size}
          viewBox="0 0 40 40"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-label="SCHEDORA logo"
        >
          <rect width="40" height="40" rx="9" fill="#111114" />
          {/* Crisp architectural timetable grid */}
          <rect
            x="7"
            y="10"
            width="26"
            height="22"
            rx="3.5"
            stroke="#FAFAFA"
            strokeOpacity="0.92"
            strokeWidth="1.75"
          />
          <path
            d="M14 7.5V12M26 7.5V12"
            stroke="#FAFAFA"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path d="M7 16H33" stroke="#FAFAFA" strokeOpacity="0.5" strokeWidth="1.5" />
          {/* Matrix cells */}
          <rect x="10.5" y="19.5" width="5" height="4" rx="1" fill="#FAFAFA" fillOpacity="0.9" />
          <rect x="17.5" y="19.5" width="5" height="4" rx="1" fill="#FAFAFA" fillOpacity="0.32" />
          <rect x="24.5" y="19.5" width="5" height="4" rx="1" fill="#FAFAFA" fillOpacity="0.9" />
          <rect x="10.5" y="25.2" width="5" height="4" rx="1" fill="#FAFAFA" fillOpacity="0.32" />
          <rect x="17.5" y="25.2" width="5" height="4" rx="1" fill="#F97316" />
          {/* Verified rescue slot */}
          <rect x="24.5" y="25.2" width="5" height="4" rx="1" fill="#10B981" />
        </svg>
      </div>

      <div className="flex flex-col leading-none">
        <div className="flex items-center gap-1.5">
          <span className="text-[15px] font-extrabold tracking-[0.06em] text-[var(--fg)]">
            SCHEDORA
          </span>
          <span className="hidden sm:inline-flex items-center rounded border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-1 py-[1px] font-mono text-[9px] font-semibold uppercase tracking-wider text-[var(--fg-secondary)]">
            v3
          </span>
        </div>
        {subtitle && (
          <span className="text-[10px] font-medium text-[var(--fg-muted)] mt-0.5 tracking-wide">
            {subtitle}
          </span>
        )}
      </div>
    </div>
  );
}
