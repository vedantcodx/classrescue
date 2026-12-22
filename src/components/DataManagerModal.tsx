"use client";

import React, { useEffect, useState } from "react";
import {
  Building2,
  Calendar,
  FolderPlus,
  Plus,
  RotateCcw,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { ALL_TIME_SLOTS } from "@/lib/sampleData";
import type {
  BranchTimetable,
  FreeResource,
  ResourceKind,
  TimetableEntry,
} from "@/lib/types";

interface DataManagerModalProps {
  isOpen: boolean;
  initialTab?: "timetable" | "availability";
  onClose: () => void;
  branches: BranchTimetable[];
  activeBranchId: string;
  freeResources: FreeResource[];
  onSelectBranch: (branchId: string) => void;
  onUpdateBranchEntries: (branchId: string, entries: TimetableEntry[]) => void;
  onCreateBranch: (name: string, shortCode: string) => void;
  onSaveResources: (next: FreeResource[]) => void;
  onResetBenchmark: () => void;
}

export function DataManagerModal({
  isOpen,
  initialTab = "timetable",
  onClose,
  branches,
  activeBranchId,
  freeResources,
  onSelectBranch,
  onUpdateBranchEntries,
  onCreateBranch,
  onSaveResources,
  onResetBenchmark,
}: DataManagerModalProps) {
  const [tab, setTab] = useState<"timetable" | "availability">(initialTab);
  const [selectedBranchId, setSelectedBranchId] = useState(activeBranchId);

  const [showNewBranch, setShowNewBranch] = useState(false);
  const [newBranchName, setNewBranchName] = useState("");
  const [newBranchCode, setNewBranchCode] = useState("");

  const [time, setTime] = useState<string>(ALL_TIME_SLOTS[0]);
  const [className, setClassName] = useState("");
  const [subject, setSubject] = useState("");
  const [faculty, setFaculty] = useState("");
  const [room, setRoom] = useState("");
  const [isLab, setIsLab] = useState(false);

  const [resName, setResName] = useState("");
  const [resType, setResType] = useState<ResourceKind>("faculty");
  const [resSubjects, setResSubjects] = useState("");
  const [resSlots, setResSlots] = useState<string[]>(["11-12"]);

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setSelectedBranchId(activeBranchId);
    }
  }, [isOpen, initialTab, activeBranchId]);

  if (!isOpen) return null;

  const selectedBranch =
    branches.find((b) => b.id === selectedBranchId) ?? branches[0];

  const handleAddBranch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBranchName.trim()) return;
    const code =
      newBranchCode.trim().toUpperCase() ||
      newBranchName
        .trim()
        .split(/\s+/)
        .map((w) => w[0])
        .join("")
        .toUpperCase()
        .slice(0, 4);
    onCreateBranch(newBranchName.trim(), code);
    setNewBranchName("");
    setNewBranchCode("");
    setShowNewBranch(false);
  };

  const handleAddClass = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !selectedBranch ||
      !className.trim() ||
      !subject.trim() ||
      !faculty.trim() ||
      !room.trim()
    ) {
      return;
    }
    const entry: TimetableEntry = {
      id: `${selectedBranch.id}-${Date.now()}`,
      time,
      className: className.trim(),
      subject: subject.trim(),
      faculty: faculty.trim(),
      room: room.trim(),
      isLab,
      status: "original",
    };
    onUpdateBranchEntries(selectedBranch.id, [...selectedBranch.entries, entry]);
    setClassName("");
    setSubject("");
    setFaculty("");
    setRoom("");
    setIsLab(false);
  };

  const handleDeleteClass = (id: string) => {
    if (!selectedBranch) return;
    onUpdateBranchEntries(
      selectedBranch.id,
      selectedBranch.entries.filter((row) => row.id !== id)
    );
  };

  const toggleSlot = (slot: string) => {
    setResSlots((prev) =>
      prev.includes(slot) ? prev.filter((s) => s !== slot) : [...prev, slot]
    );
  };

  const handleAddResource = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resName.trim() || resSlots.length === 0) return;
    const sorted = [...ALL_TIME_SLOTS].filter((s) => resSlots.includes(s));
    const parsedSubjects =
      resType === "faculty" && resSubjects.trim()
        ? resSubjects
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined;

    onSaveResources([
      ...freeResources,
      {
        name: resName.trim(),
        type: resType,
        freeSlots: sorted,
        subjects: parsedSubjects,
      },
    ]);
    setResName("");
    setResSubjects("");
    setResSlots(["11-12"]);
  };

  const handleDeleteResource = (name: string) => {
    onSaveResources(freeResources.filter((r) => r.name !== name));
  };

  const inputCls =
    "rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] px-2.5 py-2 text-xs text-[var(--fg)] placeholder:text-[var(--fg-muted)] focus:border-[var(--accent)] focus:outline-none transition";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
      <div className="studio-enter w-full max-w-4xl max-h-[88vh] flex flex-col rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[var(--border)] flex items-center justify-between bg-[var(--surface-elevated)]">
          <div>
            <h2 className="text-[15px] font-bold text-[var(--fg)]">
              Add New Timetable &amp; Shared Availability
            </h2>
            <p className="text-xs text-[var(--fg-muted)] mt-0.5">
              Organize timetables by branch (CS, IT, custom) with one shared faculty &amp; room pool.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] transition"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-2.5 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => setTab("timetable")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border-b-2 transition ${
                tab === "timetable"
                  ? "border-[var(--accent)] text-[var(--fg)]"
                  : "border-transparent text-[var(--fg-muted)] hover:text-[var(--fg)]"
              }`}
            >
              <Calendar className="h-3.5 w-3.5" />
              Branch Timetables ({branches.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("availability")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border-b-2 transition ${
                tab === "availability"
                  ? "border-[var(--accent)] text-[var(--fg)]"
                  : "border-transparent text-[var(--fg-muted)] hover:text-[var(--fg)]"
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Shared Availability &amp; Subjects ({freeResources.length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onResetBenchmark();
              onClose();
            }}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--fg-muted)] hover:text-[var(--accent)] pb-2 transition"
          >
            <RotateCcw className="h-3 w-3" />
            Reset to PDF Demo Data
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {tab === "timetable" ? (
            <>
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[var(--fg)]">
                    <Building2 className="h-4 w-4 text-[var(--accent)]" />
                    Select Branch Timetable
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowNewBranch((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--fg)] hover:border-[var(--accent-border)] transition"
                  >
                    <FolderPlus className="h-3.5 w-3.5" />
                    {showNewBranch ? "Cancel" : "Create New Branch"}
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {branches.map((b) => {
                    const active = selectedBranch?.id === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => {
                          setSelectedBranchId(b.id);
                          onSelectBranch(b.id);
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                          active
                            ? "bg-[var(--fg)] text-[var(--bg)] border-[var(--fg)]"
                            : "bg-[var(--surface)] text-[var(--fg-secondary)] border-[var(--border-strong)] hover:text-[var(--fg)]"
                        }`}
                      >
                        <span>{b.name}</span>
                        <span className="font-mono text-[10px] opacity-75">
                          {b.entries.length}
                        </span>
                        {b.isDemo && (
                          <span className="rounded px-1 py-0.5 text-[8.5px] font-bold uppercase bg-[var(--ok-soft)] text-[var(--ok)] border border-[var(--ok-border)]">
                            Demo
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {showNewBranch && (
                  <form
                    onSubmit={handleAddBranch}
                    className="pt-3 border-t border-[var(--border)] flex flex-wrap gap-2 items-center"
                  >
                    <input
                      required
                      value={newBranchName}
                      onChange={(e) => setNewBranchName(e.target.value)}
                      placeholder="Branch name (e.g. ENTC or AI & DS)"
                      className={`flex-1 min-w-[200px] ${inputCls}`}
                    />
                    <input
                      value={newBranchCode}
                      onChange={(e) => setNewBranchCode(e.target.value)}
                      placeholder="Code (ENTC)"
                      className={`w-28 ${inputCls}`}
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-bold text-white hover:opacity-90 transition"
                    >
                      Add Branch
                    </button>
                  </form>
                )}
              </div>

              <form
                onSubmit={handleAddClass}
                className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[var(--fg)]">
                    Add Class to{" "}
                    <span className="text-[var(--accent)]">
                      {selectedBranch?.name}
                    </span>
                  </span>
                  {selectedBranch && selectedBranch.entries.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateBranchEntries(selectedBranch.id, [])
                      }
                      className="text-[11px] font-medium text-[var(--bad)] hover:underline"
                    >
                      Clear branch classes
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  <select
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className={inputCls}
                  >
                    {ALL_TIME_SLOTS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <input
                    required
                    value={className}
                    onChange={(e) => setClassName(e.target.value)}
                    placeholder="Class (SY-IT)"
                    className={inputCls}
                  />
                  <input
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Subject (OS)"
                    className={inputCls}
                  />
                  <input
                    required
                    value={faculty}
                    onChange={(e) => setFaculty(e.target.value)}
                    placeholder="Faculty (Kale)"
                    className={inputCls}
                  />
                  <input
                    required
                    value={room}
                    onChange={(e) => setRoom(e.target.value)}
                    placeholder="Room (401)"
                    className={inputCls}
                  />
                </div>

                <div className="flex items-center justify-between pt-1">
                  <label className="inline-flex items-center gap-2 text-xs text-[var(--fg-secondary)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isLab}
                      onChange={(e) => setIsLab(e.target.checked)}
                      className="rounded border-[var(--border-strong)] accent-[#F97316]"
                    />
                    Lab session (strictly requires a Lab room)
                  </label>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent)] px-3.5 py-1.5 text-xs font-bold text-white hover:opacity-90 transition"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add to {selectedBranch?.shortCode}
                  </button>
                </div>
              </form>

              <div className="rounded-xl border border-[var(--border)] overflow-hidden">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[var(--surface-elevated)] border-b border-[var(--border)] text-[var(--fg-muted)] font-mono uppercase text-[10px] tracking-wider">
                    <tr>
                      <th className="px-3.5 py-2.5">Time</th>
                      <th className="px-3.5 py-2.5">Class</th>
                      <th className="px-3.5 py-2.5">Subject</th>
                      <th className="px-3.5 py-2.5">Faculty</th>
                      <th className="px-3.5 py-2.5">Room</th>
                      <th className="px-3.5 py-2.5 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {!selectedBranch || selectedBranch.entries.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-4 py-6 text-center text-[var(--fg-muted)]"
                        >
                          No classes in this branch yet. Add your first lecture above.
                        </td>
                      </tr>
                    ) : (
                      selectedBranch.entries.map((row) => (
                        <tr
                          key={row.id}
                          className="hover:bg-[var(--surface-hover)] transition-colors"
                        >
                          <td className="px-3.5 py-2.5 font-mono font-semibold text-[var(--fg)]">
                            {row.time}
                          </td>
                          <td className="px-3.5 py-2.5 font-medium text-[var(--fg)]">
                            {row.className}
                          </td>
                          <td className="px-3.5 py-2.5 text-[var(--fg-secondary)]">
                            {row.subject}
                            {row.isLab && (
                              <span className="ml-1.5 rounded bg-[var(--info-soft)] border border-[var(--info-border)] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[var(--info)]">
                                LAB
                              </span>
                            )}
                          </td>
                          <td className="px-3.5 py-2.5 text-[var(--fg-secondary)]">
                            {row.faculty}
                          </td>
                          <td className="px-3.5 py-2.5 font-mono text-[var(--fg-secondary)]">
                            {row.room}
                          </td>
                          <td className="px-3.5 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeleteClass(row.id)}
                              className="inline-flex items-center justify-center rounded-md p-1 text-[var(--fg-muted)] hover:bg-[var(--bad-soft)] hover:text-[var(--bad)] transition"
                              title="Delete class"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <>
              <div className="rounded-lg bg-[var(--ok-soft)] border border-[var(--ok-border)] px-3.5 py-2.5 text-xs text-[var(--fg)]">
                <strong className="text-[var(--ok)]">Shared Pool:</strong> Every teacher, classroom, and lab here is shared across{" "}
                <strong className="font-mono">
                  {branches.map((b) => b.shortCode).join(", ")}
                </strong>{" "}
                to prevent cross-branch clashes automatically.
              </div>

              <form
                onSubmit={handleAddResource}
                className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-4 space-y-3"
              >
                <div className="text-xs font-bold text-[var(--fg)]">
                  Add Teacher / Classroom / Lab to Shared Availability Pool
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    required
                    value={resName}
                    onChange={(e) => setResName(e.target.value)}
                    placeholder="Name (e.g. Sharma or Lab 4)"
                    className={inputCls}
                  />
                  <select
                    value={resType}
                    onChange={(e) => setResType(e.target.value as ResourceKind)}
                    className={inputCls}
                  >
                    <option value="faculty">Faculty (Teacher)</option>
                    <option value="classroom">Classroom</option>
                    <option value="lab">Lab</option>
                  </select>
                </div>

                {resType === "faculty" && (
                  <input
                    value={resSubjects}
                    onChange={(e) => setResSubjects(e.target.value)}
                    placeholder="Subjects taught (comma-separated, e.g. DSA, Maths, OS)"
                    className={`w-full ${inputCls}`}
                  />
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-medium text-[var(--fg-muted)] mr-1">
                      Free slots:
                    </span>
                    {ALL_TIME_SLOTS.map((slot) => {
                      const active = resSlots.includes(slot);
                      return (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => toggleSlot(slot)}
                          className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
                            active
                              ? "bg-[var(--ok-soft)] border-[var(--ok-border)] text-[var(--ok)]"
                              : "bg-[var(--surface)] border-[var(--border-strong)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
                          }`}
                        >
                          {slot}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="submit"
                    disabled={resSlots.length === 0}
                    className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent)] px-3.5 py-1.5 text-xs font-bold text-white hover:opacity-90 disabled:opacity-45 transition"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add to Shared Pool
                  </button>
                </div>
              </form>

              <div className="rounded-xl border border-[var(--border)] overflow-hidden">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[var(--surface-elevated)] border-b border-[var(--border)] text-[var(--fg-muted)] font-mono uppercase text-[10px] tracking-wider">
                    <tr>
                      <th className="px-3.5 py-2.5">Resource</th>
                      <th className="px-3.5 py-2.5">Type</th>
                      <th className="px-3.5 py-2.5">Subjects</th>
                      <th className="px-3.5 py-2.5">Free Periods</th>
                      <th className="px-3.5 py-2.5 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {freeResources.map((res) => (
                      <tr
                        key={res.name}
                        className="hover:bg-[var(--surface-hover)] transition-colors"
                      >
                        <td className="px-3.5 py-2.5 font-semibold text-[var(--fg)]">
                          {res.name}
                        </td>
                        <td className="px-3.5 py-2.5 capitalize text-[var(--fg-secondary)]">
                          {res.type}
                        </td>
                        <td className="px-3.5 py-2.5 text-[var(--fg-secondary)]">
                          {res.type === "faculty"
                            ? res.subjects && res.subjects.length > 0
                              ? res.subjects.join(", ")
                              : "Unspecified"
                            : "—"}
                        </td>
                        <td className="px-3.5 py-2.5 font-mono text-[var(--ok)] font-medium">
                          {res.freeSlots.join(", ")}
                        </td>
                        <td className="px-3.5 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteResource(res.name)}
                            className="inline-flex items-center justify-center rounded-md p-1 text-[var(--fg-muted)] hover:bg-[var(--bad-soft)] hover:text-[var(--bad)] transition"
                            title="Delete resource"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-[var(--border)] bg-[var(--surface-elevated)] flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-[var(--fg-muted)]">
            Persisted automatically in browser storage (localStorage).
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[var(--fg)] text-[var(--bg)] px-4 py-1.5 text-xs font-bold hover:opacity-90 transition"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
