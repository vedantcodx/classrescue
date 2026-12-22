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
    "rounded-lg border border-slate-700/80 bg-[#0a1020] px-2.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 transition";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border border-indigo-400/25 bg-[#0b1120] shadow-[0_0_60px_-15px_rgba(99,102,241,0.35),0_25px_60px_-15px_rgba(0,0,0,0.9)] overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800/80 flex items-center justify-between bg-slate-900/60">
          <div>
            <h2 className="text-base font-bold text-white">
              Add New Timetable &amp; Shared Availability
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Timetables are organized by branch (CS, IT, etc.) while teacher &amp; room availability is shared across all branches.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-3 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-2 bg-[#0b1120]">
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => setTab("timetable")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border-b-2 transition ${
                tab === "timetable"
                  ? "border-indigo-400 text-indigo-300"
                  : "border-transparent text-slate-400 hover:text-slate-200"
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
                  ? "border-indigo-400 text-indigo-300"
                  : "border-transparent text-slate-400 hover:text-slate-200"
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
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-indigo-300 pb-2 transition"
          >
            <RotateCcw className="h-3 w-3" />
            Reset to PDF Demo Data
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {tab === "timetable" ? (
            <>
              <div className="rounded-xl border border-slate-800 bg-slate-900/55 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
                    <Building2 className="h-4 w-4 text-indigo-400" />
                    Select Branch Timetable
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowNewBranch((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-lg border border-indigo-400/35 bg-indigo-500/15 px-2.5 py-1 text-[11px] font-semibold text-indigo-200 hover:bg-indigo-500/25 transition"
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
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                          active
                            ? "bg-indigo-600 text-white border-indigo-400/70 shadow-[0_0_20px_-6px_rgba(99,102,241,0.7)]"
                            : "bg-slate-900 text-slate-300 border-slate-700/80 hover:border-indigo-400/50 hover:text-white"
                        }`}
                      >
                        <span>{b.name}</span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] ${
                            active
                              ? "bg-white/20 text-white"
                              : "bg-slate-800 text-slate-400"
                          }`}
                        >
                          {b.entries.length}
                        </span>
                        {b.isDemo && (
                          <span
                            className={`rounded px-1.5 py-0.5 text-[9px] uppercase font-bold ${
                              active
                                ? "bg-emerald-400/25 text-emerald-200"
                                : "bg-emerald-500/15 text-emerald-300 border border-emerald-400/25"
                            }`}
                          >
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
                    className="pt-2 border-t border-slate-800 flex flex-wrap gap-2 items-center"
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
                      placeholder="Code (e.g. ENTC)"
                      className={`w-28 ${inputCls}`}
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-indigo-500 hover:bg-indigo-400 px-3.5 py-2 text-xs font-semibold text-white transition"
                    >
                      Add Branch
                    </button>
                  </form>
                )}
              </div>

              <form
                onSubmit={handleAddClass}
                className="rounded-xl border border-indigo-400/25 bg-indigo-950/25 p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-100">
                    Add Class to{" "}
                    <span className="text-cyan-300">{selectedBranch?.name}</span>
                  </span>
                  {selectedBranch && selectedBranch.entries.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateBranchEntries(selectedBranch.id, [])
                      }
                      className="text-[11px] font-medium text-rose-400 hover:text-rose-300 hover:underline"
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
                    placeholder="Class (e.g. SY-IT)"
                    className={inputCls}
                  />
                  <input
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Subject (e.g. OS)"
                    className={inputCls}
                  />
                  <input
                    required
                    value={faculty}
                    onChange={(e) => setFaculty(e.target.value)}
                    placeholder="Faculty (e.g. Kale)"
                    className={inputCls}
                  />
                  <input
                    required
                    value={room}
                    onChange={(e) => setRoom(e.target.value)}
                    placeholder="Room (e.g. 401)"
                    className={inputCls}
                  />
                </div>

                <div className="flex items-center justify-between pt-1">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isLab}
                      onChange={(e) => setIsLab(e.target.checked)}
                      className="rounded border-slate-600 bg-slate-900 text-indigo-500 focus:ring-indigo-500"
                    />
                    Lab session (strictly requires a Lab room)
                  </label>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-white transition shadow-[0_0_16px_-4px_rgba(99,102,241,0.55)]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add to {selectedBranch?.shortCode}
                  </button>
                </div>
              </form>

              <div className="rounded-xl border border-slate-800 overflow-hidden bg-slate-950/50">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-900/90 border-b border-slate-800 text-slate-400 uppercase text-[10px] tracking-wider">
                    <tr>
                      <th className="px-3.5 py-2.5">Time</th>
                      <th className="px-3.5 py-2.5">Class</th>
                      <th className="px-3.5 py-2.5">Subject</th>
                      <th className="px-3.5 py-2.5">Faculty</th>
                      <th className="px-3.5 py-2.5">Room</th>
                      <th className="px-3.5 py-2.5 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {!selectedBranch || selectedBranch.entries.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-4 py-6 text-center text-slate-500"
                        >
                          No classes in this branch yet. Add your first lecture above.
                        </td>
                      </tr>
                    ) : (
                      selectedBranch.entries.map((row) => (
                        <tr key={row.id} className="hover:bg-slate-800/45 transition-colors">
                          <td className="px-3.5 py-2.5 font-semibold text-white">
                            {row.time}
                          </td>
                          <td className="px-3.5 py-2.5 text-slate-200">
                            {row.className}
                          </td>
                          <td className="px-3.5 py-2.5 text-slate-200">
                            {row.subject}
                            {row.isLab && (
                              <span className="ml-1.5 rounded bg-indigo-500/20 px-1.5 py-0.5 text-[9px] font-bold text-indigo-300 border border-indigo-400/30">
                                LAB
                              </span>
                            )}
                          </td>
                          <td className="px-3.5 py-2.5 text-slate-300">
                            {row.faculty}
                          </td>
                          <td className="px-3.5 py-2.5 text-slate-300">
                            {row.room}
                          </td>
                          <td className="px-3.5 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeleteClass(row.id)}
                              className="inline-flex items-center justify-center rounded-md p-1 text-slate-500 hover:bg-rose-500/15 hover:text-rose-400 transition"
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
              <div className="rounded-lg bg-emerald-500/10 border border-emerald-400/30 px-3.5 py-2.5 text-xs text-emerald-200">
                <strong className="text-emerald-300">Shared Pool:</strong> Every teacher, classroom, and lab added or edited here is shared across{" "}
                <strong>{branches.map((b) => b.shortCode).join(", ")}</strong>. Changes automatically prevent cross-branch clashes.
              </div>

              <form
                onSubmit={handleAddResource}
                className="rounded-xl border border-slate-800 bg-slate-900/55 p-4 space-y-3"
              >
                <div className="text-xs font-bold text-slate-200">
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
                    <span className="text-[11px] font-medium text-slate-400 mr-1">
                      Free slots:
                    </span>
                    {ALL_TIME_SLOTS.map((slot) => {
                      const active = resSlots.includes(slot);
                      return (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => toggleSlot(slot)}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                            active
                              ? "bg-emerald-500/20 border-emerald-400/50 text-emerald-300 shadow-[0_0_12px_-4px_rgba(52,211,153,0.5)]"
                              : "bg-slate-900 border-slate-700 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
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
                    className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-45 transition"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add to Shared Pool
                  </button>
                </div>
              </form>

              <div className="rounded-xl border border-slate-800 overflow-hidden bg-slate-950/50">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-900/90 border-b border-slate-800 text-slate-400 uppercase text-[10px] tracking-wider">
                    <tr>
                      <th className="px-3.5 py-2.5">Resource</th>
                      <th className="px-3.5 py-2.5">Type</th>
                      <th className="px-3.5 py-2.5">Subjects</th>
                      <th className="px-3.5 py-2.5">Free Periods</th>
                      <th className="px-3.5 py-2.5 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {freeResources.map((res) => (
                      <tr key={res.name} className="hover:bg-slate-800/45 transition-colors">
                        <td className="px-3.5 py-2.5 font-semibold text-white">
                          {res.name}
                        </td>
                        <td className="px-3.5 py-2.5 capitalize text-slate-300">
                          {res.type}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-300">
                          {res.type === "faculty"
                            ? res.subjects && res.subjects.length > 0
                              ? res.subjects.join(", ")
                              : "Any / Unspecified"
                            : "—"}
                        </td>
                        <td className="px-3.5 py-2.5 text-emerald-300/90 font-medium">
                          {res.freeSlots.join(", ")}
                        </td>
                        <td className="px-3.5 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteResource(res.name)}
                            className="inline-flex items-center justify-center rounded-md p-1 text-slate-500 hover:bg-rose-500/15 hover:text-rose-400 transition"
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
        <div className="px-6 py-3.5 border-t border-slate-800/80 bg-slate-900/70 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-slate-400">
            Saved automatically in browser (localStorage). Tip: You can also edit teacher slots &amp; subjects inline on the main page.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-white text-slate-950 hover:bg-indigo-100 px-4 py-1.5 text-xs font-bold transition"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
