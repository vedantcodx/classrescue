"use client";

import React, { useState } from "react";
import { Plus, RotateCcw, Trash2, X, Calendar, Users } from "lucide-react";
import { ALL_TIME_SLOTS } from "@/lib/sampleData";
import type { FreeResource, ResourceKind, TimetableEntry } from "@/lib/types";

interface DataManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  timetable: TimetableEntry[];
  freeResources: FreeResource[];
  onSaveTimetable: (next: TimetableEntry[]) => void;
  onSaveResources: (next: FreeResource[]) => void;
  onResetBenchmark: () => void;
}

export function DataManagerModal({
  isOpen,
  onClose,
  timetable,
  freeResources,
  onSaveTimetable,
  onSaveResources,
  onResetBenchmark,
}: DataManagerModalProps) {
  const [tab, setTab] = useState<"classes" | "resources">("classes");

  // New class form
  const [time, setTime] = useState<string>(ALL_TIME_SLOTS[0]);
  const [className, setClassName] = useState("");
  const [subject, setSubject] = useState("");
  const [faculty, setFaculty] = useState("");
  const [room, setRoom] = useState("");
  const [isLab, setIsLab] = useState(false);

  // New free resource form
  const [resName, setResName] = useState("");
  const [resType, setResType] = useState<ResourceKind>("faculty");
  const [resSlots, setResSlots] = useState<string[]>(["11-12"]);

  if (!isOpen) return null;

  const handleAddClass = (e: React.FormEvent) => {
    e.preventDefault();
    if (!className.trim() || !subject.trim() || !faculty.trim() || !room.trim()) return;
    const entry: TimetableEntry = {
      id: `slot-${Date.now()}`,
      time,
      className: className.trim(),
      subject: subject.trim(),
      faculty: faculty.trim(),
      room: room.trim(),
      isLab,
      status: "original",
    };
    onSaveTimetable([...timetable, entry]);
    setClassName("");
    setSubject("");
    setFaculty("");
    setRoom("");
    setIsLab(false);
  };

  const handleDeleteClass = (id: string) => {
    onSaveTimetable(timetable.filter((row) => row.id !== id));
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
    onSaveResources([
      ...freeResources,
      { name: resName.trim(), type: resType, freeSlots: sorted },
    ]);
    setResName("");
    setResSlots(["11-12"]);
  };

  const handleDeleteResource = (name: string) => {
    onSaveResources(freeResources.filter((r) => r.name !== name));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Manage Live Schedule &amp; Resources
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Edit, add, or remove real classes and free faculty/rooms. Changes persist automatically in your browser.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 transition"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-3 border-b border-slate-100 flex items-center justify-between gap-2">
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => setTab("classes")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border-b-2 transition ${
                tab === "classes"
                  ? "border-indigo-600 text-indigo-700"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <Calendar className="h-3.5 w-3.5" />
              Timetable Classes ({timetable.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("resources")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border-b-2 transition ${
                tab === "resources"
                  ? "border-indigo-600 text-indigo-700"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Free Resources ({freeResources.length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onResetBenchmark();
              onClose();
            }}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-indigo-700 pb-2 transition"
          >
            <RotateCcw className="h-3 w-3" />
            Reset to PDF Sample
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {tab === "classes" ? (
            <>
              <form
                onSubmit={handleAddClass}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
              >
                <div className="text-xs font-bold text-slate-800">
                  Add New Scheduled Class
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  <select
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900"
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
                    placeholder="Class (e.g. TY-A)"
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900"
                  />
                  <input
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Subject (e.g. OS)"
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900"
                  />
                  <input
                    required
                    value={faculty}
                    onChange={(e) => setFaculty(e.target.value)}
                    placeholder="Faculty (e.g. Patil)"
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900"
                  />
                  <input
                    required
                    value={room}
                    onChange={(e) => setRoom(e.target.value)}
                    placeholder="Room (e.g. 304)"
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900"
                  />
                </div>
                <div className="flex items-center justify-between pt-1">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isLab}
                      onChange={(e) => setIsLab(e.target.checked)}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    Lab session (requires a Lab room)
                  </label>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 transition"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Class
                  </button>
                </div>
              </form>

              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[10px] tracking-wider">
                    <tr>
                      <th className="px-3.5 py-2.5">Time</th>
                      <th className="px-3.5 py-2.5">Class</th>
                      <th className="px-3.5 py-2.5">Subject</th>
                      <th className="px-3.5 py-2.5">Faculty</th>
                      <th className="px-3.5 py-2.5">Room</th>
                      <th className="px-3.5 py-2.5 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {timetable.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50">
                        <td className="px-3.5 py-2.5 font-semibold text-slate-900">
                          {row.time}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-700">{row.className}</td>
                        <td className="px-3.5 py-2.5 text-slate-700">
                          {row.subject}
                          {row.isLab && (
                            <span className="ml-1.5 rounded bg-indigo-50 px-1.5 py-0.5 text-[9px] font-bold text-indigo-700 border border-indigo-200">
                              LAB
                            </span>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-700">{row.faculty}</td>
                        <td className="px-3.5 py-2.5 text-slate-700">{row.room}</td>
                        <td className="px-3.5 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteClass(row.id)}
                            className="inline-flex items-center justify-center rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition"
                            title="Delete class"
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
          ) : (
            <>
              <form
                onSubmit={handleAddResource}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
              >
                <div className="text-xs font-bold text-slate-800">
                  Add Free Faculty / Classroom / Lab
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    required
                    value={resName}
                    onChange={(e) => setResName(e.target.value)}
                    placeholder="Name (e.g. Sharma or Lab 3)"
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900"
                  />
                  <select
                    value={resType}
                    onChange={(e) => setResType(e.target.value as ResourceKind)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900"
                  >
                    <option value="faculty">Faculty</option>
                    <option value="classroom">Classroom</option>
                    <option value="lab">Lab</option>
                  </select>
                  <div className="flex items-center gap-1.5">
                    {ALL_TIME_SLOTS.map((slot) => {
                      const active = resSlots.includes(slot);
                      return (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => toggleSlot(slot)}
                          className={`flex-1 rounded-lg border py-2 text-[11px] font-semibold transition ${
                            active
                              ? "bg-emerald-100 border-emerald-300 text-emerald-800"
                              : "bg-white border-slate-200 text-slate-500 hover:bg-slate-100"
                          }`}
                        >
                          {slot}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={resSlots.length === 0}
                    className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 transition"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Resource
                  </button>
                </div>
              </form>

              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[10px] tracking-wider">
                    <tr>
                      <th className="px-3.5 py-2.5">Resource</th>
                      <th className="px-3.5 py-2.5">Type</th>
                      <th className="px-3.5 py-2.5">Free Periods</th>
                      <th className="px-3.5 py-2.5 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {freeResources.map((res) => (
                      <tr key={res.name} className="hover:bg-slate-50">
                        <td className="px-3.5 py-2.5 font-semibold text-slate-900">
                          {res.name}
                        </td>
                        <td className="px-3.5 py-2.5 capitalize text-slate-600">
                          {res.type}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-600">
                          {res.freeSlots.join(", ")}
                        </td>
                        <td className="px-3.5 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteResource(res.name)}
                            className="inline-flex items-center justify-center rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition"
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
        <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between">
          <span className="text-[11px] text-slate-500">
            Stored locally in browser (localStorage). Connect Supabase anytime for multi-user cloud sync.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 transition"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
