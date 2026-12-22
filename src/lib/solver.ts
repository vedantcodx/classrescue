import { ALL_TIME_SLOTS } from "./sampleData.ts";
import { isSameRoom, parseDisruptionMessage } from "./nlpParser.ts";
import type {
  Clash,
  FreeResource,
  ParsedDisruption,
  RescheduleSuggestion,
  RescueAction,
  RescueResponse,
  TimetableEntry,
  UnavailabilityRecord,
} from "./types.ts";

/**
 * Deterministic clash detector. Never relies on LLM output.
 * Checks for:
 *  - One teacher having two classes at the same time
 *  - One class having two lectures at the same time
 *  - One room having two classes at the same time
 */
export function validateTimetable(entries: TimetableEntry[]): Clash[] {
  const clashes: Clash[] = [];
  const byTime = new Map<string, TimetableEntry[]>();

  for (const entry of entries) {
    const list = byTime.get(entry.time) ?? [];
    list.push(entry);
    byTime.set(entry.time, list);
  }

  for (const [time, slotEntries] of byTime.entries()) {
    // Check faculty clashes
    const byFaculty = new Map<string, TimetableEntry[]>();
    const byClass = new Map<string, TimetableEntry[]>();
    const byRoom = new Map<string, TimetableEntry[]>();

    for (const e of slotEntries) {
      const fKey = e.faculty.toLowerCase().trim();
      byFaculty.set(fKey, [...(byFaculty.get(fKey) ?? []), e]);

      const cKey = e.className.toLowerCase().trim();
      byClass.set(cKey, [...(byClass.get(cKey) ?? []), e]);

      const rKey = e.room.toLowerCase().replace(/^room\s+/, "").trim();
      byRoom.set(rKey, [...(byRoom.get(rKey) ?? []), e]);
    }

    for (const [, list] of byFaculty.entries()) {
      if (list.length > 1) {
        clashes.push({
          time,
          kind: "faculty",
          resource: list[0].faculty,
          entryIds: list.map((x) => x.id),
          message: `Faculty clash at ${time}: ${list[0].faculty} assigned to ${list
            .map((x) => `${x.className} ${x.subject}`)
            .join(" & ")}`,
        });
      }
    }

    for (const [, list] of byClass.entries()) {
      if (list.length > 1) {
        clashes.push({
          time,
          kind: "class",
          resource: list[0].className,
          entryIds: list.map((x) => x.id),
          message: `Class clash at ${time}: ${list[0].className} has ${list
            .map((x) => x.subject)
            .join(" & ")}`,
        });
      }
    }

    for (const [, list] of byRoom.entries()) {
      if (list.length > 1) {
        clashes.push({
          time,
          kind: "room",
          resource: list[0].room,
          entryIds: list.map((x) => x.id),
          message: `Room clash at ${time}: ${list[0].room} booked for ${list
            .map((x) => `${x.className} ${x.subject}`)
            .join(" & ")}`,
        });
      }
    }
  }

  return clashes;
}

function isResourceMarkedUnavailable(
  resourceName: string,
  resourceType: "faculty" | "room",
  slot: string,
  unavailabilities: UnavailabilityRecord[]
): boolean {
  return unavailabilities.some((u) => {
    if (u.resourceType !== resourceType) return false;
    if (!u.slots.includes(slot)) return false;
    if (resourceType === "room") {
      return isSameRoom(u.resourceName, resourceName);
    }
    return u.resourceName.toLowerCase().trim() === resourceName.toLowerCase().trim();
  });
}

function isFacultyBusyInSlot(
  facultyName: string,
  slot: string,
  timetable: TimetableEntry[],
  excludeEntryId?: string
): boolean {
  return timetable.some(
    (e) =>
      e.id !== excludeEntryId &&
      e.time === slot &&
      e.faculty.toLowerCase().trim() === facultyName.toLowerCase().trim()
  );
}

function isRoomBusyInSlot(
  roomName: string,
  slot: string,
  timetable: TimetableEntry[],
  excludeEntryId?: string
): boolean {
  return timetable.some(
    (e) => e.id !== excludeEntryId && e.time === slot && isSameRoom(e.room, roomName)
  );
}

