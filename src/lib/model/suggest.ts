import type { HpcNote } from "../reports/hpc-cues";
import { parseModelContent } from "./model-draft";

const COMPLETIONS_URL = "https://api.x.ai/v1/chat/completions";
const MODEL_ID = "grok-4.7";
const DEFAULT_TIMEOUT_MS = 20_000;

export type SuggestOptions = {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  key?: string | null;
};

/**
 * Asks for extra HPC suggestions. Returns null on any failure.
 * Does not log the notes or the API key.
 */
export async function extractCueSuggestions(
  notes: readonly HpcNote[],
  options: SuggestOptions,
): Promise<unknown | null> {
  const key = options.key?.trim();
  if (!key || notes.length === 0) {
    return null;
  }
  const fetchImpl = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const system = [
    "Read saved classroom notes and return JSON only:",
    '{"suggestions":[{"noteId":string,"quote":string,"label":string,"band":"good"|"developing"|"support"}]}',
    "quote must be copied exactly from that note. label must appear inside quote.",
    "Do not invent a note id, a quote, or a level.",
  ].join(" ");
  const packed = notes.map((note) => `${note.id}: ${note.text}`).join("\n");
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
          { role: "user", content: packed },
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
    return parseModelContent(content);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
