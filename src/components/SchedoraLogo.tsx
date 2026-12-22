"use client";

import React from "react";

interface SchedoraLogoProps {
  size?: number;
  showWordmark?: boolean;
  subtitle?: string;
}

/**
 * Custom premium SVG timetable emblem for SCHEDORA.
 * Depicts a refined calendar/timetable grid with a verified green/teal rescue cell.
 */
export function SchedoraLogo({
  size = 40,
  showWordmark = true,
  subtitle = "Smart Timetable Recovery",
}: SchedoraLogoProps) {
  return (
    <div className="inline-flex items-center gap-3 select-none">
      <div
        className="relative shrink-0 rounded-xl shadow-md shadow-indigo-950/20 ring-1 ring-white/20"
        style={{ width: size, height: size }}
      >
        <svg
          width={size}
          height={size}
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-label="SCHEDORA timetable logo"
        >
          <defs>
            <linearGradient id="schedoraBg" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#0F172A" />
              <stop offset="55%" stopColor="#312E81" />
              <stop offset="100%" stopColor="#4F46E5" />
            </linearGradient>
            <linearGradient id="schedoraAccent" x1="22" y1="24" x2="39" y2="39" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#34D399" />
              <stop offset="100%" stopColor="#06B6D4" />
            </linearGradient>
            <linearGradient id="schedoraGloss" x1="0" y1="0" x2="0" y2="24" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Outer rounded square */}
          <rect width="48" height="48" rx="12" fill="url(#schedoraBg)" />
          <rect width="48" height="24" rx="12" fill="url(#schedoraGloss)" />
          <rect
            x="0.75"
            y="0.75"
            width="46.5"
            height="46.5"
            rx="11.25"
            stroke="white"
            strokeOpacity="0.16"
            strokeWidth="1.5"
          />

          {/* Timetable frame */}
          <rect
            x="10"
            y="12"
            width="28"
            height="25"
            rx="4.5"
            fill="white"
            fillOpacity="0.08"
            stroke="white"
            strokeOpacity="0.88"
            strokeWidth="2"
          />

          {/* Top binding pins */}
          <path
            d="M17.5 9V14M30.5 9V14"
            stroke="white"
            strokeWidth="2.4"
            strokeLinecap="round"
          />

          {/* Header divider line */}
          <path d="M10 19H38" stroke="white" strokeOpacity="0.7" strokeWidth="1.8" />

          {/* Timetable grid cells (row 1) */}
          <rect x="14" y="22.5" width="5.5" height="4.5" rx="1.2" fill="white" fillOpacity="0.92" />
          <rect x="21.25" y="22.5" width="5.5" height="4.5" rx="1.2" fill="white" fillOpacity="0.45" />
          <rect x="28.5" y="22.5" width="5.5" height="4.5" rx="1.2" fill="white" fillOpacity="0.92" />

          {/* Timetable grid cells (row 2) */}
          <rect x="14" y="29" width="5.5" height="4.5" rx="1.2" fill="white" fillOpacity="0.45" />
          <rect x="21.25" y="29" width="5.5" height="4.5" rx="1.2" fill="white" fillOpacity="0.92" />

          {/* Highlighted rescued/verified slot badge */}
          <rect x="28" y="28.5" width="6.5" height="5.5" rx="1.5" fill="url(#schedoraAccent)" />
          <path
            d="M29.7 31.3L30.8 32.4L33 30.1"
            stroke="#06281E"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {showWordmark && (
        <div className="flex flex-col">
          <div className="flex items-center gap-2 leading-none">
            <span className="text-lg font-extrabold tracking-[0.06em] bg-gradient-to-r from-slate-900 via-indigo-900 to-indigo-600 bg-clip-text text-transparent">
              SCHEDORA
            </span>
            <span className="hidden sm:inline-flex items-center rounded-full bg-indigo-50 border border-indigo-200/80 px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-indigo-700 uppercase">
              AI
            </span>
          </div>
          {subtitle && (
            <span className="text-[11px] font-medium text-slate-500 mt-0.5 leading-none">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
