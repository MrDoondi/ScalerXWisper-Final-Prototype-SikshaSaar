import { getModelApiKey } from "../env";
import type { StudentRecord } from "../register/class";
import { readRewriteCandidate } from "../notes/rewrite";
import { parseModelContent } from "./model-draft";

const COMPLETIONS_URL = "https://api.x.ai/v1/chat/completions";
const MODEL_ID = "grok-4.7";
const DEFAULT_TIMEOUT_MS = 20_000;

export type RewriteOptions = {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  key?: string | null;
  roster?: readonly StudentRecord[];
};

/**
 * Asks for one rewrite. Returns null on any failure and writes nothing.
 * Does not log the sentence, the instruction, or the API key.
 */
export async function rewriteSentence(
  sentence: string,
  instruction: string,
  options: RewriteOptions,
): Promise<string | null> {
  const key = (options.key === undefined ? getModelApiKey() : options.key)?.trim();
  if (!key) {
    return null;
  }
  const fetchImpl = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const system = [
    "Rewrite one classroom sentence as the teacher asked. Return JSON only:",
    '{"candidate":string}',
    "Keep the children's names. Keep science words and Hinglish unless the instruction changes that word.",
    "Do not add a child who was not named. Do not assign a level.",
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
          { role: "user", content: `Sentence:\n${sentence}\n\nInstruction:\n${instruction}` },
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
    return readRewriteCandidate(parseModelContent(content), sentence, instruction, options.roster ?? []);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