function isClassBusyInSlot(
  className: string,
  slot: string,
  timetable: TimetableEntry[],
  excludeEntryId?: string
): boolean {
  return timetable.some(
    (e) =>
      e.id !== excludeEntryId &&
      e.time === slot &&
      e.className.toLowerCase().trim() === className.toLowerCase().trim()
  );
}

function isFacultyFreeInSlot(
  facultyName: string,
  slot: string,
  timetable: TimetableEntry[],
  freeResources: FreeResource[],
  unavailabilities: UnavailabilityRecord[],
  excludeEntryId?: string
): boolean {
  if (isResourceMarkedUnavailable(facultyName, "faculty", slot, unavailabilities)) {
    return false;
  }
  if (isFacultyBusyInSlot(facultyName, slot, timetable, excludeEntryId)) {
    return false;
  }
  const record = freeResources.find(
    (r) =>
      r.type === "faculty" &&
      r.name.toLowerCase().trim() === facultyName.toLowerCase().trim()
  );
  return Boolean(record && record.freeSlots.includes(slot));
}

function candidateTeachesSubject(candidate: FreeResource, subject: string): boolean {
  if (!candidate.subjects || candidate.subjects.length === 0) return false;
  const target = subject.toLowerCase().trim();
  return candidate.subjects.some((s) => s.toLowerCase().trim() === target);
}

function findBestFacultyReplacement(
  entry: TimetableEntry,
  timetable: TimetableEntry[],
  freeResources: FreeResource[],
  unavailabilities: UnavailabilityRecord[],
  otherBranchEntries: TimetableEntry[] = []
): { name: string; reason: string } | null {
  const rawCandidates = freeResources.filter((r) => r.type === "faculty");
  // Prioritize faculty whose listed subjects match the affected class
  const candidates = [...rawCandidates].sort((a, b) => {
    const aMatch = candidateTeachesSubject(a, entry.subject) ? 1 : 0;
    const bMatch = candidateTeachesSubject(b, entry.subject) ? 1 : 0;
    return bMatch - aMatch;
  });

  const combinedSchedule = [...timetable, ...otherBranchEntries];

  for (const candidate of candidates) {
    if (candidate.name.toLowerCase() === entry.faculty.toLowerCase()) continue;
    if (!candidate.freeSlots.includes(entry.time)) continue;
    if (isResourceMarkedUnavailable(candidate.name, "faculty", entry.time, unavailabilities)) {
      continue;
    }
    if (isFacultyBusyInSlot(candidate.name, entry.time, combinedSchedule, entry.id)) {
      continue;
    }

    // Double-check with full clash validator (including cross-branch schedules)
    const simulated = combinedSchedule.map((row) =>
      row.id === entry.id ? { ...row, faculty: candidate.name } : row
    );
    if (validateTimetable(simulated).length === 0) {
      const subjectMatch = candidateTeachesSubject(candidate, entry.subject);
      const subjectNote = subjectMatch
        ? ` and teaches ${entry.subject}`
        : "";
      const crossBranchNote =
        otherBranchEntries.length > 0 ? " across all branches" : "";
      return {
        name: candidate.name,
        reason: `${candidate.name} is free during ${entry.time}${subjectNote} with no clash${crossBranchNote}.`,
      };
    }
  }

  return null;
}

function findBestRoomReplacement(
  entry: TimetableEntry,
  timetable: TimetableEntry[],
  freeResources: FreeResource[],
  unavailabilities: UnavailabilityRecord[],
  otherBranchEntries: TimetableEntry[] = []
): { name: string; reason: string } | null {
  // Lab sessions strictly require a lab; theory classes prefer classroom first, then lab
  const allowedTypes = entry.isLab ? (["lab"] as const) : (["classroom", "lab"] as const);
  const combinedSchedule = [...timetable, ...otherBranchEntries];

  for (const targetType of allowedTypes) {
    const candidates = freeResources.filter((r) => r.type === targetType);
    for (const candidate of candidates) {
      if (isSameRoom(candidate.name, entry.room)) continue;
      if (!candidate.freeSlots.includes(entry.time)) continue;
      if (isResourceMarkedUnavailable(candidate.name, "room", entry.time, unavailabilities)) {
        continue;
      }
      if (isRoomBusyInSlot(candidate.name, entry.time, combinedSchedule, entry.id)) {
        continue;
      }

      const simulated = combinedSchedule.map((row) =>
        row.id === entry.id ? { ...row, room: candidate.name } : row
      );
      if (validateTimetable(simulated).length === 0) {
        const typeNote =
          candidate.type === "lab" ? "an equipped lab" : "a free classroom";
        return {
          name: candidate.name,
          reason: `${candidate.name} is ${typeNote} free during ${entry.time} with no booking clash.`,
        };
      }
    }
  }

  return null;
}

