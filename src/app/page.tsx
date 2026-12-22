"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  GitBranch,
  GripVertical,
  History,
  LayoutGrid,
  Moon,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Smartphone,
  Sun,
  Table2,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { CausalFlowGraph } from "@/components/CausalFlowGraph";
import { CommandDock } from "@/components/CommandDock";
import { DataManagerModal } from "@/components/DataManagerModal";
import { SchedoraLogo } from "@/components/SchedoraLogo";
import { StudentPhonePreview } from "@/components/StudentPhonePreview";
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
  solveMs: number;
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
const THEME_KEY = "schedora_theme";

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

type StageView = "matrix" | "table" | "graph";
type InspectorTab = "phone" | "log" | "audit";

export default function SchedoraStudio() {
  const [hydrated, setHydrated] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  // Stage & Inspector views
  const [stageView, setStageView] = useState<StageView>("matrix");
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("phone");
  const [showDiffs, setShowDiffs] = useState(true);

  // Hover spotlight (dim unrelated lectures when hovering a faculty/room)
  const [spotlightToken, setSpotlightToken] = useState<string | null>(null);

  // Drag-to-disrupt chip state
  const [dragChipKind, setDragChipKind] = useState<"faculty" | "room" | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  // Branch timetables + shared pool
  const [branches, setBranches] = useState<BranchTimetable[]>(() =>
    cloneInitialBranches()
  );
  const [activeBranchId, setActiveBranchId] = useState<string>("cs");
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

  // Command bar / solver state
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [solverStep, setSolverStep] = useState<string | null>(null);
  const [lastSolveMs, setLastSolveMs] = useState<number | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [latestNotice, setLatestNotice] = useState("");
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [usedLlmLast, setUsedLlmLast] = useState<boolean | null>(null);

  // Data modal
  const [showDataModal, setShowDataModal] = useState(false);
  const [modalInitialTab, setModalInitialTab] = useState<
    "timetable" | "availability"
  >("timetable");

  // Inline availability editor
  const [editingResourceName, setEditingResourceName] = useState<string | null>(
    null
  );
  const [editSubjectsText, setEditSubjectsText] = useState("");
  const [editFreeSlots, setEditFreeSlots] = useState<string[]>([]);

  // Voice input
  const [isListening, setIsListening] = useState(false);
  const [voiceHint, setVoiceHint] = useState<string | null>(null);
  const [speechSupported, setSpeechSupported] = useState(true);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const baseInputBeforeVoiceRef = useRef("");

  // Hydrate persisted state & theme
  useEffect(() => {
    try {
      const savedTheme = window.localStorage.getItem(THEME_KEY);
      if (savedTheme === "light" || savedTheme === "dark") {
        setTheme(savedTheme);
        document.documentElement.setAttribute("data-theme", savedTheme);
      }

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
      // Safe fallback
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

  // Save state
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

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    try {
      window.localStorage.setItem(THEME_KEY, next);
    } catch {
      // Ignore
    }
  };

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

  // Live 6-rule audit summary for the Audit Inspector tab
  const auditChecks = useMemo(() => {
    const facultyClashes = clashes.filter((c) => c.kind === "faculty");
    const classClashes = clashes.filter((c) => c.kind === "class");
    const roomClashes = clashes.filter((c) => c.kind === "room");
    const labViolations = allCollegeEntries.filter((e) => {
      if (!e.isLab) return false;
      const roomMeta = freeResources.find(
        (r) => r.type !== "faculty" && isSameRoom(r.name, e.room)
      );
      if (roomMeta) return roomMeta.type !== "lab";
      return !/\blab\b/i.test(e.room);
    });
    const branchClashes = clashes.filter((c) => {
      const involvedBranches = new Set(
        c.entryIds.map(
          (id) => branches.find((b) => b.entries.some((e) => e.id === id))?.id
        )
      );
      return involvedBranches.size > 1;
    });
    const unfixableSlots = allCollegeEntries.filter((e) => e.status === "unfixable");

    return [
      {
        label: "No teacher double-booked",
        ok: facultyClashes.length === 0,
        detail:
          facultyClashes.length === 0
            ? "Verified across all time slots."
            : facultyClashes.map((c) => c.message).join("; "),
      },
      {
        label: "No class/batch double-booked",
        ok: classClashes.length === 0,
        detail:
          classClashes.length === 0
            ? "Every batch attends at most 1 lecture per slot."
            : classClashes.map((c) => c.message).join("; "),
      },
      {
        label: "No room double-booked",
        ok: roomClashes.length === 0,
        detail:
          roomClashes.length === 0
            ? "No conflicting room or lab bookings."
            : roomClashes.map((c) => c.message).join("; "),
      },
      {
        label: "Cross-branch safety (CS / IT)",
        ok: branchClashes.length === 0,
        detail:
          branchClashes.length === 0
            ? `Shared pool verified across ${branches.length} branches.`
            : `${branchClashes.length} cross-branch conflict(s) found.`,
      },
      {
        label: "Lab sessions use compatible labs",
        ok: labViolations.length === 0,
        detail:
          labViolations.length === 0
            ? "No lab placed in an ordinary classroom."
            : labViolations.map((e) => `${e.className} ${e.subject} in ${e.room}`).join(", "),
      },
      {
        label: "No unresolved slot pending",
        ok: unfixableSlots.length === 0,
        detail:
          unfixableSlots.length === 0
            ? "All scheduled classes currently have valid assignments."
            : `${unfixableSlots.map((e) => `${e.className} ${e.subject} (${e.time})`).join(", ")} awaiting action.`,
      },
    ];
  }, [clashes, allCollegeEntries, freeResources, branches]);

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
    const id = `${shortCode
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")}-${Date.now().toString(36).slice(-4)}`;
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
    setLastSolveMs(null);
    setEditingResourceName(null);
    setSpotlightToken(null);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  // Inline shared availability editing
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

  // Voice input
  const toggleVoiceInput = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      setVoiceHint("Voice captured — review text and press Enter or Fix Timetable.");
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
    setVoiceHint('Listening… try "Patil sir is not available from 10 to 11"');
    baseInputBeforeVoiceRef.current = input.trim();

    const recognition = new SpeechRecognitionCtor();
    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = true;

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let interim = "";
      let finalTxt = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        if (res.isFinal) finalTxt += res[0].transcript;
        else interim += res[0].transcript;
      }
      const spoken = (finalTxt || interim).trim();
      const prefix = baseInputBeforeVoiceRef.current;
      setInput(prefix ? `${prefix} ${spoken}` : spoken);
      if (finalTxt.trim()) {
        setVoiceHint("Transcribed! Review or edit, then click Fix Timetable.");
      }
    };

    recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
      setIsListening(false);
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setErrorMsg("Microphone permission blocked in browser settings.");
      } else if (event.error !== "aborted") {
        setErrorMsg(`Voice input stopped (${event.error}). Try again.`);
      }
      setVoiceHint(null);
    };

    recognition.onend = () => setIsListening(false);

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
      setErrorMsg("Could not start microphone.");
    }
  };

  // Run solver with crisp step-by-step visual ticker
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

    const startedAt = performance.now();
    setSolverStep("Parsing disruption command…");
    const t1 = setTimeout(
      () => setSolverStep(`Scanning ${branches.map((b) => b.shortCode).join(" & ")} shared pool…`),
      150
    );
    const t2 = setTimeout(
      () => setSolverStep("Verifying clashes & lab constraints…"),
      310
    );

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
      const elapsed = Math.max(1, Math.round(performance.now() - startedAt));

      setTimetableAndCommit(activeBranch.id, data, message, elapsed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      clearTimeout(t1);
      clearTimeout(t2);
      setSolverStep(null);
      setLoading(false);
    }
  };

  const setTimetableAndCommit = (
    branchId: string,
    data: RescueResponse,
    message: string,
    elapsed: number
  ) => {
    updateBranchEntries(branchId, data.updatedTimetable);
    setUnavailabilities(data.unavailabilities);
    setPendingResource(data.pendingResource ?? null);
    setUsedLlmLast(Boolean(data.usedLlm));
    setLastSolveMs(elapsed);
    if (data.studentNotice) {
      setLatestNotice(data.studentNotice);
      setInspectorTab("phone");
    } else {
      setInspectorTab("log");
    }

    const branchObj = branches.find((b) => b.id === branchId);
    setHistory((prev) => [
      {
        id: `${Date.now()}-${prev.length}`,
        branchName: branchObj?.shortCode ?? branchId.toUpperCase(),
        userMessage: message,
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        solveMs: elapsed,
        response: data,
      },
      ...prev,
    ]);
  };

  // Drag-to-disrupt handler: drop a chip straight onto any class card!
  const handleDropOnCard = (entry: TimetableEntry) => {
    setDragOverId(null);
    if (!dragChipKind) return;
    const range = entry.time.replace("-", " to ");
    const msg =
      dragChipKind === "faculty"
        ? `${entry.faculty} is not available from ${range}`
        : `${entry.room} is down from ${range}`;
    setDragChipKind(null);
    submitMessage(msg);
  };

  const handleApplyReschedule = (suggestion: RescheduleSuggestion) => {
    if (!activeBranch) return;
    const { updatedTimetable, studentNotice } = applyRescheduleSuggestion(
      timetable,
      suggestion
    );
    updateBranchEntries(activeBranch.id, updatedTimetable);
    if (studentNotice) {
      setLatestNotice(studentNotice);
      setInspectorTab("phone");
    }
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
        label: "OUT",
        title: "Marked unavailable",
        cls: "bg-[var(--bad-soft)] text-[var(--bad)] border-[var(--bad-border)]",
      };
    }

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
        cls: "bg-[var(--info-soft)] text-[var(--info)] border-[var(--info-border)]",
      };
    }

    if (res.freeSlots.includes(slot)) {
      return {
        label: "FREE",
        title: "Free across all branches",
        cls: "bg-[var(--ok-soft)] text-[var(--ok)] border-[var(--ok-border)]",
      };
    }

    return {
      label: "—",
      title: "Not listed as free",
      cls: "bg-transparent text-[var(--fg-muted)] border-[var(--border)]",
    };
  };

  const quickPrompts =
    QUICK_PROMPTS_BY_BRANCH[activeBranch?.id ?? "cs"] ??
    QUICK_PROMPTS_BY_BRANCH.cs;

  const isHighlighted = (row: TimetableEntry) => {
    if (!spotlightToken) return true;
    return (
      row.faculty.toLowerCase() === spotlightToken.toLowerCase() ||
      isSameRoom(row.room, spotlightToken)
    );
  };

  return (
    <div className="min-h-screen flex flex-col pb-28">
      {/* Slim Mission-Control Top Bar */}
      <header className="studio-topbar sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-4 min-w-0">
            <SchedoraLogo size={32} subtitle="Autonomous Studio" />

            {/* Divider */}
            <span className="hidden lg:block h-5 w-px bg-[var(--border-strong)]" />

            {/* Live Branch Switcher Pills */}
            <div className="hidden lg:flex items-center gap-1">
              {branches.map((branch) => {
                const isActive = branch.id === activeBranch?.id;
                return (
                  <button
                    key={branch.id}
                    type="button"
                    onClick={() => {
                      setActiveBranchId(branch.id);
                      setPendingResource(null);
                      setSpotlightToken(null);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition whitespace-nowrap ${
                      isActive
                        ? "bg-[var(--surface-elevated)] border-[var(--border-strong)] text-[var(--fg)] shadow-sm"
                        : "bg-transparent border-transparent text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-hover)]"
                    }`}
                  >
                    <span>{branch.shortCode}</span>
                    {branch.isDemo && (
                      <span className="h-1.5 w-1.5 rounded-full bg-[var(--ok)]" title="Demo benchmark" />
                    )}
                    <span className="font-mono text-[10px] opacity-65">
                      {branch.entries.length}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Telemetry & Actions */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Live Telemetry Pill */}
            <div
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10.5px] font-semibold ${
                clashes.length === 0
                  ? "bg-[var(--ok-soft)] border-[var(--ok-border)] text-[var(--ok)]"
                  : "bg-[var(--bad-soft)] border-[var(--bad-border)] text-[var(--bad)]"
              }`}
            >
              {clashes.length === 0 ? (
                <ShieldCheck className="h-3 w-3" />
              ) : (
                <AlertTriangle className="h-3 w-3" />
              )}
              <span>
                {clashes.length === 0
                  ? `0 clashes${lastSolveMs ? ` · ${lastSolveMs}ms` : ""}`
                  : `${clashes.length} clash${clashes.length > 1 ? "es" : ""}`}
              </span>
            </div>

            {/* Dual Theme Toggle: Matte Dark ↔ Swiss Editorial Light */}
            <button
              type="button"
              onClick={toggleTheme}
              title={
                theme === "dark"
                  ? "Switch to Swiss Editorial Light mode"
                  : "Switch to Matte Obsidian Dark mode"
              }
              aria-label="Toggle theme"
              className="h-8 w-8 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-elevated)] text-[var(--fg-secondary)] hover:text-[var(--fg)] flex items-center justify-center transition"
            >
              {theme === "dark" ? (
                <Sun className="h-3.5 w-3.5" />
              ) : (
                <Moon className="h-3.5 w-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] px-2.5 py-1.5 text-xs font-semibold text-[var(--fg)] transition"
            >
              <RefreshCw className="h-3 w-3" />
              <span className="hidden md:inline">Reset Demo</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setModalInitialTab("timetable");
                setShowDataModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--fg)] text-[var(--bg)] hover:opacity-90 px-3 py-1.5 text-xs font-bold transition"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Add New Timetable</span>
              <span className="sm:hidden">Add</span>
            </button>
          </div>
        </div>

        {/* Mobile/Tablet Branch Strip */}
        <div className="lg:hidden border-t border-[var(--border)] px-4 py-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <Building2 className="h-3.5 w-3.5 text-[var(--fg-muted)] shrink-0" />
          {branches.map((branch) => {
            const isActive = branch.id === activeBranch?.id;
            return (
              <button
                key={branch.id}
                type="button"
                onClick={() => {
                  setActiveBranchId(branch.id);
                  setPendingResource(null);
                  setSpotlightToken(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition ${
                  isActive
                    ? "bg-[var(--fg)] text-[var(--bg)] border-[var(--fg)]"
                    : "border-transparent text-[var(--fg-secondary)]"
                }`}
              >
                {branch.name}
                {branch.isDemo && <span className="h-1.5 w-1.5 rounded-full bg-[var(--ok)]" />}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Studio Workspace */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5 space-y-5">
        {/* Compact Status & Drag-to-Disrupt Ribbon */}
        <section className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[var(--fg)]">
              {activeBranch?.name}
            </h1>
            <span className="font-mono text-xs text-[var(--fg-muted)]">
              {timetable.length} lectures · {updatedCount} rescued ·{" "}
              {usedLlmLast ? "LLM + Solver" : "Deterministic Solver"}
            </span>
            {activeBranch?.isDemo && (
              <span className="rounded-full bg-[var(--ok-soft)] border border-[var(--ok-border)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--ok)]">
                AIgnite PDF Demo
              </span>
            )}
          </div>

          {/* Interactive Draggable Disruption Chips */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="hidden md:inline font-mono text-[10px] uppercase tracking-wider text-[var(--fg-muted)]">
              Drag onto a class →
            </span>
            <button
              type="button"
              draggable
              onDragStart={() => setDragChipKind("faculty")}
              onDragEnd={() => {
                setDragChipKind(null);
                setDragOverId(null);
              }}
              className="cursor-grab active:cursor-grabbing inline-flex items-center gap-1 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent)] hover:opacity-90 transition"
              title="Drag onto any lecture card to mark that teacher unavailable"
            >
              <GripVertical className="h-3 w-3 opacity-70" />
              Faculty Leave
            </button>
            <button
              type="button"
              draggable
              onDragStart={() => setDragChipKind("room")}
              onDragEnd={() => {
                setDragChipKind(null);
                setDragOverId(null);
              }}
              className="cursor-grab active:cursor-grabbing inline-flex items-center gap-1 rounded-full border border-[var(--bad-border)] bg-[var(--bad-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--bad)] hover:opacity-90 transition"
              title="Drag onto any lecture card to mark that room/lab down"
            >
              <GripVertical className="h-3 w-3 opacity-70" />
              Room / Lab Down
            </button>
          </div>
        </section>

        {/* Active Unavailability Banner */}
        {unavailabilities.length > 0 && (
          <div className="studio-enter flex flex-wrap items-center gap-2 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-4 py-2 text-xs">
            <AlertTriangle className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
            <span className="font-semibold text-[var(--accent)]">Active Outages:</span>
            {unavailabilities.map((u, i) => (
              <span
                key={i}
                className="rounded-md bg-[var(--surface)] border border-[var(--accent-border)] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[var(--fg)]"
              >
                {u.resourceName} [{u.slots.join(", ")}]
              </span>
            ))}
          </div>
        )}

        {/* 2-Column Hero Stage + Right Inspector */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* CENTER HERO STAGE (Matrix | Table | Causal Flow Graph) */}
          <section className="xl:col-span-8 space-y-5 min-w-0">
            <div className="studio-card rounded-2xl overflow-hidden">
              {/* Stage Toolbar */}
              <div className="px-4 sm:px-5 py-3 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-3 bg-[var(--surface-elevated)]">
                {/* View Mode Switcher */}
                <div className="inline-flex rounded-lg border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-0.5 text-xs font-semibold">
                  {(
                    [
                      { id: "matrix", label: "Spatial Matrix", icon: LayoutGrid },
                      { id: "table", label: "Table", icon: Table2 },
                      { id: "graph", label: "Causal Graph", icon: GitBranch },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    const active = stageView === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setStageView(item.id)}
                        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 transition ${
                          active
                            ? "bg-[var(--surface)] text-[var(--fg)] shadow-sm"
                            : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">{item.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Right Controls */}
                <div className="flex items-center gap-2">
                  {stageView !== "graph" && (
                    <button
                      type="button"
                      onClick={() => setShowDiffs((v) => !v)}
                      className={`rounded-lg border px-2.5 py-1 font-mono text-[10.5px] font-semibold transition ${
                        showDiffs
                          ? "border-[var(--ok-border)] bg-[var(--ok-soft)] text-[var(--ok)]"
                          : "border-[var(--border-strong)] bg-[var(--surface)] text-[var(--fg-muted)]"
                      }`}
                    >
                      Diff: {showDiffs ? "ON" : "OFF"}
                    </button>
                  )}
                  {spotlightToken && (
                    <button
                      type="button"
                      onClick={() => setSpotlightToken(null)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1 text-[10.5px] font-semibold text-[var(--fg)]"
                    >
                      Spotlight: {spotlightToken}
                      <X className="h-3 w-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setModalInitialTab("timetable");
                      setShowDataModal(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] hover:bg-[var(--surface-hover)] px-2.5 py-1 text-[11px] font-semibold text-[var(--fg)] transition"
                  >
                    <Plus className="h-3 w-3" />
                    Edit
                  </button>
                </div>
              </div>

              {/* STAGE CONTENT */}
              {stageView === "matrix" && (
                <div className="p-4 sm:p-5">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {ALL_TIME_SLOTS.map((slot, sIdx) => {
                      const slotEntries = timetable.filter((r) => r.time === slot);
                      const isLiveSlot = sIdx === 1; // Subtle visual "CURRENT" indicator
                      return (
                        <div
                          key={slot}
                          className="flex flex-col rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)]/75 overflow-hidden"
                        >
                          {/* Slot Header */}
                          <div className="px-3.5 py-2.5 border-b border-[var(--border)] flex items-center justify-between bg-[var(--surface-elevated)]">
                            <span className="font-mono text-xs font-bold text-[var(--fg)]">
                              {slot}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {isLiveSlot && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] border border-[var(--accent-border)] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[var(--accent)]">
                                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
                                  PEAK
                                </span>
                              )}
                              <span className="font-mono text-[10px] text-[var(--fg-muted)]">
                                {slotEntries.length} class{slotEntries.length === 1 ? "" : "es"}
                              </span>
                            </div>
                          </div>

                          {/* Lecture Cards */}
                          <div className="p-3 space-y-2.5 flex-1">
                            {slotEntries.length === 0 ? (
                              <div className="h-24 rounded-lg border border-dashed border-[var(--border-strong)] flex items-center justify-center text-[11px] text-[var(--fg-muted)]">
                                Free period
                              </div>
                            ) : (
                              slotEntries.map((row) => {
                                const isUpdated =
                                  row.status === "updated" ||
                                  row.status === "rescheduled";
                                const isUnfixable = row.status === "unfixable";
                                const active = isHighlighted(row);
                                const isDragOver = dragOverId === row.id;

                                return (
                                  <div
                                    key={row.id}
                                    onDragOver={(e) => {
                                      if (!dragChipKind) return;
                                      e.preventDefault();
                                      setDragOverId(row.id);
                                    }}
                                    onDragLeave={() =>
                                      setDragOverId((prev) =>
                                        prev === row.id ? null : prev
                                      )
                                    }
                                    onDrop={() => handleDropOnCard(row)}
                                    title={row.changeNote || "Hover faculty/room to spotlight"}
                                    className={`studio-enter relative rounded-xl border p-3.5 transition-all duration-200 ${
                                      isDragOver
                                        ? "drop-target-active"
                                        : isUpdated
                                        ? "border-[var(--ok-border)] bg-[var(--ok-soft)]"
                                        : isUnfixable
                                        ? "border-[var(--bad-border)] bg-[var(--bad-soft)]"
                                        : "border-[var(--border-strong)] bg-[var(--surface)] hover:border-[var(--fg-muted)]"
                                    } ${!active ? "opacity-30" : "opacity-100"}`}
                                  >
                                    {/* Status Dot & Class */}
                                    <div className="flex items-center justify-between gap-2 mb-1.5">
                                      <span className="font-mono text-[10.5px] font-bold text-[var(--fg-secondary)] uppercase tracking-wider">
                                        {row.className}
                                      </span>
                                      <div className="flex items-center gap-1">
                                        {row.isLab && (
                                          <span className="rounded bg-[var(--info-soft)] border border-[var(--info-border)] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[var(--info)]">
                                            LAB
                                          </span>
                                        )}
                                        {isUpdated && (
                                          <span className="rounded bg-[var(--ok-soft)] border border-[var(--ok-border)] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[var(--ok)]">
                                            {row.status === "rescheduled" ? "MOVED" : "FIXED"}
                                          </span>
                                        )}
                                        {isUnfixable && (
                                          <span className="rounded bg-[var(--bad-soft)] border border-[var(--bad-border)] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[var(--bad)]">
                                            HOLD
                                          </span>
                                        )}
                                      </div>
                                    </div>

                                    {/* Subject */}
                                    <div className="text-[15px] font-bold text-[var(--fg)] leading-tight mb-2.5">
                                      {row.subject}
                                    </div>

                                    {/* Faculty & Room clickable Spotlight pills */}
                                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                      <button
                                        type="button"
                                        onMouseEnter={() => setSpotlightToken(row.faculty)}
                                        onMouseLeave={() => setSpotlightToken(null)}
                                        onClick={() =>
                                          setSpotlightToken((prev) =>
                                            prev === row.faculty ? null : row.faculty
                                          )
                                        }
                                        className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] hover:border-[var(--fg-muted)] px-2 py-0.5 font-medium text-[var(--fg)] transition"
                                      >
                                        {showDiffs &&
                                        row.originalFaculty &&
                                        row.originalFaculty !== row.faculty ? (
                                          <span>
                                            <span className="line-through text-[var(--fg-muted)] mr-1">
                                              {row.originalFaculty}
                                            </span>
                                            <span className="text-[var(--ok)] font-bold">
                                              {row.faculty}
                                            </span>
                                          </span>
                                        ) : (
                                          row.faculty
                                        )}
                                      </button>

                                      <button
                                        type="button"
                                        onMouseEnter={() => setSpotlightToken(row.room)}
                                        onMouseLeave={() => setSpotlightToken(null)}
                                        onClick={() =>
                                          setSpotlightToken((prev) =>
                                            prev === row.room ? null : row.room
                                          )
                                        }
                                        className="rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] hover:border-[var(--fg-muted)] px-2 py-0.5 font-mono text-[10.5px] font-medium text-[var(--fg-secondary)] transition"
                                      >
                                        {showDiffs &&
                                        row.originalRoom &&
                                        row.originalRoom !== row.room ? (
                                          <span>
                                            <span className="line-through opacity-60 mr-1">
                                              {row.originalRoom}
                                            </span>
                                            <span className="text-[var(--ok)] font-bold">
                                              {row.room}
                                            </span>
                                          </span>
                                        ) : (
                                          row.room
                                        )}
                                      </button>
                                    </div>

                                    {showDiffs && row.originalTime && row.originalTime !== row.time && (
                                      <div className="mt-2 pt-1.5 border-t border-[var(--ok-border)] font-mono text-[10px] text-[var(--ok)]">
                                        Moved from {row.originalTime} → {row.time}
                                      </div>
                                    )}
                                  </div>
                                );
                              })
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {stageView === "table" && (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[var(--bg-subtle)] text-[var(--fg-muted)] font-mono text-[10.5px] uppercase tracking-wider border-b border-[var(--border)]">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Time</th>
                        <th className="px-4 py-3 font-semibold">Class</th>
                        <th className="px-4 py-3 font-semibold">Subject</th>
                        <th className="px-4 py-3 font-semibold">Faculty</th>
                        <th className="px-4 py-3 font-semibold">Room</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {timetable.map((row) => {
                        const isUpdated =
                          row.status === "updated" || row.status === "rescheduled";
                        const isUnfixable = row.status === "unfixable";
                        return (
                          <tr
                            key={row.id}
                            className={`transition-colors ${
                              isUpdated
                                ? "bg-[var(--ok-soft)]"
                                : isUnfixable
                                ? "bg-[var(--bad-soft)]"
                                : "hover:bg-[var(--surface-hover)]"
                            }`}
                          >
                            <td className="px-4 py-3.5 font-mono text-xs font-semibold text-[var(--fg)] whitespace-nowrap">
                              {showDiffs && row.originalTime && row.originalTime !== row.time ? (
                                <span>
                                  <span className="line-through text-[var(--fg-muted)] mr-1.5">
                                    {row.originalTime}
                                  </span>
                                  <span className="text-[var(--ok)]">{row.time}</span>
                                </span>
                              ) : (
                                row.time
                              )}
                            </td>
                            <td className="px-4 py-3.5 font-bold text-[var(--fg)]">
                              {row.className}
                            </td>
                            <td className="px-4 py-3.5 text-[var(--fg)]">
                              {row.subject}
                              {row.isLab && (
                                <span className="ml-1.5 rounded bg-[var(--info-soft)] border border-[var(--info-border)] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[var(--info)]">
                                  LAB
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3.5 text-[var(--fg-secondary)]">
                              {showDiffs &&
                              row.originalFaculty &&
                              row.originalFaculty !== row.faculty ? (
                                <span>
                                  <span className="line-through opacity-55 mr-1.5">
                                    {row.originalFaculty}
                                  </span>
                                  <span className="font-bold text-[var(--ok)]">
                                    {row.faculty}
                                  </span>
                                </span>
                              ) : (
                                row.faculty
                              )}
                            </td>
                            <td className="px-4 py-3.5 font-mono text-xs text-[var(--fg-secondary)]">
                              {showDiffs && row.originalRoom && row.originalRoom !== row.room ? (
                                <span>
                                  <span className="line-through opacity-55 mr-1.5">
                                    {row.originalRoom}
                                  </span>
                                  <span className="font-bold text-[var(--ok)]">
                                    {row.room}
                                  </span>
                                </span>
                              ) : (
                                row.room
                              )}
                            </td>
                            <td className="px-4 py-3.5">
                              {row.status === "original" && (
                                <span className="font-mono text-[10.5px] text-[var(--fg-muted)]">
                                  Scheduled
                                </span>
                              )}
                              {isUpdated && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--ok-soft)] border border-[var(--ok-border)] px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--ok)]">
                                  <CheckCircle2 className="h-3 w-3" />
                                  {row.status === "rescheduled" ? "MOVED" : "FIXED"}
                                </span>
                              )}
                              {isUnfixable && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bad-soft)] border border-[var(--bad-border)] px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--bad)]">
                                  <XCircle className="h-3 w-3" />
                                  HOLD
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {stageView === "graph" && (
                <CausalFlowGraph
                  branchName={activeBranch?.name ?? "Branch"}
                  timetable={timetable}
                  freeResources={freeResources}
                  unavailabilities={unavailabilities}
                  onTriggerQuickDisrupt={(msg) => submitMessage(msg)}
                />
              )}
            </div>

            {/* SHARED TEACHER & ROOM AVAILABILITY (Inline Editable) */}
            <div className="studio-card rounded-2xl overflow-hidden">
              <div className="px-5 py-3 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2 bg-[var(--surface-elevated)]">
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--fg)]">
                    Shared Faculty &amp; Room Availability
                  </h2>
                  <p className="text-[11px] text-[var(--fg-muted)] mt-0.5">
                    Unified pool for{" "}
                    <span className="font-mono font-semibold text-[var(--fg-secondary)]">
                      {branches.map((b) => b.shortCode).join(" · ")}
                    </span>{" "}
                    — click <strong>Edit</strong> to update slots &amp; subjects
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setModalInitialTab("availability");
                    setShowDataModal(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] hover:bg-[var(--surface-hover)] px-2.5 py-1 text-[11px] font-semibold text-[var(--fg)] transition"
                >
                  <Plus className="h-3 w-3" />
                  Add Teacher / Room
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[var(--bg-subtle)] text-[var(--fg-muted)] font-mono text-[10px] uppercase tracking-wider border-b border-[var(--border)]">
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
                  <tbody className="divide-y divide-[var(--border)]">
                    {freeResources.map((res) => {
                      const isEditing = editingResourceName === res.name;
                      return (
                        <tr
                          key={res.name}
                          onMouseEnter={() => !isEditing && setSpotlightToken(res.name)}
                          onMouseLeave={() => setSpotlightToken(null)}
                          className={`transition-colors ${
                            isEditing
                              ? "bg-[var(--accent-soft)]"
                              : "hover:bg-[var(--surface-hover)]"
                          }`}
                        >
                          <td className="px-4 py-2.5">
                            <div className="font-semibold text-[var(--fg)]">
                              {res.name}
                            </div>
                            {res.type === "faculty" &&
                              (isEditing ? (
                                <input
                                  value={editSubjectsText}
                                  onChange={(e) => setEditSubjectsText(e.target.value)}
                                  placeholder="DSA, Maths, OS"
                                  className="mt-1 w-full max-w-[190px] rounded border border-[var(--accent-border)] bg-[var(--bg)] px-2 py-0.5 text-[11px] text-[var(--fg)] focus:outline-none"
                                />
                              ) : (
                                <div className="flex flex-wrap gap-1 mt-1">
                                  {res.subjects && res.subjects.length > 0 ? (
                                    res.subjects.map((subj) => (
                                      <span
                                        key={subj}
                                        className="rounded border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-1.5 py-0.5 font-mono text-[9.5px] font-medium text-[var(--fg-secondary)]"
                                      >
                                        {subj}
                                      </span>
                                    ))
                                  ) : (
                                    <span className="text-[10px] text-[var(--fg-muted)] italic">
                                      No subjects set
                                    </span>
                                  )}
                                </div>
                              ))}
                          </td>

                          <td className="px-3 py-2.5 capitalize text-[var(--fg-muted)]">
                            {res.type}
                          </td>

                          {ALL_TIME_SLOTS.map((slot) => {
                            if (isEditing) {
                              const active = editFreeSlots.includes(slot);
                              return (
                                <td key={slot} className="px-2 py-2.5 text-center">
                                  <button
                                    type="button"
                                    onClick={() => toggleEditSlot(slot)}
                                    className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold transition ${
                                      active
                                        ? "bg-[var(--ok-soft)] border-[var(--ok-border)] text-[var(--ok)]"
                                        : "bg-[var(--surface)] border-[var(--border-strong)] text-[var(--fg-muted)]"
                                    }`}
                                  >
                                    {active ? "FREE" : "OFF"}
                                  </button>
                                </td>
                              );
                            }

                            const badge = getResourceSlotBadge(res, slot);
                            return (
                              <td key={slot} className="px-2.5 py-2.5 text-center">
                                <span
                                  title={badge.title}
                                  className={`inline-block min-w-[44px] rounded-md border px-1.5 py-0.5 font-mono text-[9.5px] font-bold ${badge.cls}`}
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
                                  className="inline-flex items-center gap-1 rounded-md bg-[var(--ok)] px-2 py-1 text-[10px] font-bold text-white transition"
                                >
                                  <Save className="h-3 w-3" />
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingResourceName(null)}
                                  className="rounded-md border border-[var(--border-strong)] bg-[var(--surface)] p-1 text-[var(--fg-muted)]"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteResource(res.name)}
                                  className="rounded-md border border-[var(--bad-border)] bg-[var(--bad-soft)] p-1 text-[var(--bad)]"
                                  title="Delete resource"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => startEditingResource(res)}
                                className="inline-flex items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] hover:bg-[var(--surface-hover)] px-2 py-1 text-[11px] font-semibold text-[var(--fg-secondary)] hover:text-[var(--fg)] transition"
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

          {/* RIGHT INSPECTOR PANEL (Student Phone | Rescue Log | 6-Rule Audit) */}
          <aside className="xl:col-span-4 space-y-4">
            <div className="studio-card rounded-2xl overflow-hidden sticky top-[76px]">
              {/* Inspector Tabs */}
              <div className="px-3 pt-2.5 border-b border-[var(--border)] bg-[var(--surface-elevated)] flex items-center gap-1">
                {(
                  [
                    { id: "phone", label: "Student Phone", icon: Smartphone },
                    {
                      id: "log",
                      label: `Log${history.length ? ` (${history.length})` : ""}`,
                      icon: History,
                    },
                    { id: "audit", label: "Audit", icon: ShieldCheck },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = inspectorTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setInspectorTab(tab.id)}
                      className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-[11.5px] font-semibold border-b-2 transition whitespace-nowrap ${
                        active
                          ? "border-[var(--accent)] text-[var(--fg)]"
                          : "border-transparent text-[var(--fg-muted)] hover:text-[var(--fg)]"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="p-4 max-h-[calc(100vh-210px)] overflow-y-auto">
                {/* 1. LIVE STUDENT PHONE + DIGITAL DOOR SIGN + REAL QR */}
                {inspectorTab === "phone" && (
                  <StudentPhonePreview
                    branchName={activeBranch?.name ?? "Branch"}
                    branchShortCode={activeBranch?.shortCode ?? "CS"}
                    noticeText={latestNotice}
                    timetable={timetable}
                    onCopy={handleCopyNotice}
                    onDownload={handleDownloadNotice}
                    copied={copied}
                  />
                )}

                {/* 2. RESOLUTION LOG */}
                {inspectorTab === "log" && (
                  <div className="space-y-3">
                    {history.length === 0 ? (
                      <div className="py-12 text-center text-xs text-[var(--fg-muted)] space-y-2">
                        <History className="h-7 w-7 mx-auto opacity-30" />
                        <p>No disruptions processed yet.</p>
                        <p className="text-[11px]">
                          Use the <strong className="text-[var(--fg)]">Cmd+K command bar</strong> below, tap the mic, or drag a chip onto a lecture card.
                        </p>
                      </div>
                    ) : (
                      history.map((item) => {
                        const { response } = item;
                        return (
                          <div
                            key={item.id}
                            className="studio-enter rounded-xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-3.5 space-y-2.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="rounded bg-[var(--info-soft)] border border-[var(--info-border)] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[var(--info)]">
                                    {item.branchName}
                                  </span>
                                  <p className="text-xs font-semibold text-[var(--fg)] truncate">
                                    &ldquo;{item.userMessage}&rdquo;
                                  </p>
                                </div>
                                <p className="font-mono text-[9.5px] text-[var(--fg-muted)] mt-0.5">
                                  {item.timestamp} · {item.solveMs}ms ·{" "}
                                  {response.usedLlm ? "LLM" : "Deterministic"}
                                </p>
                              </div>
                              <span
                                className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-bold ${
                                  response.status === "resolved"
                                    ? "bg-[var(--ok-soft)] border-[var(--ok-border)] text-[var(--ok)]"
                                    : response.status === "needs_clarification"
                                    ? "bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent)]"
                                    : "bg-[var(--bad-soft)] border-[var(--bad-border)] text-[var(--bad)]"
                                }`}
                              >
                                {response.status === "resolved"
                                  ? "OK"
                                  : response.status === "needs_clarification"
                                  ? "ASK"
                                  : "HOLD"}
                              </span>
                            </div>

                            <p className="text-xs text-[var(--fg-secondary)] leading-relaxed">
                              {response.message}
                            </p>

                            {response.actions.map((action, i) => (
                              <div
                                key={i}
                                className={`rounded-lg border p-2.5 text-[11px] space-y-1 ${
                                  action.outcome === "unfixable"
                                    ? "bg-[var(--bad-soft)] border-[var(--bad-border)] text-[var(--bad)]"
                                    : "bg-[var(--ok-soft)] border-[var(--ok-border)] text-[var(--fg)]"
                                }`}
                              >
                                <div className="font-bold">
                                  {action.className} · {action.subject} ({action.time})
                                </div>
                                <div className="text-[var(--fg-secondary)]">
                                  {action.changeSummary}
                                </div>
                                <div className="text-[10.5px] text-[var(--fg-muted)]">
                                  {action.reason}
                                </div>

                                {action.rescheduleSuggestion && (
                                  <div className="pt-2 mt-1.5 border-t border-[var(--bad-border)] flex items-center justify-between gap-2">
                                    <span className="text-[10.5px] text-[var(--fg)] inline-flex items-center gap-1">
                                      Move
                                      <ArrowRight className="h-3 w-3 text-[var(--accent)]" />
                                      <strong className="font-mono">
                                        {action.rescheduleSuggestion.newTime} ·{" "}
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
                                      className="rounded-md bg-[var(--accent)] px-2 py-1 text-[10px] font-bold text-white hover:opacity-90 transition"
                                    >
                                      Apply
                                    </button>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}

                {/* 3. INDEPENDENT CONSTRAINT AUDIT */}
                {inspectorTab === "audit" && (
                  <div className="space-y-2.5">
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 flex items-center justify-between">
                      <span className="text-xs font-bold text-[var(--fg)]">
                        Independent Constraint Verifier
                      </span>
                      <span
                        className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          auditChecks.every((c) => c.ok)
                            ? "bg-[var(--ok-soft)] border-[var(--ok-border)] text-[var(--ok)]"
                            : "bg-[var(--bad-soft)] border-[var(--bad-border)] text-[var(--bad)]"
                        }`}
                      >
                        {auditChecks.filter((c) => c.ok).length}/{auditChecks.length} PASS
                      </span>
                    </div>

                    {auditChecks.map((check) => (
                      <div
                        key={check.label}
                        className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 flex items-start justify-between gap-2.5"
                      >
                        <div className="flex items-start gap-2 min-w-0">
                          {check.ok ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-[var(--ok)] mt-0.5 shrink-0" />
                          ) : (
                            <XCircle className="h-3.5 w-3.5 text-[var(--bad)] mt-0.5 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[var(--fg)]">
                              {check.label}
                            </div>
                            <div className="text-[10.5px] text-[var(--fg-muted)] mt-0.5 leading-snug">
                              {check.detail}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 font-mono text-[9.5px] font-bold px-1.5 py-0.5 rounded border ${
                            check.ok
                              ? "bg-[var(--ok-soft)] border-[var(--ok-border)] text-[var(--ok)]"
                              : "bg-[var(--bad-soft)] border-[var(--bad-border)] text-[var(--bad)]"
                          }`}
                        >
                          {check.ok ? "PASS" : "FAIL"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </aside>
        </div>
      </main>

      {/* FLOATING COMMAND BAR (Cmd+K + Live Audio Waveform Mic + Solver Ticker) */}
      <CommandDock
        input={input}
        setInput={setInput}
        onSubmit={() => submitMessage()}
        loading={loading}
        solverStep={solverStep}
        isListening={isListening}
        speechSupported={speechSupported}
        onToggleVoice={toggleVoiceInput}
        pendingResourceName={pendingResource?.name ?? null}
        quickPrompts={quickPrompts}
        onPickPrompt={(p) => setInput(p)}
        errorMsg={errorMsg}
        voiceHint={voiceHint}
      />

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
          setSpotlightToken(null);
        }}
        onUpdateBranchEntries={updateBranchEntries}
        onCreateBranch={handleCreateBranch}
        onSaveResources={(next) => setFreeResources(next)}
        onResetBenchmark={handleReset}
      />
    </div>
  );
}
