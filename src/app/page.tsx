"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Download,
  Mic,
  MicOff,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  Volume2,
  X,
  XCircle,
} from "lucide-react";
import { DataManagerModal } from "@/components/DataManagerModal";
import { SchedoraLogo } from "@/components/SchedoraLogo";
import {
  ALL_TIME_SLOTS,
  cloneInitialBranches,
  cloneInitialResources,
} from "@/lib/sampleData";
import { isSameRoom } from "@/lib/nlpParser";
import { applyRescheduleSuggestion, validateTimetable } from "@/lib/solver";
import type {
  BranchTimetable,
  FreeResource,
  RescheduleSuggestion,
  RescueResponse,
  TimetableEntry,
  UnavailabilityRecord,
} from "@/lib/types";

interface HistoryItem {
  id: string;
  branchName: string;
  userMessage: string;
  timestamp: string;
  response: RescueResponse;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  }
}

const STORAGE_KEY = "schedora_state_v2";

const QUICK_PROMPTS_BY_BRANCH: Record<string, string[]> = {
  cs: [
    "Patil sir is not available from 10 to 11",
    "Patil sir is on leave after 11",
    "Lab 2 PCs are down today",
    "Joshi is on leave today",
  ],
  it: [
    "Deshmukh is on leave from 10 to 11",
    "Kale sir won't be there at 11",
    "Lab 3 PCs are down today",
  ],
};

