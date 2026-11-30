import { contentWords } from "./shape-draft";
import type { StudentRecord } from "../register/class";

const MAX_SENTENCE = 2000;
const MAX_INSTRUCTION = 500;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function containsTerm(text: string, term: string): boolean {
  return new RegExp(`(?<![A-Za-z0-9])${escapeRegExp(term)}(?![A-Za-z0-9])`, "i").test(text);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function rewriteFromBody(body: unknown): { sentence: string; instruction: string } | null {
  if (!isRecord(body) || typeof body.sentence !== "string" || typeof body.instruction !== "string") {
    return null;
  }
  const sentence = body.sentence.trim();
  const instruction = body.instruction.trim();
  if (!sentence || !instruction || sentence.length > MAX_SENTENCE || instruction.length > MAX_INSTRUCTION) {
    return null;
  }
  return { sentence, instruction };
}

function namesIn(text: string, roster: readonly StudentRecord[]): string[] {
  const labels: string[] = [];
  const firstCounts = new Map<string, number>();
  for (const student of roster) {
    const key = student.firstName.toLocaleLowerCase("en-US");
    firstCounts.set(key, (firstCounts.get(key) ?? 0) + 1);
  }
  const seenFirst = new Set<string>();
  for (const student of roster) {
    if (containsTerm(text, student.displayName)) {
      labels.push(student.displayName);
      continue;
    }
    const key = student.firstName.toLocaleLowerCase("en-US");
    if ((firstCounts.get(key) ?? 0) === 1 && containsTerm(text, student.firstName)) {
      labels.push(student.firstName);
      continue;
    }
    if ((firstCounts.get(key) ?? 0) > 1 && !seenFirst.has(key) && containsTerm(text, student.firstName)) {
      seenFirst.add(key);
      labels.push(student.firstName);
    }
  }
  return labels;
}

/**
 * Keep a rewrite only when it still names the same children and keeps the teacher's words
 * unless the instruction itself changes that word.
 */
export function readRewriteCandidate(
  payload: unknown,
  sentence: string,
  instruction: string,
  roster: readonly StudentRecord[],
): string | null {
  if (!isRecord(payload) || typeof payload.candidate !== "string") {
    return null;
  }
  const candidate = payload.candidate.replace(/\s+/g, " ").trim();
  if (!candidate || candidate.length > MAX_SENTENCE) {
    return null;
  }
  const sourceNames = namesIn(sentence, roster);
  const candidateNames = namesIn(candidate, roster);
  const sourceKey = sourceNames.map((name) => name.toLocaleLowerCase("en-US"));
  const candidateKey = candidateNames.map((name) => name.toLocaleLowerCase("en-US"));
  if (sourceKey.some((name) => !candidateKey.includes(name)) || candidateKey.some((name) => !sourceKey.includes(name))) {
    return null;
  }
  const asked = instruction.toLocaleLowerCase("en-US");
  const required = contentWords(sentence).filter((word) => !asked.includes(word));
  if (!required.every((word) => candidate.toLocaleLowerCase("en-US").includes(word))) {
    return null;
  }
  return candidate;
}
