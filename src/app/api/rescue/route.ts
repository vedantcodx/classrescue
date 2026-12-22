import { NextRequest, NextResponse } from "next/server";
import { tryLlmParseDisruption } from "@/lib/llmHelper";
import { INITIAL_FREE_RESOURCES } from "@/lib/sampleData";
import { resolveDisruption } from "@/lib/solver";
import { FreeResource, TimetableEntry, UnavailabilityRecord } from "@/lib/types";

interface RescueRequestBody {
  message: string;
  currentTimetable: TimetableEntry[];
  freeResources?: FreeResource[];
  unavailabilities?: UnavailabilityRecord[];
  otherBranchEntries?: TimetableEntry[];
  pendingResource?: { name: string; type: "faculty" | "room" } | null;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as RescueRequestBody;

    if (!body || typeof body.message !== "string" || !Array.isArray(body.currentTimetable)) {
      return NextResponse.json(
        { error: "Invalid request payload. Expected message and currentTimetable." },
        { status: 400 }
      );
    }

    const freeResources = body.freeResources ?? INITIAL_FREE_RESOURCES;
    const unavailabilities = body.unavailabilities ?? [];

    const llmParsed = await tryLlmParseDisruption(
      body.message,
      body.currentTimetable,
      freeResources,
      body.pendingResource ?? null
    );

    const result = resolveDisruption({
      message: body.message,
      currentTimetable: body.currentTimetable,
      freeResources,
      unavailabilities,
      otherBranchEntries: body.otherBranchEntries ?? [],
      pendingResource: body.pendingResource ?? null,
      preParsed: llmParsed,
      usedLlm: Boolean(llmParsed),
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("Error in /api/rescue:", error);
    return NextResponse.json(
      { error: "Failed to process timetable disruption." },
      { status: 500 }
    );
  }
}
