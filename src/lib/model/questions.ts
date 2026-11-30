import { getModelApiKey } from "../env";

const COMPLETIONS_URL = "https://api.x.ai/v1/chat/completions";
const MODEL_ID = "grok-4.7";
const DEFAULT_TIMEOUT_MS = 20_000;

export type NextQuestion = {
  studentId: string;
  activity: string;
};

export type QuestionOptions = {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  key?: string | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * One next-class question per student. Returns nothing on failure and writes nothing.
 * Does not log the activity or the API key.
 */
export async function nextClassQuestions(
  students: readonly NextQuestion[],
  options: QuestionOptions,
): Promise<Record<string, string>> {
  const key = (options.key === undefined ? getModelApiKey() : options.key)?.trim();
  if (!key || students.length === 0) {
    return {};
  }
  const allowed = new Set(students.map((student) => student.studentId));
  const fetchImpl = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const system = [
    "Write one short question for the next class from each student's last activity.",
    "Return JSON only: {\"questions\":[{\"studentId\":string,\"question\":string}]}",
    "Use only the activity given. Do not assign a level. Do not invent a new activity.",
  ].join(" ");
  const packed = students.map((student) => `${student.studentId}: ${student.activity}`).join("\n");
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
      return {};
    }
    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: unknown } }>;
    };
    const content = payload.choices?.[0]?.message?.content;
    if (typeof content !== "string") {
      return {};
    }
    const trimmed = content.trim();
    const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
    const parsed = JSON.parse(fenced?.[1] ?? trimmed) as unknown;
    if (!isRecord(parsed) || !Array.isArray(parsed.questions)) {
      return {};
    }
    const questions: Record<string, string> = {};
    for (const item of parsed.questions) {
      if (!isRecord(item) || typeof item.studentId !== "string" || typeof item.question !== "string") {
        continue;
      }
      const question = item.question.replace(/\s+/g, " ").trim();
      if (!allowed.has(item.studentId) || !question || question.length > 240) {
        continue;
      }
      questions[item.studentId] = question;
    }
    return questions;
  } catch {
    return {};
  } finally {
    clearTimeout(timer);
  }
}
