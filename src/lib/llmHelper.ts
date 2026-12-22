import { collectKnownResources, parseTimeExpression } from "./nlpParser";
import { FreeResource, ParsedDisruption, TimetableEntry } from "./types";

/**
 * Optional LLM-assisted parser using GEMINI_API_KEY or OPENAI_API_KEY if configured.
 * Always falls back to null so the deterministic NLP parser handles it reliably.
 */
export async function tryLlmParseDisruption(
  message: string,
  timetable: TimetableEntry[],
  freeResources: FreeResource[],
  pendingResource?: { name: string; type: "faculty" | "room" } | null
): Promise<ParsedDisruption | null> {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (!geminiKey && !openaiKey) return null;

  const { faculty, rooms } = collectKnownResources(timetable, freeResources);
  const systemPrompt = [
    "You extract timetable disruption details from a coordinator's message.",
    `Known faculty: ${faculty.join(", ")}.`,
    `Known rooms/labs: ${rooms.join(", ")}.`,
    pendingResource
      ? `Earlier context: pending resource is ${pendingResource.name} (${pendingResource.type}).`
      : "",
    'Return ONLY valid JSON: {"status":"ok"|"needs_clarification","resourceName":string|null,"resourceType":"faculty"|"room"|null,"timePhrase":string|null,"clarificationQuestion":string|null}.',
    "Do NOT guess if the resource or time is missing; set status to needs_clarification.",
  ]
    .filter(Boolean)
    .join(" ");

  try {
    let rawJsonText = "";

    if (geminiKey) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [{ text: `${systemPrompt}\n\nMessage: "${message}"` }],
              },
            ],
            generationConfig: { responseMimeType: "application/json", temperature: 0 },
          }),
        }
      );
      if (!res.ok) return null;
      const data = await res.json();
      rawJsonText = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    } else if (openaiKey) {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          temperature: 0,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: message },
          ],
        }),
      });
      if (!res.ok) return null;
      const data = await res.json();
      rawJsonText = data?.choices?.[0]?.message?.content ?? "";
    }

    if (!rawJsonText) return null;
    const parsed = JSON.parse(rawJsonText);

    if (parsed.status === "needs_clarification") {
      return {
        status: "needs_clarification",
        clarificationQuestion:
          parsed.clarificationQuestion ||
          "Could you clarify which teacher/room is unavailable and from what time?",
        pendingResourceName: parsed.resourceName ?? pendingResource?.name,
        pendingResourceType: parsed.resourceType ?? pendingResource?.type,
      };
    }

    if (!parsed.resourceName || !parsed.resourceType || !parsed.timePhrase) {
      return null;
    }

    const timeResult = parseTimeExpression(String(parsed.timePhrase));
    if (!timeResult) return null;

    return {
      status: "ok",
      resourceName: parsed.resourceName,
      resourceType: parsed.resourceType,
      affectedSlots: timeResult.slots,
      timeLabel: timeResult.label,
      reasonSummary: `${parsed.resourceName} unavailable (${timeResult.label})`,
    };
  } catch {
    return null;
  }
}
