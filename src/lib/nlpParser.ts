import { ALL_TIME_SLOTS } from "./sampleData.ts";
import type { FreeResource, ParsedDisruption, TimetableEntry } from "./types.ts";

/**
 * Convert a 12-hour college hour (e.g. 10, 11, 12, 1, 2) to a monotonic 24h-like number.
 * Hours 1..6 are treated as afternoon (13..18).
 */
export function normalizeCollegeHour(hour: number): number {
  if (hour >= 1 && hour <= 6) return hour + 12;
  return hour;
}

export function parseSlotRange(slot: string): { start: number; end: number } {
  const [rawStart, rawEnd] = slot.split("-").map((s) => Number(s.trim()));
  return {
    start: normalizeCollegeHour(rawStart),
    end: normalizeCollegeHour(rawEnd),
  };
}

function normalizeRoomToken(value: string): string {
  return value.toLowerCase().replace(/^room\s+/, "").trim();
}

export function isSameRoom(a: string, b: string): boolean {
  return normalizeRoomToken(a) === normalizeRoomToken(b);
}

/**
 * Collect all known faculty and room names from both the timetable and free-resource list.
 */
export function collectKnownResources(
  timetable: TimetableEntry[],
  freeResources: FreeResource[]
): { faculty: string[]; rooms: string[] } {
  const facultySet = new Set<string>();
  const roomSet = new Set<string>();

  for (const row of timetable) {
    facultySet.add(row.faculty);
    roomSet.add(row.room);
  }
  for (const res of freeResources) {
    if (res.type === "faculty") {
      facultySet.add(res.name);
    } else {
      roomSet.add(res.name);
    }
  }

  return {
    faculty: Array.from(facultySet),
    rooms: Array.from(roomSet),
  };
}

function findMentionedResource(
  message: string,
  timetable: TimetableEntry[],
  freeResources: FreeResource[]
): { name: string; type: "faculty" | "room" } | null {
  const lower = message.toLowerCase();
  const { faculty, rooms } = collectKnownResources(timetable, freeResources);

  // Check rooms first (e.g., "Lab 2", "Room 303", "302", "Lab 1")
  const sortedRooms = [...rooms].sort((a, b) => b.length - a.length);
  for (const room of sortedRooms) {
    const escaped = room.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const shortToken = normalizeRoomToken(room).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const fullRegex = new RegExp(`\\b${escaped}\\b`, "i");
    const shortRegex = new RegExp(`\\b(?:room\\s*)?${shortToken}\\b`, "i");
    if (fullRegex.test(lower) || (shortToken.length >= 3 && shortRegex.test(lower))) {
      return { name: room, type: "room" };
    }
  }

  // Check faculty names
  const sortedFaculty = [...faculty].sort((a, b) => b.length - a.length);
  for (const person of sortedFaculty) {
    const escaped = person.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`\\b${escaped}\\b`, "i");
    if (regex.test(lower)) {
      return { name: person, type: "faculty" };
    }
  }

  return null;
}

/**
 * Parse natural language time expressions like:
 * - "after 11", "post 11", "from 11", "11 onwards"
 * - "before 12"
 * - "today", "all day", "full day", "whole day"
 * - "10-12", "11 to 1", "at 11", "11-12"
 */