function findAlternateSlotReschedule(
  entry: TimetableEntry,
  timetable: TimetableEntry[],
  freeResources: FreeResource[],
  unavailabilities: UnavailabilityRecord[]
): RescheduleSuggestion | undefined {
  for (const altSlot of ALL_TIME_SLOTS) {
    if (altSlot === entry.time) continue;
    // Class must be free in altSlot
    if (isClassBusyInSlot(entry.className, altSlot, timetable, entry.id)) continue;

    // Faculty must be available (either original faculty is free in altSlot, or another free faculty)
    const facultyOk = isFacultyFreeInSlot(
      entry.faculty,
      altSlot,
      timetable,
      freeResources,
      unavailabilities,
      entry.id
    );
    if (!facultyOk) continue;

    // Find a suitable room/lab in altSlot
    const allowedTypes = entry.isLab ? (["lab"] as const) : (["classroom", "lab"] as const);
    for (const targetType of allowedTypes) {
      const candidates = freeResources.filter((r) => r.type === targetType);
      for (const roomCand of candidates) {
        if (!roomCand.freeSlots.includes(altSlot)) continue;
        if (isResourceMarkedUnavailable(roomCand.name, "room", altSlot, unavailabilities)) {
          continue;
        }
        if (isRoomBusyInSlot(roomCand.name, altSlot, timetable, entry.id)) continue;

        const simulated = timetable.map((row) =>
          row.id === entry.id
            ? { ...row, time: altSlot, room: roomCand.name }
            : row
        );
        if (validateTimetable(simulated).length === 0) {
          return {
            entryId: entry.id,
            newTime: altSlot,
            newRoom: roomCand.name,
            faculty: entry.faculty,
            reason: `${entry.className}, ${entry.faculty}, and ${roomCand.name} are all free at ${altSlot}.`,
          };
        }
      }
    }
  }
  return undefined;
}

function buildStudentNotice(actions: RescueAction[]): string {
  if (actions.length === 0) return "";

  const lines = actions.map((a) => {
    if (a.outcome === "unfixable") {
      return `• ${a.className} (${a.time}) – ${a.subject}: Temporarily on hold (no free replacement available). Further update shortly.`;
    }
    return `• ${a.className} (${a.time}) – ${a.subject}: ${a.changeSummary}.`;
  });

  return `📢 SCHEDORA — Class Update Notice\n${lines.join("\n")}\nPlease report accordingly.`;
}

export function applyRescheduleSuggestion(
  timetable: TimetableEntry[],
  suggestion: RescheduleSuggestion
): { updatedTimetable: TimetableEntry[]; clashes: Clash[]; studentNotice: string } {
  const updatedTimetable = timetable.map((row) => {
    if (row.id !== suggestion.entryId) return row;
    return {
      ...row,
      originalTime: row.originalTime ?? row.time,
      originalRoom: row.originalRoom ?? row.room,
      time: suggestion.newTime,
      room: suggestion.newRoom,
      status: "rescheduled" as const,
      changeNote: `Rescheduled: ${row.time} (${row.room}) → ${suggestion.newTime} (${suggestion.newRoom})`,
    };
  });

  const target = timetable.find((r) => r.id === suggestion.entryId);
  const clashes = validateTimetable(updatedTimetable);
  const studentNotice = target
    ? `📢 SCHEDORA — Class Update Notice\n• ${target.className} – ${target.subject} has been moved from ${target.time} (${target.room}) to ${suggestion.newTime} in ${suggestion.newRoom} with ${suggestion.faculty}.\nPlease report accordingly.`
    : "";

  return { updatedTimetable, clashes, studentNotice };
}

