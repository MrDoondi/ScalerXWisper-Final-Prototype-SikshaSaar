import type { StudentRecord } from "../register/class";
import { wordingFlags } from "./build-draft";
import type { DraftCard, Interaction, NoteFlag } from "./types";

export type EditableCard = DraftCard & { id: string };

const NAME_FLAGS: ReadonlySet<NoteFlag> = new Set([
  "ambiguous_name",
  "unknown_name",
  "close_name",
  "unclear_who",
]);

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function wordingFlagsForCard(
  text: string,
  studentIds: string[],
  roster: StudentRecord[],
): Array<"vague" | "harsh"> {
  let remainder = text;
  for (const id of studentIds) {
    const student = roster.find((row) => row.id === id);
    if (!student) {
      continue;
    }
    remainder = remainder.replace(new RegExp(escapeRegExp(student.displayName), "ig"), " ");
    remainder = remainder.replace(new RegExp(`\\b${escapeRegExp(student.firstName)}\\b`, "ig"), " ");
  }
  return wordingFlags(remainder);
}

export function chooseStudent(
  card: EditableCard,
  studentId: string,
  roster: StudentRecord[],
): EditableCard {
  const studentIds = [studentId];
  return {
    ...card,
    studentIds,
    candidateIds: [],
    flags: wordingFlagsForCard(card.text, studentIds, roster),
  };
}

export function editCardText(card: EditableCard, text: string, roster: StudentRecord[]): EditableCard {
  const nameFlags = card.flags.filter((flag) => NAME_FLAGS.has(flag));
  return {
    ...card,
    text,
    flags: [...nameFlags, ...wordingFlagsForCard(text, card.studentIds, roster)],
  };
}

const INTERACTIONS: ReadonlySet<Interaction> = new Set([
  "discussion",
  "debate",
  "roleplay",
  "lab",
  "dramatic_presentation",
  "unspecified",
]);

export type SaveCard = {
  text: string;
  studentIds: string[];
};

export type SaveDraft = {
  note: string;
  activity: string;
  interaction: Interaction;
  cards: SaveCard[];
};

export function checkSave(
  input: unknown,
  roster: StudentRecord[],
): { ok: true; draft: SaveDraft } | { ok: false; error: "not_ready" } {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "not_ready" };
  }
  const body = input as Record<string, unknown>;
  if (typeof body.note !== "string" || body.note.trim().length === 0 || body.note.length > 8000) {
    return { ok: false, error: "not_ready" };
  }
  if (typeof body.activity !== "string" || body.activity.length > 4000) {
    return { ok: false, error: "not_ready" };
  }
  if (typeof body.interaction !== "string" || !INTERACTIONS.has(body.interaction as Interaction)) {
    return { ok: false, error: "not_ready" };
  }
  if (!Array.isArray(body.cards) || body.cards.length > 40) {
    return { ok: false, error: "not_ready" };
  }
  const known = new Set(roster.map((student) => student.id));
  const cards: SaveCard[] = [];
  for (const item of body.cards) {
    if (!item || typeof item !== "object") {
      return { ok: false, error: "not_ready" };
    }
    const card = item as Record<string, unknown>;
    if (typeof card.text !== "string" || card.text.trim().length === 0 || card.text.length > 2000) {
      return { ok: false, error: "not_ready" };
    }
    if (!Array.isArray(card.studentIds) || card.studentIds.length === 0) {
      return { ok: false, error: "not_ready" };
    }
    const studentIds: string[] = [];
    for (const id of card.studentIds) {
      if (typeof id !== "string" || !known.has(id)) {
        return { ok: false, error: "not_ready" };
      }
      studentIds.push(id);
    }
    if (wordingFlagsForCard(card.text, studentIds, roster).length > 0) {
      return { ok: false, error: "not_ready" };
    }
    cards.push({ text: card.text.trim(), studentIds });
  }
  return {
    ok: true,
    draft: {
      note: body.note.trim(),
      activity: body.activity.trim(),
      interaction: body.interaction as Interaction,
      cards,
    },
  };
}