export default function SchedoraHomePage() {
  const [hydrated, setHydrated] = useState(false);

  // Branch-classified timetables (CS = Demo PDF data, IT = realistic branch sharing same pool)
  const [branches, setBranches] = useState<BranchTimetable[]>(() =>
    cloneInitialBranches()
  );
  const [activeBranchId, setActiveBranchId] = useState<string>("cs");

  // Single SHARED availability pool (teachers + subjects + rooms + labs) across ALL branches
  const [freeResources, setFreeResources] = useState<FreeResource[]>(() =>
    cloneInitialResources()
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
  const [usedLlmLast, setUsedLlmLast] = useState<boolean | null>(null);

  // Modal state
  const [showDataModal, setShowDataModal] = useState(false);
  const [modalInitialTab, setModalInitialTab] = useState<
    "timetable" | "availability"
  >("timetable");

  // Inline availability editor state (right inside the bottom table!)
  const [editingResourceName, setEditingResourceName] = useState<string | null>(
    null
  );
  const [editSubjectsText, setEditSubjectsText] = useState("");
  const [editFreeSlots, setEditFreeSlots] = useState<string[]>([]);

  // Voice input state
  const [isListening, setIsListening] = useState(false);
  const [voiceHint, setVoiceHint] = useState<string | null>(null);
  const [speechSupported, setSpeechSupported] = useState(true);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const baseInputBeforeVoiceRef = useRef("");

  // Load persisted state from localStorage
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          branches?: BranchTimetable[];
          activeBranchId?: string;
          freeResources?: FreeResource[];
          unavailabilities?: UnavailabilityRecord[];
          history?: HistoryItem[];
          latestNotice?: string;
        };
        if (Array.isArray(parsed.branches) && parsed.branches.length > 0) {
          setBranches(parsed.branches);
        }
        if (typeof parsed.activeBranchId === "string") {
          setActiveBranchId(parsed.activeBranchId);
        }
        if (Array.isArray(parsed.freeResources) && parsed.freeResources.length > 0) {
          setFreeResources(parsed.freeResources);
        }
        if (Array.isArray(parsed.unavailabilities)) {
          setUnavailabilities(parsed.unavailabilities);
        }
        if (Array.isArray(parsed.history)) {
          setHistory(parsed.history);
        }
        if (typeof parsed.latestNotice === "string") {
          setLatestNotice(parsed.latestNotice);
        }
      }
    } catch {
      // Ignore storage errors safely
    }

    const supported =
      typeof window !== "undefined" &&
      Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
    setSpeechSupported(supported);
    setHydrated(true);

    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  // Persist state in localStorage
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          branches,
          activeBranchId,
          freeResources,
          unavailabilities,
          history,
          latestNotice,
        })
      );
    } catch {
      // Ignore quota errors
    }
  }, [
    hydrated,
    branches,
    activeBranchId,
    freeResources,
    unavailabilities,
    history,
    latestNotice,
  ]);

  const activeBranch = useMemo(
    () => branches.find((b) => b.id === activeBranchId) ?? branches[0],
    [branches, activeBranchId]
  );

  const timetable = useMemo(
    () => activeBranch?.entries ?? [],
    [activeBranch]
  );

  const otherBranchEntries = useMemo(
    () =>
      branches
        .filter((b) => b.id !== activeBranch?.id)
        .flatMap((b) => b.entries),
    [branches, activeBranch]
  );

  const allCollegeEntries = useMemo(
    () => branches.flatMap((b) => b.entries),
    [branches]
  );

  const clashes = useMemo(
    () => validateTimetable(allCollegeEntries),
    [allCollegeEntries]
  );

  const totalClassesCount = allCollegeEntries.length;
  const updatedCount = useMemo(
    () =>
      timetable.filter(
        (r) => r.status === "updated" || r.status === "rescheduled"
      ).length,
    [timetable]
  );

  const updateBranchEntries = (branchId: string, nextEntries: TimetableEntry[]) => {
    setBranches((prev) =>
      prev.map((b) => (b.id === branchId ? { ...b, entries: nextEntries } : b))
    );
  };

  const handleCreateBranch = (name: string, shortCode: string) => {
    const id = `${shortCode.toLowerCase().replace(/[^a-z0-9]/g, "")}-${Date.now().toString(36).slice(-4)}`;
    const newBranch: BranchTimetable = {
      id,
      name,
      shortCode,
      description: "Custom branch timetable (shared pool)",
      isDemo: false,
      entries: [],
    };
    setBranches((prev) => [...prev, newBranch]);
    setActiveBranchId(id);
  };

  const handleReset = () => {
    recognitionRef.current?.stop();
    setIsListening(false);
    setBranches(cloneInitialBranches());
    setActiveBranchId("cs");
    setFreeResources(cloneInitialResources());
    setUnavailabilities([]);
    setPendingResource(null);
    setHistory([]);
    setLatestNotice("");
    setErrorMsg(null);
    setVoiceHint(null);
    setInput("");
    setUsedLlmLast(null);
    setEditingResourceName(null);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  // Inline edit handlers for Shared Availability table
  const startEditingResource = (res: FreeResource) => {
    setEditingResourceName(res.name);
    setEditSubjectsText((res.subjects ?? []).join(", "));
    setEditFreeSlots([...res.freeSlots]);
  };

  const toggleEditSlot = (slot: string) => {
    setEditFreeSlots((prev) =>
      prev.includes(slot) ? prev.filter((s) => s !== slot) : [...prev, slot]
    );
  };

  const saveEditedResource = (resName: string) => {
    const sortedSlots = [...ALL_TIME_SLOTS].filter((s) =>
      editFreeSlots.includes(s)
    );
    const parsedSubjects = editSubjectsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    setFreeResources((prev) =>
      prev.map((r) => {
        if (r.name !== resName) return r;
        return {
          ...r,
          freeSlots: sortedSlots,
          subjects: r.type === "faculty" ? parsedSubjects : r.subjects,
        };
      })
    );
    setEditingResourceName(null);
  };

  const deleteResource = (resName: string) => {
    setFreeResources((prev) => prev.filter((r) => r.name !== resName));
    if (editingResourceName === resName) {
      setEditingResourceName(null);
    }
  };

  // Voice input toggle (Web Speech API)
  const toggleVoiceInput = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      setVoiceHint(
        "Voice captured — review the text above and click Fix Timetable."
      );
      return;
    }

    const SpeechRecognitionCtor =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognitionCtor) {
      setSpeechSupported(false);
      setErrorMsg(
        "Voice input is not supported in this browser. Please use Chrome, Edge, or Safari."
      );
      return;
    }

    setErrorMsg(null);
    setVoiceHint(
      'Listening… try saying "Patil sir is not available from 10 to 11"'
    );
    baseInputBeforeVoiceRef.current = input.trim();

    const recognition = new SpeechRecognitionCtor();
    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = true;

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let interimTranscript = "";
      let finalTranscript = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          finalTranscript += result[0].transcript;
        } else {
          interimTranscript += result[0].transcript;
        }
      }
      const spoken = (finalTranscript || interimTranscript).trim();
      const prefix = baseInputBeforeVoiceRef.current;
      const merged = prefix ? `${prefix} ${spoken}` : spoken;
      setInput(merged);
      if (finalTranscript.trim()) {
        setVoiceHint(
          "Transcribed! Review or edit the text, then click Fix Timetable."
        );
      }
    };

    recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
      setIsListening(false);
      if (
        event.error === "not-allowed" ||
        event.error === "service-not-allowed"
      ) {
        setErrorMsg(
          "Microphone access was blocked. Please allow microphone permission in your browser bar."
        );
      } else if (event.error !== "aborted") {
        setErrorMsg(`Voice input stopped (${event.error}). Please try again.`);
      }
      setVoiceHint(null);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
      setErrorMsg("Could not start microphone. Please try again.");
    }
  };

  const submitMessage = async (textToSend?: string) => {
    const message = (textToSend ?? input).trim();
    if (!message || loading || !activeBranch) return;

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    }

    setLoading(true);
    setErrorMsg(null);
    setVoiceHint(null);
    if (!textToSend) setInput("");

    try {
      const res = await fetch("/api/rescue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          currentTimetable: timetable,
          otherBranchEntries,
          freeResources,
          unavailabilities,
          pendingResource,
        }),
      });

      if (!res.ok) {
        throw new Error("Server returned an error while resolving disruption.");
      }

      const data = (await res.json()) as RescueResponse;
      updateBranchEntries(activeBranch.id, data.updatedTimetable);
      setUnavailabilities(data.unavailabilities);
      setPendingResource(data.pendingResource ?? null);
      setUsedLlmLast(Boolean(data.usedLlm));
      if (data.studentNotice) {
        setLatestNotice(data.studentNotice);
      }

      setHistory((prev) => [
        {
          id: `${Date.now()}-${prev.length}`,
          branchName: activeBranch.shortCode,
          userMessage: message,
          timestamp: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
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
    if (!activeBranch) return;
    const { updatedTimetable, studentNotice } = applyRescheduleSuggestion(
      timetable,
      suggestion
    );
    updateBranchEntries(activeBranch.id, updatedTimetable);
    if (studentNotice) setLatestNotice(studentNotice);
  };

  const handleCopyNotice = async () => {
    if (!latestNotice) return;
    await navigator.clipboard.writeText(latestNotice);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadNotice = () => {
    if (!latestNotice) return;
    const blob = new Blob([latestNotice], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `schedora-${activeBranch?.shortCode.toLowerCase() ?? "class"}-notice.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  // Shows status across ALL branches in the shared pool
  const getResourceSlotBadge = (res: FreeResource, slot: string) => {
    const typeKey = res.type === "faculty" ? "faculty" : "room";
    const markedOut = unavailabilities.some(
      (u) =>
        u.resourceType === typeKey &&
        u.slots.includes(slot) &&
        (typeKey === "room"
          ? isSameRoom(u.resourceName, res.name)
          : u.resourceName.toLowerCase() === res.name.toLowerCase())
    );
    if (markedOut) {
      return {
        label: "Out",
        title: "Marked unavailable",
        cls: "bg-rose-100 text-rose-700 border-rose-200",
      };
    }

    // Check which branch currently uses this resource in this slot
    const busyBranch = branches.find((b) =>
      b.entries.some((row) => {
        if (row.time !== slot) return false;
        return res.type === "faculty"
          ? row.faculty.toLowerCase() === res.name.toLowerCase()
          : isSameRoom(row.room, res.name);
      })
    );
    if (busyBranch) {
      return {
        label: busyBranch.shortCode,
        title: `Assigned in ${busyBranch.name}`,
        cls: "bg-indigo-100 text-indigo-800 border-indigo-200",
      };
    }

    if (res.freeSlots.includes(slot)) {
      return {
        label: "Free",
        title: "Free across all branches",
        cls: "bg-emerald-100 text-emerald-700 border-emerald-200",
      };
    }

    return {
      label: "—",
      title: "Not listed as free",
      cls: "bg-slate-50 text-slate-400 border-slate-200/70",
    };
  };

  const quickPrompts =
    QUICK_PROMPTS_BY_BRANCH[activeBranch?.id ?? "cs"] ??
    QUICK_PROMPTS_BY_BRANCH.cs;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[68px] flex items-center justify-between gap-3">
          <SchedoraLogo size={40} subtitle="Smart College Timetable Recovery" />

          <div className="flex items-center gap-2">
            {clashes.length === 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200/90 px-3 py-1.5 text-xs font-semibold text-emerald-700 shadow-sm">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span className="hidden md:inline">0 Cross-Branch Clashes</span>
                <span className="md:hidden">Valid</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700">
                <AlertTriangle className="h-3.5 w-3.5" />
                {clashes.length} Clash{clashes.length > 1 ? "es" : ""}
              </span>
            )}

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition shadow-sm"
              title="Reset back to AIgnite 2026 demo sample data"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Reset Demo</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setModalInitialTab("timetable");
                setShowDataModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 px-3.5 py-1.5 text-xs font-bold text-white transition shadow-sm shadow-indigo-600/20"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add New Timetable</span>
            </button>
          </div>
        </div>

        {/* Branch Classification Strip (Right under header) */}
        <div className="border-t border-slate-100 bg-slate-50/70">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-500 mr-1.5 shrink-0">
                <Building2 className="h-3.5 w-3.5 text-indigo-500" />
                Branches:
              </span>
              {branches.map((branch) => {
                const isActive = branch.id === activeBranch?.id;
                return (
                  <button
                    key={branch.id}
                    type="button"
                    onClick={() => {
                      setActiveBranchId(branch.id);
                      setPendingResource(null);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                      isActive
                        ? "bg-white border-indigo-300 text-indigo-800 shadow-sm ring-1 ring-indigo-500/15"
                        : "bg-transparent border-transparent text-slate-600 hover:bg-white/70 hover:text-slate-900"
                    }`}
                  >
                    <span>{branch.name}</span>
                    {branch.isDemo && (
                      <span className="rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[9px] font-bold uppercase text-emerald-700">
                        Demo Data
                      </span>
                    )}
                    <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                      {branch.entries.length}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                setModalInitialTab("availability");
                setShowDataModal(true);
              }}
              className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-1 shrink-0"
            >
              <Users className="h-3.5 w-3.5" />
              Shared Availability ({freeResources.length})
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Compact KPI Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="rounded-2xl border border-slate-200/80 bg-white/95 p-4 shadow-sm">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium">All Branches Classes</span>
              <CalendarDays className="h-4 w-4 text-indigo-500" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-slate-900 tracking-tight">
                {totalClassesCount}
              </span>
              <span className="text-[11px] font-medium text-slate-500">
                across {branches.length} branches
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white/95 p-4 shadow-sm">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium">
                {activeBranch?.shortCode} Updated
              </span>
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-emerald-700 tracking-tight">
                {updatedCount}
              </span>
              <span className="text-[11px] font-medium text-slate-500">
                clash-free
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white/95 p-4 shadow-sm">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium">Shared Resource Pool</span>
              <Users className="h-4 w-4 text-violet-500" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-slate-900 tracking-tight">
                {freeResources.length}
              </span>
              <span className="text-[11px] font-medium text-slate-500">
                teachers &amp; rooms
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white/95 p-4 shadow-sm">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium">Parser Engine</span>
              <Sparkles className="h-4 w-4 text-amber-500" />
            </div>
            <div className="mt-2">
              <span className="text-sm font-bold text-slate-900">
                {usedLlmLast ? "LLM + Solver" : "Smart NLP + Solver"}
              </span>
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">
              Subject &amp; cross-branch verified
            </div>
          </div>
        </section>

        {/* Main 2-Column Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Active Branch Timetable + Shared Editable Availability Matrix */}
          <section className="lg:col-span-7 space-y-6">
            {/* Active Branch Timetable */}
            <div className="rounded-2xl border border-slate-200/90 bg-white shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-slate-50/90 to-white">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold text-slate-900">
                      {activeBranch?.name} Timetable
                    </h2>
                    <span className="rounded-md bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                      {activeBranch?.shortCode}
                    </span>
                    {activeBranch?.isDemo && (
                      <span className="rounded-md bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                        PDF Benchmark
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {activeBranch?.description ||
                      "Updates automatically with highlighted before/after diffs"}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setModalInitialTab("timetable");
                    setShowDataModal(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition"
                >
                  <Plus className="h-3 w-3" />
                  Add / Edit Classes
                </button>
              </div>

              {unavailabilities.length > 0 && (
                <div className="px-5 py-2 bg-amber-50/70 border-b border-amber-100 flex flex-wrap gap-1.5 items-center">
                  <span className="text-[10px] font-bold uppercase text-amber-800 mr-1">
                    Active Outages:
                  </span>
                  {unavailabilities.map((u, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center rounded-full bg-white border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-900"
                    >
                      {u.resourceName} ({u.slots.join(", ")})
                    </span>
                  ))}
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50/90 text-slate-500 text-[11px] uppercase tracking-wider border-b border-slate-200/80">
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
                    {timetable.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-4 py-10 text-center text-xs text-slate-400"
                        >
                          No classes added to {activeBranch?.name} yet. Click{" "}
                          <strong>Add / Edit Classes</strong> to build this timetable.
                        </td>
                      </tr>
                    ) : (
                      timetable.map((row) => {
                        const isUpdated =
                          row.status === "updated" || row.status === "rescheduled";
                        const isUnfixable = row.status === "unfixable";
                        const rowBg = isUpdated
                          ? "bg-emerald-50/60"
                          : isUnfixable
                          ? "bg-rose-50/70"
                          : "bg-white hover:bg-slate-50/70";

                        return (
                          <tr
                            key={row.id}
                            title={row.changeNote || "Unchanged"}
                            className={`${rowBg} transition-colors`}
                          >
                            <td className="px-4 py-3.5 font-semibold text-slate-900 whitespace-nowrap">
                              {row.originalTime && row.originalTime !== row.time ? (
                                <div className="flex flex-col">
                                  <span className="line-through text-[11px] font-normal text-slate-400">
                                    {row.originalTime}
                                  </span>
                                  <span className="text-emerald-700 font-bold">
                                    {row.time}
                                  </span>
                                </div>
                              ) : (
                                row.time
                              )}
                            </td>
                            <td className="px-4 py-3.5 font-semibold text-slate-800">
                              {row.className}
                            </td>
                            <td className="px-4 py-3.5 text-slate-700">
                              <span className="inline-flex items-center gap-1.5 font-medium">
                                {row.subject}
                                {row.isLab && (
                                  <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 border border-indigo-200">
                                    LAB
                                  </span>
                                )}
                              </span>
                            </td>
                            <td className="px-4 py-3.5">
                              {row.originalFaculty &&
                              row.originalFaculty !== row.faculty ? (
                                <div className="flex flex-col">
                                  <span className="line-through text-[11px] text-slate-400">
                                    {row.originalFaculty}
                                  </span>
                                  <span className="font-bold text-emerald-700">
                                    {row.faculty}
                                  </span>
                                </div>
                              ) : (
                                <span className="text-slate-700 font-medium">
                                  {row.faculty}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3.5">
                              {row.originalRoom && row.originalRoom !== row.room ? (
                                <div className="flex flex-col">
                                  <span className="line-through text-[11px] text-slate-400">
                                    {row.originalRoom}
                                  </span>
                                  <span className="font-bold text-emerald-700">
                                    {row.room}
                                  </span>
                                </div>
                              ) : (
                                <span className="text-slate-700 font-medium">
                                  {row.room}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3.5">
                              {row.status === "original" && (
                                <span className="inline-flex items-center rounded-full bg-slate-100 border border-slate-200/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                                  Scheduled
                                </span>
                              )}
                              {isUpdated && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                                  <CheckCircle2 className="h-3 w-3" />
                                  {row.status === "rescheduled"
                                    ? "Rescheduled"
                                    : "Updated"}
                                </span>
                              )}
                              {isUnfixable && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 border border-rose-200 px-2.5 py-0.5 text-[11px] font-semibold text-rose-800">
                                  <XCircle className="h-3 w-3" />
                                  No Slot Fix
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* SHARED Editable Availability & Subjects Matrix */}
            <div className="rounded-2xl border border-slate-200/90 bg-white shadow-sm overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-slate-50/90 to-white">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Shared Teacher &amp; Room Availability
                  </h2>
                  <p className="text-xs text-slate-500">
                    Same pool for{" "}
                    <strong className="text-slate-700">
                      {branches.map((b) => b.shortCode).join(" & ")}
                    </strong>{" "}
                    • Click <strong>Edit</strong> to update slots or teacher subjects
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setModalInitialTab("availability");
                    setShowDataModal(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 border border-indigo-200 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 transition"
                >
                  <Plus className="h-3 w-3" />
                  Add Teacher / Room
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 text-[10px] uppercase tracking-wider border-b border-slate-200/80">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Resource &amp; Subjects</th>
                      <th className="px-3 py-2.5 font-semibold">Type</th>
                      {ALL_TIME_SLOTS.map((slot) => (
                        <th key={slot} className="px-2.5 py-2.5 font-semibold text-center">
                          {slot}
                        </th>
                      ))}
                      <th className="px-4 py-2.5 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {freeResources.map((res) => {
                      const isEditing = editingResourceName === res.name;
                      return (
                        <tr
                          key={res.name}
                          className={
                            isEditing ? "bg-indigo-50/40" : "hover:bg-slate-50/60"
                          }
                        >
                          <td className="px-4 py-2.5">
                            <div className="font-semibold text-slate-900">
                              {res.name}
                            </div>
                            {res.type === "faculty" && (
                              isEditing ? (
                                <input
                                  value={editSubjectsText}
                                  onChange={(e) => setEditSubjectsText(e.target.value)}
                                  placeholder="e.g. DSA, Maths"
                                  className="mt-1 w-full max-w-[190px] rounded border border-indigo-300 bg-white px-2 py-0.5 text-[11px] text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                />
                              ) : (
                                <div className="flex flex-wrap gap-1 mt-1">
                                  {res.subjects && res.subjects.length > 0 ? (
                                    res.subjects.map((subj) => (
                                      <span
                                        key={subj}
                                        className="rounded bg-indigo-50/80 border border-indigo-200/70 px-1.5 py-0.5 text-[10px] font-medium text-indigo-700"
                                      >
                                        {subj}
                                      </span>
                                    ))
                                  ) : (
                                    <span className="text-[10px] text-slate-400 italic">
                                      No subjects set
                                    </span>
                                  )}
                                </div>
                              )
                            )}
                          </td>

                          <td className="px-3 py-2.5">
                            <span className="capitalize text-[10px] rounded-md bg-slate-100 border border-slate-200/70 px-2 py-0.5 text-slate-600 font-semibold">
                              {res.type}
                            </span>
                          </td>

                          {ALL_TIME_SLOTS.map((slot) => {
                            if (isEditing) {
                              const active = editFreeSlots.includes(slot);
                              return (
                                <td key={slot} className="px-2 py-2.5 text-center">
                                  <button
                                    type="button"
                                    onClick={() => toggleEditSlot(slot)}
                                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold transition ${
                                      active
                                        ? "bg-emerald-100 border-emerald-400 text-emerald-800"
                                        : "bg-white border-slate-300 text-slate-400 hover:bg-slate-100"
                                    }`}
                                  >
                                    {active ? "Free" : "Off"}
                                  </button>
                                </td>
                              );
                            }

                            const badge = getResourceSlotBadge(res, slot);
                            return (
                              <td key={slot} className="px-2.5 py-2.5 text-center">
                                <span
                                  title={badge.title}
                                  className={`inline-block min-w-[44px] rounded-full border px-2 py-0.5 text-[10px] font-bold ${badge.cls}`}
                                >
                                  {badge.label}
                                </span>
                              </td>
                            );
                          })}

                          <td className="px-4 py-2.5 text-right whitespace-nowrap">
                            {isEditing ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => saveEditedResource(res.name)}
                                  className="inline-flex items-center gap-1 rounded-md bg-emerald-600 hover:bg-emerald-700 px-2 py-1 text-[10px] font-bold text-white transition"
                                >
                                  <Save className="h-3 w-3" />
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingResourceName(null)}
                                  className="rounded-md border border-slate-200 bg-white hover:bg-slate-100 p-1 text-slate-500"
                                  title="Cancel"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteResource(res.name)}
                                  className="rounded-md border border-rose-200 bg-rose-50 hover:bg-rose-100 p-1 text-rose-600"
                                  title="Delete resource"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => startEditingResource(res)}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 px-2 py-1 text-[11px] font-semibold text-slate-600 transition"
                              >
                                <Pencil className="h-3 w-3" />
                                Edit
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* Right Column: Voice/Text Disruption Console, Notice & Log */}
          <section className="lg:col-span-5 space-y-6">
            {/* Input Card with Voice Mic */}
            <div className="rounded-2xl border border-indigo-200/80 bg-white shadow-md shadow-indigo-950/5 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 bg-gradient-to-r from-indigo-950 via-indigo-900 to-violet-900 text-white flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-lg bg-white/15 flex items-center justify-center">
                    <Sparkles className="h-4 w-4 text-emerald-300" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold leading-tight">
                      Report Disruption ({activeBranch?.shortCode})
                    </h2>
                    <p className="text-[11px] text-indigo-200">
                      Type or tap mic to speak naturally
                    </p>
                  </div>
                </div>
                {isListening && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/90 px-2.5 py-0.5 text-[10px] font-bold text-white">
                    <Volume2 className="h-3 w-3 animate-pulse" />
                    Listening
                  </span>
                )}
              </div>

              <div className="p-5 space-y-4">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    submitMessage();
                  }}
                  className="space-y-3"
                >
                  <div className="relative">
                    <textarea
                      rows={3}
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      placeholder='Type or speak: "Patil sir is not available from 10 to 11"'
                      className={`w-full rounded-xl border px-3.5 py-3 pr-14 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition resize-none ${
                        isListening
                          ? "border-rose-400 bg-rose-50/30 focus:ring-rose-500/20"
                          : "border-slate-300 bg-slate-50/40 focus:border-indigo-500 focus:bg-white focus:ring-indigo-500/20"
                      }`}
                    />

                    {/* Mic Voice Input Button */}
                    <button
                      type="button"
                      onClick={toggleVoiceInput}
                      disabled={loading}
                      title={
                        !speechSupported
                          ? "Voice input not supported in this browser"
                          : isListening
                          ? "Stop listening"
                          : "Speak disruption (voice-to-text)"
                      }
                      aria-label={
                        isListening ? "Stop voice input" : "Start voice input"
                      }
                      className={`absolute right-2.5 top-2.5 h-9 w-9 rounded-xl flex items-center justify-center transition ${
                        isListening
                          ? "bg-rose-600 text-white mic-recording hover:bg-rose-700"
                          : "bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm"
                      } disabled:opacity-50`}
                    >
                      {isListening ? (
                        <MicOff className="h-4 w-4" />
                      ) : (
                        <Mic className="h-4 w-4" />
                      )}
                    </button>
                  </div>

                  {voiceHint && (
                    <div className="rounded-lg bg-indigo-50 border border-indigo-200/70 px-3 py-2 text-[11px] font-medium text-indigo-800 flex items-center gap-2">
                      <Mic className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
                      <span>{voiceHint}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500">
                      {pendingResource
                        ? `Clarifying time for: ${pendingResource.name}`
                        : "Review text before clicking Fix"}
                    </span>

                    <button
                      type="submit"
                      disabled={loading || !input.trim()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-45 transition shadow-md shadow-indigo-600/20"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {loading ? "Resolving..." : "Fix Timetable"}
                    </button>
                  </div>
                </form>

                {/* Quick Test Chips */}
                <div className="pt-3 border-t border-slate-100">
                  <p className="text-[11px] font-semibold text-slate-500 mb-2">
                    Quick prompts for {activeBranch?.name}:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {quickPrompts.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => setInput(prompt)}
                        disabled={loading}
                        className="rounded-full border border-slate-200 bg-slate-50 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>

                {errorMsg && (
                  <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-medium text-rose-700">
                    {errorMsg}
                  </div>
                )}
              </div>
            </div>

            {/* Student Notice Card */}
            {latestNotice && (
              <div className="rounded-2xl border border-emerald-200/90 bg-white shadow-sm overflow-hidden">
                <div className="px-5 py-3 border-b border-emerald-100 bg-emerald-50/70 flex items-center justify-between gap-2">
                  <h2 className="text-xs font-bold text-emerald-950">
                    Student Group Notice (WhatsApp-Ready)
                  </h2>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleCopyNotice}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white hover:bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 transition"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-600" />
                          Copied
                        </>
                      ) : (
                        <>
                          <ClipboardCopy className="h-3 w-3" />
                          Copy
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadNotice}
                      className="inline-flex items-center justify-center rounded-lg border border-emerald-200 bg-white hover:bg-emerald-50 p-1.5 text-emerald-800 transition"
                      title="Download notice as .txt"
                    >
                      <Download className="h-3 w-3" />
                    </button>
                  </div>
                </div>
                <pre className="p-4 whitespace-pre-wrap text-xs text-slate-800 font-sans leading-relaxed">
                  {latestNotice}
                </pre>
              </div>
            )}

            {/* Resolution Log */}
            {history.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1">
                  Resolution Log ({history.length})
                </h2>
                {history.map((item) => {
                  const { response } = item;
                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-slate-200/90 bg-white shadow-sm p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="rounded bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 text-[9px] font-bold text-indigo-700">
                              {item.branchName}
                            </span>
                            <p className="text-xs font-semibold text-slate-800">
                              &ldquo;{item.userMessage}&rdquo;
                            </p>
                          </div>
                          <p className="text-[10px] text-slate-400 mt-0.5">
                            {item.timestamp} •{" "}
                            {response.usedLlm ? "LLM + Solver" : "Smart NLP + Solver"}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${
                            response.status === "resolved"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : response.status === "needs_clarification"
                              ? "bg-amber-50 text-amber-700 border-amber-200"
                              : "bg-rose-50 text-rose-700 border-rose-200"
                          }`}
                        >
                          {response.status === "resolved"
                            ? "Resolved"
                            : response.status === "needs_clarification"
                            ? "Clarification"
                            : response.status === "partial"
                            ? "Partial Fix"
                            : "No In-Slot Fix"}
                        </span>
                      </div>

                      <p className="text-xs text-slate-700 leading-relaxed">
                        {response.message}
                      </p>

                      {response.actions.length > 0 && (
                        <div className="space-y-2 pt-1">
                          {response.actions.map((action, i) => (
                            <div
                              key={i}
                              className={`rounded-xl border p-3 text-xs space-y-1.5 ${
                                action.outcome === "unfixable"
                                  ? "bg-rose-50/70 border-rose-200 text-rose-900"
                                  : "bg-emerald-50/60 border-emerald-200 text-emerald-950"
                              }`}
                            >
                              <div className="font-bold">
                                {action.className} • {action.subject} ({action.time})
                              </div>
                              <div className="font-medium">
                                {action.changeSummary}
                              </div>
                              <div className="text-[11px] opacity-85">
                                Reason: {action.reason}
                              </div>

                              {action.rescheduleSuggestion && (
                                <div className="pt-2 flex items-center justify-between gap-2 border-t border-rose-200/70 mt-1.5">
                                  <span className="text-[11px] font-medium text-slate-700 inline-flex items-center gap-1 flex-wrap">
                                    Alternate slot
                                    <ArrowRight className="h-3 w-3 text-indigo-600" />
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
                                    className="shrink-0 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700 transition"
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
        </div>
      </main>

      {/* Add New Timetable & Shared Availability Modal */}
      <DataManagerModal
        isOpen={showDataModal}
        initialTab={modalInitialTab}
        onClose={() => setShowDataModal(false)}
        branches={branches}
        activeBranchId={activeBranch?.id ?? "cs"}
        freeResources={freeResources}
        onSelectBranch={(id) => {
          setActiveBranchId(id);
          setPendingResource(null);
        }}
        onUpdateBranchEntries={updateBranchEntries}
        onCreateBranch={handleCreateBranch}
        onSaveResources={(next) => setFreeResources(next)}
        onResetBenchmark={handleReset}
      />
    </div>
  );
}
