"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardCopy,
  Check,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import {
  cloneInitialTimetable,
  INITIAL_FREE_RESOURCES,
} from "@/lib/sampleData";
import { applyRescheduleSuggestion, validateTimetable } from "@/lib/solver";
import {
  RescheduleSuggestion,
  RescueResponse,
  TimetableEntry,
  UnavailabilityRecord,
} from "@/lib/types";

interface HistoryItem {
  id: string;
  userMessage: string;
  response: RescueResponse;
}

const QUICK_PROMPTS = [
  "Patil sir is on leave after 11",
  "Lab 2 PCs are down today",
  "Joshi is on leave today",
  "Patil sir won't be there post 11",
];

export default function HomePage() {
  const [timetable, setTimetable] = useState<TimetableEntry[]>(() =>
    cloneInitialTimetable()
  );
  const [unavailabilities, setUnavailabilities] = useState<UnavailabilityRecord[]>(
    []
  );
  const [pendingResource, setPendingResource] = useState<{
    name: string;
    type: "faculty" | "room";
  } | null>(null);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [latestNotice, setLatestNotice] = useState("");
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const clashes = useMemo(() => validateTimetable(timetable), [timetable]);

  const handleReset = () => {
    setTimetable(cloneInitialTimetable());
    setUnavailabilities([]);
    setPendingResource(null);
    setHistory([]);
    setLatestNotice("");
    setErrorMsg(null);
    setInput("");
  };

  const submitMessage = async (textToSend?: string) => {
    const message = (textToSend ?? input).trim();
    if (!message || loading) return;

    setLoading(true);
    setErrorMsg(null);
    if (!textToSend) setInput("");

    try {
      const res = await fetch("/api/rescue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          currentTimetable: timetable,
          freeResources: INITIAL_FREE_RESOURCES,
          unavailabilities,
          pendingResource,
        }),
      });

      if (!res.ok) {
        throw new Error("Server returned an error while resolving disruption.");
      }

      const data = (await res.json()) as RescueResponse;
      setTimetable(data.updatedTimetable);
      setUnavailabilities(data.unavailabilities);
      setPendingResource(data.pendingResource ?? null);
      if (data.studentNotice) {
        setLatestNotice(data.studentNotice);
      }

      setHistory((prev) => [
        {
          id: `${Date.now()}-${prev.length}`,
          userMessage: message,
          response: data,
        },
        ...prev,
      ]);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleApplyReschedule = (suggestion: RescheduleSuggestion) => {
    const { updatedTimetable, studentNotice } = applyRescheduleSuggestion(
      timetable,
      suggestion
    );
    setTimetable(updatedTimetable);
    if (studentNotice) setLatestNotice(studentNotice);
  };

  const handleCopyNotice = async () => {
    if (!latestNotice) return;
    await navigator.clipboard.writeText(latestNotice);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Bar */}
      <header className="border-b border-slate-200 bg-white sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-sm">
              <CalendarClock className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 leading-tight">
                ClassRescue
              </h1>
              <p className="text-xs text-slate-500">
                AI-Powered Timetable Recovery &amp; Clash-Free Scheduler
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {clashes.length === 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-medium text-emerald-700">
                <ShieldCheck className="h-4 w-4" />
                0 Clashes Verified
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 border border-rose-200 px-3 py-1 text-xs font-medium text-rose-700">
                <AlertTriangle className="h-4 w-4" />
                {clashes.length} Clash{clashes.length > 1 ? "es" : ""} Detected
              </span>
            )}

            <button
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Reset Sample Data
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Live Timetable & Free Resources */}
        <section className="lg:col-span-7 space-y-6">
          {/* Today's Timetable */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Today&apos;s Timetable
                </h2>
                <p className="text-xs text-slate-500">
                  Updates automatically when disruptions are resolved
                </p>
              </div>
              {unavailabilities.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {unavailabilities.map((u, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-medium text-amber-800"
                    >
                      Unavailable: {u.resourceName} ({u.slots.join(", ")})
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Time</th>
                    <th className="px-4 py-3 font-semibold">Class</th>
                    <th className="px-4 py-3 font-semibold">Subject</th>
                    <th className="px-4 py-3 font-semibold">Faculty</th>
                    <th className="px-4 py-3 font-semibold">Room</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {timetable.map((row) => {
                    const rowBg =
                      row.status === "updated" || row.status === "rescheduled"
                        ? "bg-emerald-50/60"
                        : row.status === "unfixable"
                        ? "bg-rose-50/70"
                        : "bg-white";

                    return (
                      <tr key={row.id} className={`${rowBg} transition-colors`}>
                        <td className="px-4 py-3.5 font-medium text-slate-900 whitespace-nowrap">
                          {row.originalTime && row.originalTime !== row.time ? (
                            <div className="flex flex-col">
                              <span className="line-through text-xs text-slate-400">
                                {row.originalTime}
                              </span>
                              <span className="text-emerald-700 font-semibold">
                                {row.time}
                              </span>
                            </div>
                          ) : (
                            row.time
                          )}
                        </td>
                        <td className="px-4 py-3.5 font-medium text-slate-800">
                          {row.className}
                        </td>
                        <td className="px-4 py-3.5 text-slate-700">
                          <span className="inline-flex items-center gap-1.5">
                            {row.subject}
                            {row.isLab && (
                              <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 border border-indigo-200">
                                LAB
                              </span>
                            )}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          {row.originalFaculty &&
                          row.originalFaculty !== row.faculty ? (
                            <div className="flex flex-col">
                              <span className="line-through text-xs text-slate-400">
                                {row.originalFaculty}
                              </span>
                              <span className="font-semibold text-emerald-700">
                                {row.faculty}
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-700">{row.faculty}</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          {row.originalRoom && row.originalRoom !== row.room ? (
                            <div className="flex flex-col">
                              <span className="line-through text-xs text-slate-400">
                                {row.originalRoom}
                              </span>
                              <span className="font-semibold text-emerald-700">
                                {row.room}
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-700">{row.room}</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          {row.status === "original" && (
                            <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                              Scheduled
                            </span>
                          )}
                          {(row.status === "updated" ||
                            row.status === "rescheduled") && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {row.status === "rescheduled"
                                ? "Rescheduled"
                                : "Updated"}
                            </span>
                          )}
                          {row.status === "unfixable" && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                              <XCircle className="h-3.5 w-3.5" />
                              No Slot Fix
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Available Free Resources */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100">
              <h2 className="text-sm font-semibold text-slate-900">
                Available Free Resources (Base Pool)
              </h2>
              <p className="text-xs text-slate-500">
                Solver checks these free periods and current assignments before suggesting any replacement
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Resource</th>
                    <th className="px-4 py-2.5 font-semibold">Type</th>
                    <th className="px-4 py-2.5 font-semibold">Free Periods</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {INITIAL_FREE_RESOURCES.map((res) => (
                    <tr key={res.name}>
                      <td className="px-4 py-2.5 font-medium text-slate-800">
                        {res.name}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="capitalize text-xs rounded bg-slate-100 px-2 py-0.5 text-slate-700 font-medium">
                          {res.type}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-slate-600">
                        {res.freeSlots.join(", ")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Right Column: Coordinator Input, AI Analysis, Student Notice */}
        <section className="lg:col-span-5 space-y-6">
          {/* Input Card */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-indigo-600" />
              <h2 className="text-base font-semibold text-slate-900">
                Report a Disruption
              </h2>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitMessage();
              }}
              className="space-y-3"
            >
              <textarea
                rows={3}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder='e.g. "Patil sir is on leave after 11" or "Lab 2 PCs are down today"'
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500">
                  {pendingResource
                    ? `Clarifying time for: ${pendingResource.name}`
                    : "Everyday language supported"}
                </span>
                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50 transition"
                >
                  <Send className="h-4 w-4" />
                  {loading ? "Resolving..." : "Fix Timetable"}
                </button>
              </div>
            </form>

            {/* Quick Test Chips */}
            <div className="pt-2 border-t border-slate-100">
              <p className="text-[11px] font-medium text-slate-500 mb-2">
                Try sample scenarios:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => submitMessage(prompt)}
                    disabled={loading}
                    className="rounded-full border border-slate-200 bg-slate-50 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 px-2.5 py-1 text-xs text-slate-700 transition"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
                {errorMsg}
              </div>
            )}
          </div>

          {/* Student Notice Card */}
          {latestNotice && (
            <div className="bg-white rounded-xl border border-indigo-200 shadow-sm p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">
                  Student Group Notice
                </h2>
                <button
                  type="button"
                  onClick={handleCopyNotice}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 transition"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <ClipboardCopy className="h-3.5 w-3.5" />
                      Copy Notice
                    </>
                  )}
                </button>
              </div>
              <pre className="whitespace-pre-wrap rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-800 font-sans leading-relaxed">
                {latestNotice}
              </pre>
            </div>
          )}

          {/* Resolution Log */}
          {history.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-slate-900 px-1">
                Resolution Log
              </h2>
              {history.map((item) => {
                const { response } = item;
                return (
                  <div
                    key={item.id}
                    className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-medium text-slate-500">
                        &ldquo;{item.userMessage}&rdquo;
                      </p>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          response.status === "resolved"
                            ? "bg-emerald-100 text-emerald-800"
                            : response.status === "needs_clarification"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {response.status === "resolved"
                          ? "Resolved"
                          : response.status === "needs_clarification"
                          ? "Clarification Needed"
                          : response.status === "partial"
                          ? "Partial Fix"
                          : "No In-Slot Fix"}
                      </span>
                    </div>

                    <p className="text-sm text-slate-800 font-medium">
                      {response.message}
                    </p>

                    {response.actions.length > 0 && (
                      <div className="space-y-2 pt-1">
                        {response.actions.map((action, i) => (
                          <div
                            key={i}
                            className={`rounded-lg border p-3 text-xs space-y-1.5 ${
                              action.outcome === "unfixable"
                                ? "bg-rose-50/70 border-rose-200 text-rose-900"
                                : "bg-emerald-50/60 border-emerald-200 text-emerald-900"
                            }`}
                          >
                            <div className="font-semibold">
                              {action.className} • {action.subject} ({action.time})
                            </div>
                            <div>{action.changeSummary}</div>
                            <div className="text-[11px] opacity-85">
                              Reason: {action.reason}
                            </div>

                            {action.rescheduleSuggestion && (
                              <div className="pt-1.5 flex items-center justify-between gap-2 border-t border-rose-200/70 mt-1.5">
                                <span className="text-[11px] font-medium text-slate-700">
                                  Alternate slot available:{" "}
                                  <strong>
                                    {action.rescheduleSuggestion.newTime}
                                  </strong>{" "}
                                  in{" "}
                                  <strong>
                                    {action.rescheduleSuggestion.newRoom}
                                  </strong>
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleApplyReschedule(
                                      action.rescheduleSuggestion!
                                    )
                                  }
                                  className="shrink-0 rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-indigo-700 transition"
                                >
                                  Move to {action.rescheduleSuggestion.newTime}
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
