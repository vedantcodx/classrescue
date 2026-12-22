"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, ArrowRight, CheckCircle2, Info, ShieldAlert, XCircle } from "lucide-react";
import { isSameRoom } from "@/lib/nlpParser";
import type {
  FreeResource,
  TimetableEntry,
  UnavailabilityRecord,
} from "@/lib/types";

interface CausalFlowGraphProps {
  branchName: string;
  timetable: TimetableEntry[];
  freeResources: FreeResource[];
  unavailabilities: UnavailabilityRecord[];
  onTriggerQuickDisrupt?: (message: string) => void;
}

interface FlowRow {
  entry: TimetableEntry;
  state: "normal" | "updated" | "rescheduled" | "unfixable";
  disruptionLabel?: string;
  replacementLabel?: string;
  blockedNote?: string;
}

/**
 * Interactive SVG Dependency & Blast-Radius Map.
 * Shows causal flow: [Resource/Disruption] -> [Class Slot] -> [Verified Fix / Blocked Path].
 * Zero heavy dependencies; smooth animated bezier curves & hover inspection.
 */
export function CausalFlowGraph({
  branchName,
  timetable,
  freeResources,
  unavailabilities,
  onTriggerQuickDisrupt,
}: CausalFlowGraphProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const rows: FlowRow[] = useMemo(() => {
    return timetable.map((entry) => {
      const isUpdated = entry.status === "updated";
      const isRescheduled = entry.status === "rescheduled";
      const isUnfixable = entry.status === "unfixable";

      let disruptionLabel: string | undefined;
      if (entry.originalFaculty && entry.originalFaculty !== entry.faculty) {
        disruptionLabel = `${entry.originalFaculty} (Out)`;
      } else if (entry.originalRoom && !isSameRoom(entry.originalRoom, entry.room)) {
        disruptionLabel = `${entry.originalRoom} (Down)`;
      } else {
        const hit = unavailabilities.find(
          (u) =>
            u.slots.includes(entry.time) &&
            (u.resourceType === "faculty"
              ? u.resourceName.toLowerCase() === entry.faculty.toLowerCase()
              : isSameRoom(u.resourceName, entry.room))
        );
        if (hit) {
          disruptionLabel = `${hit.resourceName} (Out)`;
        }
      }

      let replacementLabel: string | undefined;
      if (isUpdated) {
        if (entry.originalFaculty && entry.originalFaculty !== entry.faculty) {
          replacementLabel = `${entry.faculty} · Verified ✓`;
        } else if (entry.originalRoom && entry.originalRoom !== entry.room) {
          replacementLabel = `${entry.room} · Verified ✓`;
        }
      } else if (isRescheduled) {
        replacementLabel = `${entry.time} · ${entry.room} ✓`;
      } else if (isUnfixable) {
        replacementLabel = `No in-slot fix`;
      } else {
        replacementLabel = `${entry.faculty} · ${entry.room}`;
      }

      // Show why ordinary classroom was blocked for a lab outage
      let blockedNote: string | undefined;
      if (entry.isLab && (isUnfixable || isRescheduled || disruptionLabel)) {
        const classroom = freeResources.find((r) => r.type === "classroom");
        if (classroom) {
          blockedNote = `${classroom.name} blocked (Not a Lab)`;
        }
      }

      return {
        entry,
        state: isRescheduled
          ? "rescheduled"
          : isUpdated
          ? "updated"
          : isUnfixable
          ? "unfixable"
          : "normal",
        disruptionLabel,
        replacementLabel,
        blockedNote,
      };
    });
  }, [timetable, freeResources, unavailabilities]);

  const activeRow = rows.find((r) => r.entry.id === selectedId) ?? rows[0] ?? null;

  if (rows.length === 0) {
    return (
      <div className="p-10 text-center text-xs text-[var(--fg-muted)]">
        No lectures in {branchName} yet. Add classes to visualize the dependency graph.
      </div>
    );
  }

  // SVG Layout constants
  const SVG_W = 820;
  const ROW_H = 104;
  const TOP_PAD = 44;
  const SVG_H = Math.max(240, TOP_PAD + rows.length * ROW_H + 18);

  const col1X = 24;
  const col2X = 290;
  const col3X = 582;
  const nodeW1 = 190;
  const nodeW2 = 216;
  const nodeW3 = 214;
  const nodeH = 56;

  return (
    <div className="flex flex-col">
      {/* Legend & Quick hint */}
      <div className="px-5 py-2.5 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--fg-secondary)]">
        <div className="flex flex-wrap items-center gap-3.5">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
            Disruption source
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[var(--ok)]" />
            Verified fix
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[var(--bad)]" />
            Blocked / Unfixable
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-[2px] w-4 border-t border-dashed border-[var(--fg-muted)]" />
            Active dependency
          </span>
        </div>
        <span className="font-mono text-[10px] text-[var(--fg-muted)]">
          Click any node to inspect
        </span>
      </div>

      {/* SVG Canvas */}
      <div className="overflow-x-auto bg-[var(--bg-subtle)]/50">
        <svg
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          className="w-full min-w-[680px] h-auto block"
          role="img"
          aria-label="Causal impact dependency graph"
        >
          {/* Column headers */}
          <text
            x={col1X + nodeW1 / 2}
            y={22}
            textAnchor="middle"
            className="fill-[var(--fg-muted)] font-mono text-[10px] font-semibold uppercase tracking-widest"
          >
            Source / Trigger
          </text>
          <text
            x={col2X + nodeW2 / 2}
            y={22}
            textAnchor="middle"
            className="fill-[var(--fg-muted)] font-mono text-[10px] font-semibold uppercase tracking-widest"
          >
            Scheduled Class
          </text>
          <text
            x={col3X + nodeW3 / 2}
            y={22}
            textAnchor="middle"
            className="fill-[var(--fg-muted)] font-mono text-[10px] font-semibold uppercase tracking-widest"
          >
            Outcome / Target
          </text>

          {rows.map((row, idx) => {
            const y = TOP_PAD + idx * ROW_H;
            const cy = y + nodeH / 2;
            const isSelected = selectedId === row.entry.id;
            const dimmed = selectedId !== null && !isSelected;

            const leftColor = row.disruptionLabel
              ? "var(--accent)"
              : "var(--border-strong)";
            const rightColor =
              row.state === "updated" || row.state === "rescheduled"
                ? "var(--ok)"
                : row.state === "unfixable"
                ? "var(--bad)"
                : "var(--border-strong)";

            const leftEdgeClass = row.disruptionLabel ? "flow-edge-animated" : "";
            const rightEdgeClass =
              row.state === "updated" || row.state === "rescheduled"
                ? "flow-edge-animated"
                : "";

            const p1 = `M ${col1X + nodeW1} ${cy} C ${col1X + nodeW1 + 40} ${cy}, ${col2X - 40} ${cy}, ${col2X} ${cy}`;
            const p2 = `M ${col2X + nodeW2} ${cy} C ${col2X + nodeW2 + 40} ${cy}, ${col3X - 40} ${cy}, ${col3X} ${cy}`;

            return (
              <g
                key={row.entry.id}
                onClick={() =>
                  setSelectedId((prev) =>
                    prev === row.entry.id ? null : row.entry.id
                  )
                }
                style={{
                  cursor: "pointer",
                  opacity: dimmed ? 0.35 : 1,
                  transition: "opacity 0.2s ease",
                }}
              >
                {/* Connecting Bezier Edges */}
                <path
                  d={p1}
                  fill="none"
                  stroke={leftColor}
                  strokeWidth={row.disruptionLabel ? 2 : 1.3}
                  className={leftEdgeClass}
                />
                <path
                  d={p2}
                  fill="none"
                  stroke={rightColor}
                  strokeWidth={row.state !== "normal" ? 2 : 1.3}
                  className={rightEdgeClass}
                />

                {/* Optional blocked constraint branch for Lab */}
                {row.blockedNote && (
                  <>
                    <path
                      d={`M ${col2X + nodeW2} ${cy + 14} C ${col2X + nodeW2 + 30} ${cy + 34}, ${col3X - 30} ${y + nodeH + 20}, ${col3X} ${y + nodeH + 20}`}
                      fill="none"
                      stroke="var(--bad)"
                      strokeWidth={1.3}
                      strokeDasharray="4 4"
                      opacity={0.85}
                    />
                    <rect
                      x={col3X}
                      y={y + nodeH + 8}
                      width={nodeW3}
                      height={22}
                      rx={6}
                      fill="var(--bad-soft)"
                      stroke="var(--bad-border)"
                    />
                    <text
                      x={col3X + 10}
                      y={y + nodeH + 22.5}
                      className="fill-[var(--bad)] font-mono text-[9.5px] font-semibold"
                    >
                      ✕ {row.blockedNote}
                    </text>
                  </>
                )}

                {/* Node 1: Source / Original Faculty */}
                <rect
                  x={col1X}
                  y={y}
                  width={nodeW1}
                  height={nodeH}
                  rx={10}
                  fill={row.disruptionLabel ? "var(--accent-soft)" : "var(--surface)"}
                  stroke={row.disruptionLabel ? "var(--accent-border)" : "var(--border-strong)"}
                  strokeWidth={isSelected ? 1.8 : 1}
                />
                <text
                  x={col1X + 12}
                  y={y + 22}
                  className="fill-[var(--fg-muted)] font-mono text-[9.5px] uppercase tracking-wider"
                >
                  {row.disruptionLabel ? "DISRUPTION" : "ASSIGNED"}
                </text>
                <text
                  x={col1X + 12}
                  y={y + 40}
                  className="fill-[var(--fg)] text-[12px] font-semibold"
                >
                  {row.disruptionLabel ?? `${row.entry.faculty} · ${row.entry.room}`}
                </text>

                {/* Node 2: Affected Class */}
                <rect
                  x={col2X}
                  y={y}
                  width={nodeW2}
                  height={nodeH}
                  rx={10}
                  fill="var(--surface-elevated)"
                  stroke={isSelected ? "var(--info)" : "var(--border-strong)"}
                  strokeWidth={isSelected ? 1.8 : 1}
                />
                <text
                  x={col2X + 12}
                  y={y + 21}
                  className="fill-[var(--fg-muted)] font-mono text-[10px] font-semibold"
                >
                  {row.entry.time} · {row.entry.className}
                  {row.entry.isLab ? " · LAB" : ""}
                </text>
                <text
                  x={col2X + 12}
                  y={y + 40}
                  className="fill-[var(--fg)] text-[13px] font-bold"
                >
                  {row.entry.subject}
                </text>

                {/* Node 3: Verified Target / Outcome */}
                <rect
                  x={col3X}
                  y={y}
                  width={nodeW3}
                  height={nodeH}
                  rx={10}
                  fill={
                    row.state === "updated" || row.state === "rescheduled"
                      ? "var(--ok-soft)"
                      : row.state === "unfixable"
                      ? "var(--bad-soft)"
                      : "var(--surface)"
                  }
                  stroke={
                    row.state === "updated" || row.state === "rescheduled"
                      ? "var(--ok-border)"
                      : row.state === "unfixable"
                      ? "var(--bad-border)"
                      : "var(--border-strong)"
                  }
                  strokeWidth={isSelected ? 1.8 : 1}
                />
                <text
                  x={col3X + 12}
                  y={y + 22}
                  className={`font-mono text-[9.5px] font-semibold uppercase tracking-wider ${
                    row.state === "updated" || row.state === "rescheduled"
                      ? "fill-[var(--ok)]"
                      : row.state === "unfixable"
                      ? "fill-[var(--bad)]"
                      : "fill-[var(--fg-muted)]"
                  }`}
                >
                  {row.state === "rescheduled"
                    ? "RESCHEDULED"
                    : row.state === "updated"
                    ? "VERIFIED FIX"
                    : row.state === "unfixable"
                    ? "NO IN-SLOT FIX"
                    : "ACTIVE · CLASH-FREE"}
                </text>
                <text
                  x={col3X + 12}
                  y={y + 40}
                  className="fill-[var(--fg)] text-[12px] font-semibold"
                >
                  {row.replacementLabel}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Selected node inspector bar */}
      {activeRow && (
        <div className="px-5 py-3.5 border-t border-[var(--border)] bg-[var(--surface-elevated)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs">
            {activeRow.state === "updated" || activeRow.state === "rescheduled" ? (
              <CheckCircle2 className="h-4 w-4 text-[var(--ok)] shrink-0 mt-0.5" />
            ) : activeRow.state === "unfixable" ? (
              <XCircle className="h-4 w-4 text-[var(--bad)] shrink-0 mt-0.5" />
            ) : activeRow.disruptionLabel ? (
              <AlertTriangle className="h-4 w-4 text-[var(--accent)] shrink-0 mt-0.5" />
            ) : (
              <Info className="h-4 w-4 text-[var(--fg-muted)] shrink-0 mt-0.5" />
            )}
            <div>
              <div className="font-semibold text-[var(--fg)]">
                {activeRow.entry.className} · {activeRow.entry.subject}{" "}
                <span className="font-mono text-[var(--fg-muted)] font-normal">
                  ({activeRow.entry.time})
                </span>
              </div>
              <div className="text-[11px] text-[var(--fg-secondary)] mt-0.5">
                {activeRow.entry.changeNote
                  ? activeRow.entry.changeNote
                  : `Currently assigned to ${activeRow.entry.faculty} in ${activeRow.entry.room}.`}
                {activeRow.blockedNote && (
                  <span className="ml-2 inline-flex items-center gap-1 text-[var(--bad)] font-medium">
                    <ShieldAlert className="h-3 w-3" />
                    {activeRow.blockedNote}
                  </span>
                )}
              </div>
            </div>
          </div>

          {onTriggerQuickDisrupt && activeRow.state === "normal" && (
            <button
              type="button"
              onClick={() =>
                onTriggerQuickDisrupt(
                  `${activeRow.entry.faculty} is not available from ${activeRow.entry.time.replace("-", " to ")}`
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent)] hover:opacity-90 transition"
            >
              Simulate {activeRow.entry.faculty} Out
              <ArrowRight className="h-3 w-3" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
