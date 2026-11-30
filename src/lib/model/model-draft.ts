import { wordingFlags } from "../notes/build-draft";
import { isGroundedRewrite } from "../notes/shape-draft";
import type { ClassDraft, DraftCard, Interaction } from "../notes/types";
import type { StudentRecord } from "../register/class";

const INTERACTIONS = new Set<Interaction>([
  "discussion",
  "debate",
  "roleplay",
  "lab",
  "dramatic_presentation",
  "unspecified",
]);

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function containsTerm(text: string, term: string): boolean {
  const pattern = new RegExp(`(?<![A-Za-z0-9])${escapeRegExp(term)}(?![A-Za-z0-9])`, "i");
  return pattern.test(text);
}

function normalize(value: string): string {
  return value.replace(/\s+/g, " ").trim().toLocaleLowerCase("en-US");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function mentionedStudentIds(note: string, roster: StudentRecord[]): Set<string> {
  const ids = new Set<string>();
  const byFirst = new Map<string, number>();
  for (const student of roster) {
    const key = student.firstName.toLocaleLowerCase("en-US");
    byFirst.set(key, (byFirst.get(key) ?? 0) + 1);
  }
  for (const student of roster) {
    if (containsTerm(note, student.displayName)) {
      ids.add(student.id);
    }
    const firstKey = student.firstName.toLocaleLowerCase("en-US");
    if ((byFirst.get(firstKey) ?? 0) === 1 && containsTerm(note, student.firstName)) {
      ids.add(student.id);
    }
    for (const alias of student.spokenAs ?? []) {
      if (containsTerm(note, alias)) {
        ids.add(student.id);
      }
    }
    const roll = new RegExp(`\\broll(?:\\s+number|\\s+no\\.?)?\\s+${student.rollNumber}\\b`, "i");
    if (roll.test(note)) {
      ids.add(student.id);
    }
  }
  return ids;
}

function flagsFor(text: string, roster: StudentRecord[]): DraftCard["flags"] {
  let remainder = text;
  for (const student of roster) {
    remainder = remainder.replace(new RegExp(escapeRegExp(student.displayName), "ig"), " ");
    remainder = remainder.replace(new RegExp(`\\b${escapeRegExp(student.firstName)}\\b`, "ig"), " ");
  }
  return wordingFlags(remainder.replace(/\s+/g, " ").trim());
}

function sentenceContaining(note: string, fragment: string): string | null {
  const needle = normalize(fragment);
  const parts = note
    .split(/(?<=[.?!।])\s+/u)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  for (const part of parts) {
    if (normalize(part).includes(needle)) {
      return part;
    }
  }
  if (normalize(note).includes(needle)) {
    return note.trim();
  }
  return null;
}

function mergeCardsInSameSentence(note: string, cards: DraftCard[], roster: StudentRecord[]): DraftCard[] {
  const groups: Array<{ sentence: string; cards: DraftCard[] }> = [];
  for (const card of cards) {
    const sentence = sentenceContaining(note, card.text) ?? card.text;
    const key = normalize(sentence);
    const existing = groups.find((group) => normalize(group.sentence) === key);
    if (existing) {
      existing.cards.push(card);
    } else {
      groups.push({ sentence, cards: [card] });
    }
  }
  const merged: DraftCard[] = [];
  for (const group of groups) {
    const only = group.cards[0];
    if (!only) {
      continue;
    }
    if (group.cards.length === 1) {
      merged.push(only);
      continue;
    }
    const studentIds: string[] = [];
    for (const card of group.cards) {
      for (const id of card.studentIds) {
        if (!studentIds.includes(id)) {
          studentIds.push(id);
        }
      }
    }
    const text = group.sentence.trim();
    merged.push({
      text,
      studentIds,
      candidateIds: [],
      mention: null,
      flags: flagsFor(text, roster),
    });
  }
  return merged;
}

export function parseModelContent(content: string): unknown {
  const trimmed = content.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return JSON.parse(fenced?.[1] ?? trimmed) as unknown;
}

/**
 * Keep a model draft only when each card quotes the note and each id is named in it.
 * Unknown ids are dropped. Returns null when the JSON shape itself is unusable.
 */
export function readModelPayload(
  payload: unknown,
  note: string,
  roster: StudentRecord[],
): { draft: ClassDraft; heard: string } | null {
  if (!isRecord(payload) || typeof payload.activity !== "string" || typeof payload.interaction !== "string") {
    return null;
  }
  if (!INTERACTIONS.has(payload.interaction as Interaction) || !Array.isArray(payload.cards)) {
    return null;
  }
  if (payload.cards.length > 40) {
    return null;
  }
  const mentioned = mentionedStudentIds(note, roster);
  const pending: DraftCard[] = [];
  for (const item of payload.cards) {
    if (!isRecord(item) || typeof item.text !== "string" || !Array.isArray(item.studentIds)) {
      continue;
    }
    const text = item.text.trim();
    const quoted = text.length > 0 && normalize(note).includes(normalize(text));
    if (!text || (!quoted && !isGroundedRewrite(text, note, roster))) {
      continue;
    }
    const studentIds: string[] = [];
    for (const id of item.studentIds) {
      if (typeof id !== "string" || !mentioned.has(id) || studentIds.includes(id)) {
        continue;
      }
      studentIds.push(id);
    }
    if (studentIds.length === 0) {
      continue;
    }
    pending.push({
      text,
      studentIds,
      candidateIds: [],
      mention: null,
      flags: flagsFor(text, roster),
    });
  }
  const heardSource = typeof payload.heard === "string" ? payload.heard.trim() : "";
  const heard = (heardSource || note.trim()).replace(/\s+/g, " ").slice(0, 280);
  if (!heard) {
    return null;
  }
  return {
    heard,
    draft: {
      activity: payload.activity.replace(/\s+/g, " ").trim().slice(0, 4000),
      interaction: payload.interaction as Interaction,
      cards: mergeCardsInSameSentence(note, pending, roster),
    },
  };
}
