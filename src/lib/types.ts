export type ResourceKind = "faculty" | "classroom" | "lab";

export interface TimetableEntry {
  id: string;
  time: string; // e.g. "10-11", "11-12", "12-1"
  className: string;
  subject: string;
  faculty: string;
  room: string;
  isLab: boolean;
  status: "original" | "updated" | "unfixable" | "rescheduled";
  changeNote?: string;
  originalFaculty?: string;
  originalRoom?: string;
  originalTime?: string;
}

export interface FreeResource {
  name: string;
  type: ResourceKind;
  freeSlots: string[];
  /** Subjects a faculty member can teach (shown & editable in shared availability pool). */
  subjects?: string[];
}

export interface BranchTimetable {
  id: string;
  name: string;
  shortCode: string;
  description?: string;
  isDemo?: boolean;
  entries: TimetableEntry[];
}

export interface UnavailabilityRecord {
  resourceName: string;
  resourceType: "faculty" | "room";
  slots: string[];
  rawMessage: string;
}

export interface Clash {
  time: string;
  kind: "faculty" | "class" | "room";
  resource: string;
  entryIds: string[];
  message: string;
}

export interface RescheduleSuggestion {
  entryId: string;
  newTime: string;
  newRoom: string;
  faculty: string;
  reason: string;
}

export interface RescueAction {
  entryId: string;
  className: string;
  subject: string;
  time: string;
  outcome: "fixed" | "repaired" | "unfixable";
  changeSummary: string;
  reason: string;
  wasEarlierFix?: boolean;
  rescheduleSuggestion?: RescheduleSuggestion;
}

export interface ParsedDisruption {
  status: "ok" | "needs_clarification";
  clarificationQuestion?: string;
  pendingResourceName?: string;
  pendingResourceType?: "faculty" | "room";
  resourceName?: string;
  resourceType?: "faculty" | "room";
  affectedSlots?: string[];
  timeLabel?: string;
  reasonSummary?: string;
}

export interface RescueResponse {
  status: "resolved" | "partial" | "unfixable" | "needs_clarification";
  message: string;
  clarificationQuestion?: string;
  pendingResource?: {
    name: string;
    type: "faculty" | "room";
  } | null;
  affectedEntries: TimetableEntry[];
  actions: RescueAction[];
  updatedTimetable: TimetableEntry[];
  unavailabilities: UnavailabilityRecord[];
  clashes: Clash[];
  studentNotice: string;
  usedLlm: boolean;
}
