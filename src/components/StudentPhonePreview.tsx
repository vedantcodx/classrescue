"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  Check,
  CheckCheck,
  ClipboardCopy,
  DoorOpen,
  Download,
  MessageSquare,
  QrCode,
  Wifi,
} from "lucide-react";
import type { TimetableEntry } from "@/lib/types";

interface StudentPhonePreviewProps {
  branchName: string;
  branchShortCode: string;
  noticeText: string;
  timetable: TimetableEntry[];
  onCopy: () => void;
  onDownload: () => void;
  copied: boolean;
}

/**
 * Live Mobile Student Companion & Digital Door-Sign Preview.
 * Renders a genuine scannable QR code pointing to the live schedule notice.
 */
export function StudentPhonePreview({
  branchName,
  branchShortCode,
  noticeText,
  timetable,
  onCopy,
  onDownload,
  copied,
}: StudentPhonePreviewProps) {
  const [phoneTab, setPhoneTab] = useState<"whatsapp" | "doorsign">("whatsapp");
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  const spotlightRow =
    timetable.find((r) => r.status === "updated" || r.status === "rescheduled") ??
    timetable.find((r) => r.status === "unfixable") ??
    timetable[0] ??
    null;

  const qrPayload = noticeText
    ? noticeText
    : spotlightRow
    ? `SCHEDORA ${branchShortCode}\n${spotlightRow.className} - ${spotlightRow.subject}\nTime: ${spotlightRow.time}\nFaculty: ${spotlightRow.faculty}\nRoom: ${spotlightRow.room}`
    : `SCHEDORA ${branchName} Live Timetable`;

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(qrPayload, {
      margin: 1,
      width: 140,
      color: { dark: "#111110", light: "#FFFFFF" },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [qrPayload]);

  const timeNow = new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="space-y-3.5">
      {/* Mode toggle */}
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-0.5 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => setPhoneTab("whatsapp")}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
              phoneTab === "whatsapp"
                ? "bg-[var(--surface)] text-[var(--fg)] shadow-sm"
                : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
            }`}
          >
            <MessageSquare className="h-3 w-3" />
            WhatsApp
          </button>
          <button
            type="button"
            onClick={() => setPhoneTab("doorsign")}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
              phoneTab === "doorsign"
                ? "bg-[var(--surface)] text-[var(--fg)] shadow-sm"
                : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
            }`}
          >
            <DoorOpen className="h-3 w-3" />
            Door Sign
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onCopy}
            disabled={!noticeText}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-2.5 py-1 text-[11px] font-semibold text-[var(--fg)] hover:bg-[var(--surface-hover)] disabled:opacity-40 transition"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-[var(--ok)]" />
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
            onClick={onDownload}
            disabled={!noticeText}
            className="inline-flex items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-1.5 text-[var(--fg-secondary)] hover:text-[var(--fg)] hover:bg-[var(--surface-hover)] disabled:opacity-40 transition"
            title="Download notice as .txt"
          >
            <Download className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Sleek iPhone Mockup Frame */}
      <div className="mx-auto w-full max-w-[274px] rounded-[34px] border-[5px] border-[#27272A] bg-[#0B141A] p-1 shadow-[0_24px_55px_-20px_rgba(0,0,0,0.75)]">
        {/* Inner screen */}
        <div className="rounded-[28px] overflow-hidden flex flex-col min-h-[372px] bg-[#0B141A]">
          {/* Dynamic Island & status bar */}
          <div className="px-5 pt-2.5 pb-1.5 flex items-center justify-between text-[10px] font-semibold text-white/90">
            <span className="font-mono">{timeNow}</span>
            <div className="w-16 h-4 rounded-full bg-black" />
            <Wifi className="h-3 w-3 text-white/80" />
          </div>

          {phoneTab === "whatsapp" ? (
            <>
              {/* WhatsApp group header */}
              <div className="px-3 py-2 bg-[#1F2C34] flex items-center gap-2.5 border-b border-white/5">
                <div className="h-7 w-7 rounded-full bg-[#10B981] text-[#052E22] font-extrabold text-[10px] flex items-center justify-center shrink-0">
                  {branchShortCode}
                </div>
                <div className="min-w-0 leading-tight">
                  <div className="text-[11px] font-bold text-white truncate">
                    {branchName} Official
                  </div>
                  <div className="text-[9px] text-white/55 truncate">
                    Timetable Alerts · Live Preview
                  </div>
                </div>
              </div>

              {/* Chat body */}
              <div className="flex-1 p-3 flex flex-col justify-between gap-3 bg-[radial-gradient(rgba(255,255,255,0.035)_1px,transparent_1px)] [background-size:14px_14px]">
                <div className="space-y-2">
                  <div className="mx-auto w-fit rounded-md bg-[#182229] px-2 py-0.5 text-[9px] text-white/60 uppercase tracking-wider font-mono">
                    Today
                  </div>

                  {noticeText ? (
                    <div className="rounded-xl rounded-tl-sm bg-[#202C33] border border-white/5 p-2.5 text-[10.5px] text-white/92 leading-relaxed shadow">
                      <div className="text-[9px] font-bold text-[#34D399] mb-1">
                        SCHEDORA Bot
                      </div>
                      <pre className="whitespace-pre-wrap font-sans">
                        {noticeText}
                      </pre>
                      <div className="mt-1.5 flex items-center justify-end gap-1 text-[8.5px] text-white/45 font-mono">
                        <span>{timeNow}</span>
                        <CheckCheck className="h-2.5 w-2.5 text-[#53BDEB]" />
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-white/15 bg-white/[0.03] p-3 text-center text-[10px] text-white/55">
                      Run a disruption rescue below to preview the instant WhatsApp class alert here.
                    </div>
                  )}
                </div>

                {/* Note about real messaging */}
                <div className="text-[8.5px] text-center text-white/35">
                  Preview only — use Copy / Download to send
                </div>
              </div>
            </>
          ) : (
            /* Digital Door-Sign Mode */
            <div className="flex-1 bg-[#FAF9F6] text-[#111110] p-4 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9px] font-bold uppercase tracking-widest text-[#78786F]">
                    Digital Door Sign
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${
                      spotlightRow?.status === "unfixable"
                        ? "bg-rose-100 text-rose-700"
                        : spotlightRow && spotlightRow.status !== "original"
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-neutral-200 text-neutral-700"
                    }`}
                  >
                    {spotlightRow?.status === "unfixable"
                      ? "On Hold"
                      : spotlightRow && spotlightRow.status !== "original"
                      ? "Updated"
                      : "On Time"}
                  </span>
                </div>

                {spotlightRow ? (
                  <div className="pt-1 border-t border-neutral-200 space-y-1.5">
                    <div className="font-mono text-[10px] text-[#EA580C] font-bold">
                      {spotlightRow.time} · {spotlightRow.className}
                    </div>
                    <div className="text-lg font-extrabold leading-tight tracking-tight">
                      {spotlightRow.subject}
                    </div>
                    <div className="text-[11px] font-semibold text-neutral-700">
                      Faculty: {spotlightRow.faculty}
                    </div>
                    <div className="text-[11px] font-semibold text-neutral-700">
                      Room: {spotlightRow.room}
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-neutral-500 py-4">
                    No active class in {branchShortCode}.
                  </div>
                )}
              </div>

              {/* Genuine Scannable QR Code */}
              <div className="pt-3 border-t border-neutral-200 flex items-center gap-3">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt="Scannable QR code for timetable update"
                    className="h-[68px] w-[68px] rounded-md border border-neutral-200 bg-white p-0.5 shrink-0"
                  />
                ) : (
                  <div className="h-[68px] w-[68px] rounded-md border border-neutral-200 flex items-center justify-center">
                    <QrCode className="h-6 w-6 text-neutral-400" />
                  </div>
                )}
                <div className="text-[9.5px] leading-snug text-neutral-600">
                  <div className="font-bold text-neutral-900">Scan for Alert</div>
                  Real QR encoding the live {branchShortCode} schedule update text.
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
