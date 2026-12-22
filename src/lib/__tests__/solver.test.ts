import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cloneInitialTimetable, INITIAL_FREE_RESOURCES } from "../sampleData.ts";
import { applyRescheduleSuggestion, resolveDisruption, validateTimetable } from "../solver.ts";

describe("ClassRescue Solver & NLP", () => {
  it("resolves 'Patil sir is on leave after 11' and 'Patil sir won't be there post 11' identically", () => {
    const r1 = resolveDisruption({
      message: "Patil sir is on leave after 11",
      currentTimetable: cloneInitialTimetable(),
      freeResources: INITIAL_FREE_RESOURCES,
      unavailabilities: [],
    });

    const r2 = resolveDisruption({
      message: "Patil sir won't be there post 11",
      currentTimetable: cloneInitialTimetable(),
      freeResources: INITIAL_FREE_RESOURCES,
      unavailabilities: [],
    });

    assert.equal(r1.status, "resolved");
    assert.equal(r2.status, "resolved");
    assert.equal(r1.clashes.length, 0);
    assert.equal(r2.clashes.length, 0);

    // 10-11 SY-A DSA must remain untouched
    const sya10 = r1.updatedTimetable.find((x) => x.id === "slot-1");
    assert.equal(sya10?.faculty, "Patil");
    assert.equal(sya10?.status, "original");

    // 11-12 SY-B DSA must be updated with a free faculty (Joshi or Deshmukh)
    const syb11 = r1.updatedTimetable.find((x) => x.id === "slot-3");
    assert.notEqual(syb11?.faculty, "Patil");
    assert.equal(syb11?.status, "updated");
    assert.match(r1.studentNotice, /SY-B/);
    assert.match(r1.studentNotice, /11-12/);
  });

  it("asks for clarification when time is missing instead of guessing", () => {
    const ask = resolveDisruption({
      message: "Patil sir is on leave",
      currentTimetable: cloneInitialTimetable(),
      freeResources: INITIAL_FREE_RESOURCES,
      unavailabilities: [],
    });

    assert.equal(ask.status, "needs_clarification");
    assert.equal(ask.pendingResource?.name, "Patil");

    const followUp = resolveDisruption({
      message: "after 11",
      currentTimetable: ask.updatedTimetable,
      freeResources: INITIAL_FREE_RESOURCES,
      unavailabilities: ask.unavailabilities,
      pendingResource: ask.pendingResource,
    });

    assert.equal(followUp.status, "resolved");
    assert.equal(followUp.clashes.length, 0);
    assert.equal(followUp.updatedTimetable.find((x) => x.id === "slot-3")?.status, "updated");
  });

  it("handles second disruption 'Lab 2 PCs are down today' without putting a lab in Room 303", () => {
    const step1 = resolveDisruption({
      message: "Patil sir is on leave after 11",
      currentTimetable: cloneInitialTimetable(),
      freeResources: INITIAL_FREE_RESOURCES,
      unavailabilities: [],
    });

    const step2 = resolveDisruption({
      message: "Lab 2 PCs are down today",
      currentTimetable: step1.updatedTimetable,
      freeResources: INITIAL_FREE_RESOURCES,
      unavailabilities: step1.unavailabilities,
    });

    assert.equal(step2.status, "unfixable");
    assert.equal(step2.clashes.length, 0);

    // Earlier fix for SY-B DSA remains intact
    const syb11 = step2.updatedTimetable.find((x) => x.id === "slot-3");
    assert.equal(syb11?.status, "updated");

    // SY-A DBMS Lab is marked unfixable in-slot (never assigned to Room 303)
    const dbmsLab = step2.updatedTimetable.find((x) => x.id === "slot-2");
    assert.equal(dbmsLab?.status, "unfixable");
    assert.equal(dbmsLab?.room, "Lab 2");

    // Alternate slot reschedule suggestion (12-1 in Lab 1) is available & clash-free
    const suggestion = step2.actions[0]?.rescheduleSuggestion;
    assert.ok(suggestion);
    assert.equal(suggestion.newTime, "12-1");
    assert.equal(suggestion.newRoom, "Lab 1");

    const rescheduled = applyRescheduleSuggestion(step2.updatedTimetable, suggestion);
    assert.equal(rescheduled.clashes.length, 0);
  });

  it("repairs an earlier fix when a second disruption invalidates it", () => {
    const step1 = resolveDisruption({
      message: "Patil sir is on leave after 11",
      currentTimetable: cloneInitialTimetable(),
      freeResources: INITIAL_FREE_RESOURCES,
      unavailabilities: [],
    });

    // Joshi was assigned to 11-12 SY-B DSA; now Joshi takes leave today
    const step2 = resolveDisruption({
      message: "Joshi is on leave today",
      currentTimetable: step1.updatedTimetable,
      freeResources: INITIAL_FREE_RESOURCES,
      unavailabilities: step1.unavailabilities,
    });

    assert.equal(step2.status, "resolved");
    assert.equal(step2.clashes.length, 0);
    assert.ok(step2.actions.some((a) => a.outcome === "repaired"));

    const syb11 = step2.updatedTimetable.find((x) => x.id === "slot-3");
    assert.equal(syb11?.faculty, "Deshmukh");
  });

  it("detects faculty, class, and room clashes deterministically", () => {
    const bad = cloneInitialTimetable();
    bad[1].faculty = "Patil"; // Same faculty at 11-12 as slot-3
    const clashes = validateTimetable(bad);
    assert.ok(clashes.some((c) => c.kind === "faculty" && c.time === "11-12"));
  });
});
