import { getModelApiKey } from "../env";
import { readDuePlans, type DuePlan } from "../notes/due";
import { parseModelContent } from "./model-draft";

const COMPLETIONS_URL = "https://api.x.ai/v1/chat/completions";
const MODEL_ID = "grok-4.7";
const DEFAULT_TIMEOUT_MS = 20_000;

export type DueOptions = {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  key?: string | null;
};

/**
 * Asks the model for plans the teacher already named with a date or time.
 * Returns nothing when the key is missing or the call fails. Writes nothing.
 * Does not log the note or the API key.
 */
export async function extractDuePlans(note: string, options: DueOptions): Promise<DuePlan[]> {
  const key = (options.key === undefined ? getModelApiKey() : options.key)?.trim();
  if (!key || !note.trim()) {
    return [];
  }
  const fetchImpl = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const system = [
    "Read one classroom note.",
    "If the teacher says they want to do something on a date or at a time, copy that plan.",
    "Return JSON only: {\"due\":[{\"text\":string,\"when\":string}]}",
    "text is the thing they will do, in their words. when is the date or time they said, in their words.",
    "If they did not name a date or a time, return {\"due\":[]}.",
    "Do not invent a plan. Do not assign a level.",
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
          { role: "user", content: note },
        ],
      }),
    });
    if (!response.ok) {
      return [];
    }
    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: unknown } }>;
    };
    const content = payload.choices?.[0]?.message?.content;
    if (typeof content !== "string") {
      return [];
    }
    return readDuePlans(parseModelContent(content), note);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}
