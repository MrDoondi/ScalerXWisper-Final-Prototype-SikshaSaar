import { parseModelContent, readModelPayload } from "./model-draft";
import type { ClassDraft } from "../notes/types";
import type { StudentRecord } from "../register/class";

const COMPLETIONS_URL = "https://api.x.ai/v1/chat/completions";
const MODEL_ID = "grok-4.7";
const DEFAULT_TIMEOUT_MS = 20_000;

export type ModelExtractOptions = {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  key?: string | null;
};

function rosterLines(roster: StudentRecord[]): string {
  return roster.map((student) => `${student.id}: ${student.displayName}`).join("\n");
}

/**
 * Grok chat completions. Returns null on any failure.
 * Does not log the note, roster names, or the API key.
 */
export async function extractModelDraft(
  note: string,
  roster: StudentRecord[],
  options: ModelExtractOptions,
): Promise<{ draft: ClassDraft; heard: string } | null> {
  const key = options.key?.trim();
  if (!key) {
    return null;
  }
  const fetchImpl = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const system = [
    "Turn one classroom note into JSON with this shape only:",
    '{"heard":string,"activity":string,"interaction":"discussion"|"debate"|"roleplay"|"lab"|"dramatic_presentation"|"unspecified","cards":[{"text":string,"studentIds":string[]}]}',
    "activity is one proper sentence for the class moment. Name the work the class did, not one child.",
    "You may join the teacher's words into that sentence. Do not add a fact they did not say.",
    "One card for each named child. A sentence that names two children stays one card with both ids.",
    "Rewrite each card as one clear sentence, but keep every science word and Hinglish word from that child's line.",
    "studentIds must be roster ids. Never invent an id. If a first name matches two students, use an empty studentIds list.",
    "heard repeats the class moment and each child you named, in the teacher's words.",
    "If the note says the class or everyone and names no student, return an empty cards list.",
    "Do not assign a level.",
  ].join(" ");
  try {
    const response = await fetchImpl(COMPLETIONS_URL, {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL_ID,
        temperature: 0,
        messages: [
          { role: "system", content: system },
          { role: "user", content: `Roster:\n${rosterLines(roster)}\n\nNote:\n${note}` },
        ],
      }),
    });
    if (!response.ok) {
      return null;
    }
    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: unknown } }>;
    };
    const content = payload.choices?.[0]?.message?.content;
    if (typeof content !== "string") {
      return null;
    }
    return readModelPayload(parseModelContent(content), note, roster);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
