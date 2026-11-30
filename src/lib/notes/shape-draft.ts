import { wordingFlags } from "./build-draft";
import type { ClassDraft, DraftCard } from "./types";
import type { StudentRecord } from "../register/class";

const STRUCTURE = new Set([
  "a", "an", "the", "of", "to", "in", "on", "at", "for", "and", "or", "with",
  "from", "through", "by", "we", "today", "was", "were", "is", "are", "be",
  "during", "class", "students", "about", "how", "their", "then", "this",
  "that", "it", "as", "into", "onto", "over", "after", "before", "while",
]);

const VAGUE = new Set(["good", "nice", "fine", "ok", "okay", "average", "bad", "poor"]);

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function containsTerm(text: string, term: string): boolean {
  return new RegExp(`(?<![A-Za-z0-9])${escapeRegExp(term)}(?![A-Za-z0-9])`, "i").test(text);
}

function normalize(value: string): string {
  return value.replace(/\s+/g, " ").trim().toLocaleLowerCase("en-US");
}

function sentenceCase(value: string): string {
  const trimmed = value.replace(/\s+/g, " ").trim();
  if (!trimmed) {
    return "";
  }
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

export function contentWords(text: string): string[] {
  return (text.match(/[A-Za-z][A-Za-z'-]*/g) ?? [])
    .map((word) => word.toLocaleLowerCase("en-US"))
    .filter((word) => word.length >= 3 && !STRUCTURE.has(word));
}

/** A rewrite may add only joining words. Every other word must already be in the note or be a roster name. */
export function isGroundedRewrite(text: string, note: string, roster: StudentRecord[]): boolean {
  const source = new Set(contentWords(note));
  for (const student of roster) {
    source.add(student.firstName.toLocaleLowerCase("en-US"));
    for (const part of student.displayName.split(" ")) {
      source.add(part.toLocaleLowerCase("en-US"));
    }
  }
  const words = contentWords(text);
  return words.length > 0 && words.every((word) => source.has(word));
}

function stripNames(text: string, roster: StudentRecord[]): string {
  let rest = text;
  const ordered = [...roster].sort((left, right) => right.displayName.length - left.displayName.length);
  for (const student of ordered) {
    rest = rest.replace(new RegExp(escapeRegExp(student.displayName), "ig"), " ");
    rest = rest.replace(new RegExp(`\\b${escapeRegExp(student.firstName)}\\b`, "ig"), " ");
  }
  return rest.replace(/\s+/g, " ").replace(/^[\s,.;:]+/, "").trim();
}

function sentences(note: string): string[] {
  return note
    .split(/(?<=[.?!।])\s+/u)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function namesStudent(text: string, student: StudentRecord): boolean {
  return containsTerm(text, student.displayName) || containsTerm(text, student.firstName);
}

function classMomentFromNote(note: string, roster: StudentRecord[]): string {
  const nameless = sentences(note).filter((sentence) => !roster.some((student) => namesStudent(sentence, student)));
  if (nameless.length > 0) {
    return nameless.join(" ");
  }
  const stripped = stripNames(note, roster);
  const words = contentWords(stripped);
  if (words.length === 0 || words.every((word) => VAGUE.has(word))) {
    return "";
  }
  return sentenceCase(stripped);
}

function chooseActivity(modelActivity: string, rulesActivity: string, note: string, roster: StudentRecord[]): string {
  const cleaned = stripNames(modelActivity, roster);
  const words = contentWords(cleaned);
  if (cleaned && isGroundedRewrite(cleaned, note, roster) && words.some((word) => !VAGUE.has(word))) {
    return sentenceCase(cleaned);
  }
  if (rulesActivity.trim()) {
    return rulesActivity.trim();
  }
  return classMomentFromNote(note, roster);
}

function sourceFor(card: DraftCard, note: string, roster: StudentRecord[]): string {
  const students = card.studentIds
    .map((id) => roster.find((student) => student.id === id))
    .filter((student): student is StudentRecord => Boolean(student));
  const hits = sentences(note).filter((sentence) => students.some((student) => namesStudent(sentence, student)));
  if (hits.length > 0) {
    return hits.join(" ");
  }
  return card.text;
}

function flagsFor(text: string, roster: StudentRecord[]): DraftCard["flags"] {
  return wordingFlags(stripNames(text, roster));
}

function textFor(card: DraftCard, note: string, roster: StudentRecord[]): string {
  const source = sourceFor(card, note, roster).trim();
  const rewrite = card.text.trim();
  const required = contentWords(stripNames(source, roster));
  const kept = required.every((word) => normalize(rewrite).includes(word));
  if (rewrite && isGroundedRewrite(rewrite, note, roster) && kept) {
    return rewrite;
  }
  return source || rewrite;
}

function sharedWithoutProof(card: DraftCard, note: string, roster: StudentRecord[]): boolean {
  return card.studentIds.some((id) => {
    const student = roster.find((item) => item.id === id);
    if (!student) {
      return true;
    }
    const shared = roster.filter(
      (item) => item.firstName.toLocaleLowerCase("en-US") === student.firstName.toLocaleLowerCase("en-US"),
    );
    if (shared.length < 2) {
      return false;
    }
    return !containsTerm(note, student.displayName);
  });
}

function covered(rule: DraftCard, cards: DraftCard[]): boolean {
  if (rule.studentIds.length === 0) {
    return cards.some(
      (card) => card.studentIds.length === 0 && card.flags.some((flag) => rule.flags.includes(flag)),
    );
  }
  return rule.studentIds.every((id) => cards.some((card) => card.studentIds.includes(id)));
}

function mergeSharedSentence(cards: DraftCard[], note: string, roster: StudentRecord[]): DraftCard[] {
  const groups: Array<{ sentence: string; cards: DraftCard[] }> = [];
  for (const card of cards) {
    const sentence = sourceFor(card, note, roster);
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

/**
 * Keep a grounded class moment and one card per named child.
 * A rewrite that drops the teacher's words falls back to the sentence they said.
 */
export function shapeDraft(note: string, roster: StudentRecord[], model: ClassDraft, rules: ClassDraft): ClassDraft {
  const prepared: DraftCard[] = [];
  for (const card of model.cards) {
    if (sharedWithoutProof(card, note, roster)) {
      continue;
    }
    const text = textFor(card, note, roster);
    if (!text.trim()) {
      continue;
    }
    prepared.push({
      ...card,
      text,
      flags: flagsFor(text, roster),
    });
  }
  for (const card of rules.cards) {
    if (!covered(card, prepared)) {
      prepared.push(card);
    }
  }
  return {
    activity: chooseActivity(model.activity, rules.activity, note, roster),
    interaction: model.interaction,
    cards: mergeSharedSentence(prepared, note, roster),
  };
}

export function draftReadBack(heard: string, draft: ClassDraft, note: string, roster: StudentRecord[]): string {
  const cleaned = heard.replace(/\s+/g, " ").trim();
  const names = draft.cards.flatMap((card) =>
    card.studentIds
      .map((id) => roster.find((student) => student.id === id)?.displayName)
      .filter((name): name is string => Boolean(name)),
  );
  const coversNames = names.every((name) => cleaned.toLocaleLowerCase("en-US").includes(name.toLocaleLowerCase("en-US")));
  if (cleaned && coversNames && isGroundedRewrite(cleaned, note, roster)) {
    return cleaned.slice(0, 280);
  }
  const composed = [draft.activity, ...draft.cards.map((card) => card.text)].filter((part) => part.trim().length > 0);
  const line = (composed.join(" ") || cleaned || note).replace(/\s+/g, " ").trim();
  return line.slice(0, 280);
}