export function parseTimeExpression(
  message: string,
  allSlots: readonly string[] = ALL_TIME_SLOTS
): { slots: string[]; label: string } | null {
  const lower = message.toLowerCase();

  // Explicit range like "10-12", "11 to 1", "10:00 to 11:00", "10 am to 11 am", "between 10 and 11"
  const rangeMatch =
    lower.match(
      /\b(\d{1,2})(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)?\s*(?:-|–|—|to)\s*(\d{1,2})(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)?\b/
    ) ??
    lower.match(
      /\bbetween\s+(\d{1,2})(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)?\s+and\s+(\d{1,2})(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)?\b/
    );
  if (rangeMatch) {
    const startH = normalizeCollegeHour(Number(rangeMatch[1]));
    const endH = normalizeCollegeHour(Number(rangeMatch[2]));
    const matched = allSlots.filter((slot) => {
      const { start, end } = parseSlotRange(slot);
      return start >= startH && end <= endH;
    });
    if (matched.length > 0) {
      return { slots: matched, label: `${rangeMatch[1]}–${rangeMatch[2]}` };
    }
  }

  // "after 11", "post 11", "from 11", "11 onwards", "since 11"
  const afterMatch = lower.match(
    /(?:\b(?:after|post|from|since)\s+(\d{1,2})\b|\b(\d{1,2})\s+onwards\b)/
  );
  if (afterMatch) {
    const hourVal = Number(afterMatch[1] ?? afterMatch[2]);
    const cutoff = normalizeCollegeHour(hourVal);
    const matched = allSlots.filter((slot) => parseSlotRange(slot).start >= cutoff);
    return { slots: matched, label: `from ${hourVal} onwards` };
  }

  // "before 12", "until 12", "till 12"
  const beforeMatch = lower.match(/\b(?:before|until|till)\s+(\d{1,2})\b/);
  if (beforeMatch) {
    const hourVal = Number(beforeMatch[1]);
    const cutoff = normalizeCollegeHour(hourVal);
    const matched = allSlots.filter((slot) => parseSlotRange(slot).end <= cutoff);
    return { slots: matched, label: `before ${hourVal}` };
  }

  // "at 11", "during 11", "in 11"
  const atMatch = lower.match(/\b(?:at|during|in)\s+(\d{1,2})\b/);
  if (atMatch) {
    const hourVal = Number(atMatch[1]);
    const targetStart = normalizeCollegeHour(hourVal);
    const matched = allSlots.filter((slot) => parseSlotRange(slot).start === targetStart);
    if (matched.length > 0) {
      return { slots: matched, label: `at ${hourVal}` };
    }
  }

  // Full day phrases
  if (/\b(today|all\s*day|full\s*day|whole\s*day|entire\s*day)\b/.test(lower)) {
    return { slots: [...allSlots], label: "all day" };
  }

  // Bare single hour if user is replying to a clarification like just "11"
  const bareHour = lower.trim().match(/^(\d{1,2})$/);
  if (bareHour) {
    const hourVal = Number(bareHour[1]);
    const targetStart = normalizeCollegeHour(hourVal);
    const matched = allSlots.filter((slot) => parseSlotRange(slot).start === targetStart);
    if (matched.length > 0) {
      return { slots: matched, label: `at ${hourVal}` };
    }
  }

  return null;
}

export function parseDisruptionMessage(
  message: string,
  timetable: TimetableEntry[],
  freeResources: FreeResource[],
  pendingResource?: { name: string; type: "faculty" | "room" } | null
): ParsedDisruption {
  const trimmed = message.trim();
  if (!trimmed) {
    return {
      status: "needs_clarification",
      clarificationQuestion:
        "Please describe what went wrong (for example: \"Patil sir is on leave after 11\" or \"Lab 2 PCs are down today\").",
    };
  }

  const mentioned = findMentionedResource(trimmed, timetable, freeResources);
  const resolvedResource = mentioned ?? pendingResource ?? null;

  if (!resolvedResource) {
    const { faculty, rooms } = collectKnownResources(timetable, freeResources);
    return {
      status: "needs_clarification",
      clarificationQuestion: `Which teacher or room is unavailable? Known faculty: ${faculty.join(", ")}. Known rooms: ${rooms.join(", ")}.`,
    };
  }

  const timeParsed = parseTimeExpression(trimmed);
  if (!timeParsed) {
    return {
      status: "needs_clarification",
      pendingResourceName: resolvedResource.name,
      pendingResourceType: resolvedResource.type,
      clarificationQuestion: `From what time is ${resolvedResource.name} unavailable (for example: "after 11", "11-12", or "today")?`,
    };
  }

  return {
    status: "ok",
    resourceName: resolvedResource.name,
    resourceType: resolvedResource.type,
    affectedSlots: timeParsed.slots,
    timeLabel: timeParsed.label,
    reasonSummary: `${resolvedResource.name} unavailable (${timeParsed.label})`,
  };
}
