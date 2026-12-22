import type { FreeResource, TimetableEntry } from "./types.ts";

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

export const INITIAL_FREE_RESOURCES: FreeResource[] = [
  {
    name: "Joshi",
    type: "faculty",
    freeSlots: ["10-11", "11-12"], // 10-12
  },
  {
    name: "Deshmukh",
    type: "faculty",
    freeSlots: ["11-12", "12-1"], // 11-1
  },
  {
    name: "Kulkarni",
    type: "faculty",
    freeSlots: ["12-1"], // 12-1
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

export function cloneInitialTimetable(): TimetableEntry[] {
  return INITIAL_TIMETABLE.map((entry) => ({ ...entry }));
}
