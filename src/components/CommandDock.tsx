"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowUp, Command, Loader2, Mic, MicOff } from "lucide-react";

interface CommandDockProps {
  input: string;
  setInput: (value: string) => void;
  onSubmit: () => void;
  loading: boolean;
  solverStep: string | null;
  isListening: boolean;
  speechSupported: boolean;
  onToggleVoice: () => void;
  pendingResourceName?: string | null;
  quickPrompts: string[];
  onPickPrompt: (prompt: string) => void;
  errorMsg?: string | null;
  voiceHint?: string | null;
}

/**
 * Floating bottom Command Palette (Cmd+K / Ctrl+K) with integrated
 * Web Audio API live equalizer waveform mic & solver progress ticker.
 */
export function CommandDock({
  input,
  setInput,
  onSubmit,
  loading,
  solverStep,
  isListening,
  speechSupported,
  onToggleVoice,
  pendingResourceName,
  quickPrompts,
  onPickPrompt,
  errorMsg,
  voiceHint,
}: CommandDockProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [showChips, setShowChips] = useState(false);
  const [levels, setLevels] = useState<number[]>([0.2, 0.35, 0.25, 0.45, 0.3]);

  // Global Cmd+K / Ctrl+K focus shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Real microphone equalizer waveform bars via Web Audio API (with smooth fallback)
  useEffect(() => {
    if (!isListening) return;

    let rafId = 0;
    let stream: MediaStream | null = null;
    let audioCtx: AudioContext | null = null;

    const startFallback = () => {
      let tick = 0;
      const animate = () => {
        tick += 0.22;
        setLevels([
          0.25 + Math.abs(Math.sin(tick)) * 0.7,
          0.25 + Math.abs(Math.sin(tick + 1.1)) * 0.75,
          0.3 + Math.abs(Math.sin(tick + 2.2)) * 0.7,
          0.25 + Math.abs(Math.sin(tick + 3.3)) * 0.65,
          0.2 + Math.abs(Math.sin(tick + 4.1)) * 0.6,
        ]);
        rafId = requestAnimationFrame(animate);
      };
      animate();
    };

    if (typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia) {
      navigator.mediaDevices
        .getUserMedia({ audio: true })
        .then((s) => {
          stream = s;
          const AudioCtx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext: typeof AudioContext })
              .webkitAudioContext;
          audioCtx = new AudioCtx();
          const analyser = audioCtx.createAnalyser();
          analyser.fftSize = 32;
          const source = audioCtx.createMediaStreamSource(s);
          source.connect(analyser);
          const data = new Uint8Array(analyser.frequencyBinCount);

          const loop = () => {
            analyser.getByteFrequencyData(data);
            setLevels([
              Math.max(0.18, (data[1] ?? 0) / 220),
              Math.max(0.22, (data[2] ?? 0) / 210),
              Math.max(0.24, (data[3] ?? 0) / 200),
              Math.max(0.2, (data[4] ?? 0) / 220),
              Math.max(0.18, (data[5] ?? 0) / 230),
            ]);
            rafId = requestAnimationFrame(loop);
          };
          loop();
        })
        .catch(() => startFallback());
    } else {
      startFallback();
    }

    return () => {
      cancelAnimationFrame(rafId);
      stream?.getTracks().forEach((t) => t.stop());
      audioCtx?.close().catch(() => {});
    };
  }, [isListening]);

  return (
    <div className="fixed bottom-4 left-0 right-0 z-40 px-4 pointer-events-none">
      <div className="max-w-3xl mx-auto pointer-events-auto space-y-2">
        {/* Status / hint / error pills above dock */}
        {(errorMsg || voiceHint || solverStep) && (
          <div className="flex justify-center">
            <div
              className={`studio-enter inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[11px] font-medium shadow-lg backdrop-blur-md ${
                errorMsg
                  ? "bg-[var(--bad-soft)] border-[var(--bad-border)] text-[var(--bad)]"
                  : solverStep
                  ? "bg-[var(--ok-soft)] border-[var(--ok-border)] text-[var(--ok)]"
                  : "bg-[var(--surface)] border-[var(--border-strong)] text-[var(--fg-secondary)]"
              }`}
            >
              {solverStep && <Loader2 className="h-3 w-3 animate-spin" />}
              <span>{errorMsg || solverStep || voiceHint}</span>
            </div>
          </div>
        )}

        {/* Quick prompts tray (shows on focus when empty) */}
        {showChips && !loading && (
          <div className="studio-enter flex flex-wrap justify-center gap-1.5 px-2">
            {quickPrompts.map((p) => (
              <button
                key={p}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onPickPrompt(p);
                  setShowChips(false);
                }}
                className="rounded-full border border-[var(--border-strong)] bg-[var(--surface)]/95 hover:border-[var(--accent-border)] hover:text-[var(--accent)] px-3 py-1 text-[11px] font-medium text-[var(--fg-secondary)] shadow-md transition backdrop-blur-md"
              >
                {p}
              </button>
            ))}
          </div>
        )}

        {/* Main Floating Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
          className={`studio-dock rounded-2xl border p-2 flex items-center gap-2 transition-all ${
            isListening
              ? "border-[var(--bad-border)]"
              : "border-[var(--border-strong)] focus-within:border-[var(--accent-border)]"
          }`}
        >
          {/* Voice Mic Button with live equalizer bars */}
          <button
            type="button"
            onClick={onToggleVoice}
            disabled={loading}
            title={
              !speechSupported
                ? "Voice input not supported in this browser"
                : isListening
                ? "Stop listening"
                : "Speak disruption command"
            }
            aria-label={isListening ? "Stop voice input" : "Start voice input"}
            className={`shrink-0 h-10 rounded-xl flex items-center justify-center gap-1.5 transition px-3 ${
              isListening
                ? "bg-[var(--bad)] text-white mic-live"
                : "bg-[var(--surface-elevated)] border border-[var(--border-strong)] text-[var(--fg)] hover:border-[var(--accent-border)] hover:text-[var(--accent)]"
            } disabled:opacity-45`}
          >
            {isListening ? (
              <>
                <div className="flex items-center gap-[2.5px] h-4" aria-hidden="true">
                  {levels.map((lvl, idx) => (
                    <span
                      key={idx}
                      className="w-[2.5px] rounded-full bg-white transition-all duration-75"
                      style={{ height: `${Math.round(lvl * 16)}px` }}
                    />
                  ))}
                </div>
                <MicOff className="h-3.5 w-3.5 ml-0.5" />
              </>
            ) : (
              <Mic className="h-4 w-4" />
            )}
          </button>

          {/* Command Text Input */}
          <div className="relative flex-1 min-w-0 flex items-center">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onFocus={() => setShowChips(true)}
              onBlur={() => setTimeout(() => setShowChips(false), 150)}
              placeholder={
                pendingResourceName
                  ? `From what time is ${pendingResourceName} unavailable? (e.g. "after 11")`
                  : 'Speak or type: "Patil sir is not available from 10 to 11"'
              }
              className="w-full bg-transparent px-2 py-2 text-[13.5px] text-[var(--fg)] placeholder:text-[var(--fg-muted)] focus:outline-none"
            />
            {!input && !isListening && (
              <span className="hidden sm:inline-flex items-center gap-0.5 shrink-0 rounded-md border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--fg-muted)] mr-1">
                <Command className="h-2.5 w-2.5" />K
              </span>
            )}
          </div>

          {/* Primary Action Button */}
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="shrink-0 h-10 inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] hover:opacity-92 px-4 text-xs font-bold text-white disabled:opacity-35 transition shadow-sm"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ArrowUp className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">
              {loading ? "Solving" : "Fix Timetable"}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
