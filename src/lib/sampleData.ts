import type { BranchTimetable, FreeResource, TimetableEntry } from "./types.ts";

export const ALL_TIME_SLOTS = ["10-11", "11-12", "12-1"] as const;

export const INITIAL_TIMETABLE: TimetableEntry[] = [
  {
    id: "slot-1",
    time: "10-11",
    className: "SY-A",
    subject: "DSA",
    faculty: "Patil",
    room: "301",
    isLab: false,
    status: "original",
  },
  {
    id: "slot-2",
    time: "11-12",
    className: "SY-A",
    subject: "DBMS Lab",
    faculty: "Kulkarni",
    room: "Lab 2",
    isLab: true,
    status: "original",
  },
  {
    id: "slot-3",
    time: "11-12",
    className: "SY-B",
    subject: "DSA",
    faculty: "Patil",
    room: "302",
    isLab: false,
    status: "original",
  },
  {
    id: "slot-4",
    time: "12-1",
    className: "SY-B",
    subject: "Maths",
    faculty: "Joshi",
    room: "302",
    isLab: false,
    status: "original",
  },
];

export const INITIAL_IT_TIMETABLE: TimetableEntry[] = [
  {
    id: "it-slot-1",
    time: "10-11",
    className: "SY-IT",
    subject: "CN",
    faculty: "Deshmukh",
    room: "401",
    isLab: false,
    status: "original",
  },
  {
    id: "it-slot-2",
    time: "11-12",
    className: "TY-IT",
    subject: "OS",
    faculty: "Kale",
    room: "402",
    isLab: false,
    status: "original",
  },
  {
    id: "it-slot-3",
    time: "12-1",
    className: "SY-IT",
    subject: "Web Tech Lab",
    faculty: "More",
    room: "Lab 3",
    isLab: true,
    status: "original",
  },
];

export const INITIAL_FREE_RESOURCES: FreeResource[] = [
  {
    name: "Joshi",
    type: "faculty",
    freeSlots: ["10-11", "11-12"], // 10-12
    subjects: ["Maths", "DSA"],
  },
  {
    name: "Deshmukh",
    type: "faculty",
    freeSlots: ["11-12", "12-1"], // 11-1
    subjects: ["DSA", "CN", "OS"],
  },
  {
    name: "Kulkarni",
    type: "faculty",
    freeSlots: ["12-1"], // 12-1
    subjects: ["DBMS Lab", "DBMS"],
  },
  {
    name: "Room 303",
    type: "classroom",
    freeSlots: ["10-11", "11-12", "12-1"], // 10-1
  },
  {
    name: "Lab 1",
    type: "lab",
    freeSlots: ["12-1"], // 12-1
  },
];

export const INITIAL_BRANCHES: BranchTimetable[] = [
  {
    id: "cs",
    name: "Computer Science",
    shortCode: "CS",
    description: "AIgnite 2026 Demo Benchmark Timetable",
    isDemo: true,
    entries: INITIAL_TIMETABLE,
  },
  {
    id: "it",
    name: "Information Technology",
    shortCode: "IT",
    description: "Shared faculty & room pool with CS",
    isDemo: false,
    entries: INITIAL_IT_TIMETABLE,
  },
];

export function cloneInitialTimetable(): TimetableEntry[] {
  return INITIAL_TIMETABLE.map((entry) => ({ ...entry }));
}

export function cloneInitialResources(): FreeResource[] {
  return INITIAL_FREE_RESOURCES.map((res) => ({
    ...res,
    freeSlots: [...res.freeSlots],
    subjects: res.subjects ? [...res.subjects] : undefined,
  }));
}

export function cloneInitialBranches(): BranchTimetable[] {
  return INITIAL_BRANCHES.map((branch) => ({
    ...branch,
    entries: branch.entries.map((entry) => ({ ...entry })),
  }));
}