export function resolveDisruption(params: {
  message: string;
  currentTimetable: TimetableEntry[];
  freeResources: FreeResource[];
  unavailabilities: UnavailabilityRecord[];
  otherBranchEntries?: TimetableEntry[];
  pendingResource?: { name: string; type: "faculty" | "room" } | null;
  preParsed?: ParsedDisruption | null;
  usedLlm?: boolean;
}): RescueResponse {
  const {
    message,
    currentTimetable,
    freeResources,
    unavailabilities,
    otherBranchEntries = [],
    pendingResource,
    preParsed,
    usedLlm = false,
  } = params;

  const parsed =
    preParsed ??
    parseDisruptionMessage(message, currentTimetable, freeResources, pendingResource);

  if (parsed.status === "needs_clarification") {
    return {
      status: "needs_clarification",
      message: parsed.clarificationQuestion ?? "Could you clarify who or what is unavailable and from what time?",
      clarificationQuestion: parsed.clarificationQuestion,
      pendingResource:
        parsed.pendingResourceName && parsed.pendingResourceType
          ? { name: parsed.pendingResourceName, type: parsed.pendingResourceType }
          : null,
      affectedEntries: [],
      actions: [],
      updatedTimetable: currentTimetable,
      unavailabilities,
      clashes: validateTimetable(currentTimetable),
      studentNotice: "",
      usedLlm,
    };
  }

  const resourceName = parsed.resourceName!;
  const resourceType = parsed.resourceType!;
  const affectedSlots = parsed.affectedSlots ?? [];

  const nextUnavailabilities: UnavailabilityRecord[] = [
    ...unavailabilities,
    {
      resourceName,
      resourceType,
      slots: affectedSlots,
      rawMessage: message,
    },
  ];

  // Work on a mutable copy of the current timetable
  let workingTimetable: TimetableEntry[] = currentTimetable.map((row) => ({ ...row }));

  // Find all entries in workingTimetable impacted by this unavailability
  const affectedEntries = workingTimetable.filter((entry) => {
    if (!affectedSlots.includes(entry.time)) return false;
    if (resourceType === "faculty") {
      return entry.faculty.toLowerCase().trim() === resourceName.toLowerCase().trim();
    }
    return isSameRoom(entry.room, resourceName);
  });

  if (affectedEntries.length === 0) {
    return {
      status: "resolved",
      message: `No scheduled classes are affected by ${resourceName} being unavailable (${parsed.timeLabel}). Today's timetable remains clash-free.`,
      pendingResource: null,
      affectedEntries: [],
      actions: [],
      updatedTimetable: workingTimetable,
      unavailabilities: nextUnavailabilities,
      clashes: validateTimetable(workingTimetable),
      studentNotice: "",
      usedLlm,
    };
  }

  const actions: RescueAction[] = [];

  for (const entry of affectedEntries) {
    const wasEarlierFix = entry.status === "updated" || entry.status === "rescheduled";

    if (resourceType === "faculty") {
      const replacement = findBestFacultyReplacement(
        entry,
        workingTimetable,
        freeResources,
        nextUnavailabilities,
        otherBranchEntries
      );

      if (replacement) {
        const oldFaculty = entry.faculty;
        workingTimetable = workingTimetable.map((row) =>
          row.id === entry.id
            ? {
                ...row,
                originalFaculty: row.originalFaculty ?? row.faculty,
                faculty: replacement.name,
                status: "updated",
                changeNote: wasEarlierFix
                  ? `Repaired earlier fix: ${oldFaculty} → ${replacement.name}`
                  : `Faculty: ${oldFaculty} → ${replacement.name}`,
              }
            : row
        );

        actions.push({
          entryId: entry.id,
          className: entry.className,
          subject: entry.subject,
          time: entry.time,
          outcome: wasEarlierFix ? "repaired" : "fixed",
          changeSummary: `New faculty: ${replacement.name} (replacing ${oldFaculty}) in ${entry.room}`,
          reason: wasEarlierFix
            ? `Earlier fix using ${oldFaculty} is no longer valid. Repaired with ${replacement.name}: ${replacement.reason}`
            : replacement.reason,
          wasEarlierFix,
        });
      } else {
        workingTimetable = workingTimetable.map((row) =>
          row.id === entry.id
            ? {
                ...row,
                status: "unfixable",
                changeNote: `No free faculty available at ${entry.time}`,
              }
            : row
        );

        actions.push({
          entryId: entry.id,
          className: entry.className,
          subject: entry.subject,
          time: entry.time,
          outcome: "unfixable",
          changeSummary: `Cannot fix ${entry.className} ${entry.subject} (${entry.time})`,
          reason: `No free faculty is available during ${entry.time} without creating a clash.`,
          wasEarlierFix,
        });
      }
    } else {
      // Room or Lab unavailable
      const replacement = findBestRoomReplacement(
        entry,
        workingTimetable,
        freeResources,
        nextUnavailabilities,
        otherBranchEntries
      );

      if (replacement) {
        const oldRoom = entry.room;
        workingTimetable = workingTimetable.map((row) =>
          row.id === entry.id
            ? {
                ...row,
                originalRoom: row.originalRoom ?? row.room,
                room: replacement.name,
                status: "updated",
                changeNote: wasEarlierFix
                  ? `Repaired earlier fix: ${oldRoom} → ${replacement.name}`
                  : `Room: ${oldRoom} → ${replacement.name}`,
              }
            : row
        );

        actions.push({
          entryId: entry.id,
          className: entry.className,
          subject: entry.subject,
          time: entry.time,
          outcome: wasEarlierFix ? "repaired" : "fixed",
          changeSummary: `Moved to ${replacement.name} (from ${oldRoom}) with ${entry.faculty}`,
          reason: wasEarlierFix
            ? `Earlier fix using ${oldRoom} is no longer valid. Repaired with ${replacement.name}: ${replacement.reason}`
            : replacement.reason,
          wasEarlierFix,
        });
      } else {
        const rescheduleSuggestion = findAlternateSlotReschedule(
          entry,
          workingTimetable,
          freeResources,
          nextUnavailabilities
        );

        const labReason = entry.isLab
          ? `No lab is free during ${entry.time} (ordinary classrooms like Room 303 cannot host a lab session, and Lab 1 is only free at 12–1).`
          : `No free room is available during ${entry.time} without creating a clash.`;

        workingTimetable = workingTimetable.map((row) =>
          row.id === entry.id
            ? {
                ...row,
                status: "unfixable",
                changeNote: entry.isLab
                  ? `No free lab at ${entry.time}`
                  : `No free room at ${entry.time}`,
              }
            : row
        );

        actions.push({
          entryId: entry.id,
          className: entry.className,
          subject: entry.subject,
          time: entry.time,
          outcome: "unfixable",
          changeSummary: `Cannot fix ${entry.className} ${entry.subject} (${entry.time}) in the same slot`,
          reason: labReason,
          wasEarlierFix,
          rescheduleSuggestion,
        });
      }
    }
  }

  const clashes = validateTimetable(workingTimetable);
  const fixedCount = actions.filter((a) => a.outcome !== "unfixable").length;
  const unfixableCount = actions.filter((a) => a.outcome === "unfixable").length;

  let status: RescueResponse["status"] = "resolved";
  if (unfixableCount > 0 && fixedCount > 0) status = "partial";
  else if (unfixableCount > 0 && fixedCount === 0) status = "unfixable";

  const repairedCount = actions.filter((a) => a.wasEarlierFix && a.outcome === "repaired").length;
  const summaryParts: string[] = [];
  if (fixedCount > 0) {
    summaryParts.push(`Updated ${fixedCount} affected class${fixedCount > 1 ? "es" : ""} with zero clashes.`);
  }
  if (repairedCount > 0) {
    summaryParts.push(`Repaired ${repairedCount} earlier fix${repairedCount > 1 ? "es" : ""} that became invalid.`);
  }
  if (unfixableCount > 0) {
    const names = actions
      .filter((a) => a.outcome === "unfixable")
      .map((a) => `${a.className} ${a.subject} (${a.time})`)
      .join(", ");
    summaryParts.push(`No in-slot replacement available for: ${names}.`);
  }

  return {
    status,
    message: summaryParts.join(" "),
    pendingResource: null,
    affectedEntries,
    actions,
    updatedTimetable: workingTimetable,
    unavailabilities: nextUnavailabilities,
    clashes,
    studentNotice: buildStudentNotice(actions),
    usedLlm,
  };
}
