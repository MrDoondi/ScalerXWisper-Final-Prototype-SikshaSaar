import type { ClassDraft, DraftCard, Interaction, NoteFlag } from "./types";

export type DraftResponse = ClassDraft & {
  modelKeySet: boolean;
  heard: string | null;
  askWho: boolean;
};

const MAX_NOTE_LENGTH = 4000;

const INTERACTIONS = new Set<Interaction>([
  "discussion",
  "debate",
  "roleplay",
  "lab",
  "dramatic_presentation",
  "unspecified",
]);

const FLAGS = new Set<NoteFlag>([
  "ambiguous_name",
  "unknown_name",
  "close_name",
  "unclear_who",
  "vague",
  "harsh",
]);

export function noteFromBody(body: unknown): string | null {
  if (typeof body !== "object" || body === null || Array.isArray(body) || !("note" in body)) {
    return null;
  }
  const note = (body as { note: unknown }).note;
  if (typeof note !== "string") {
    return null;
  }
  const trimmed = note.trim();
  if (!trimmed || trimmed.length > MAX_NOTE_LENGTH) {
    return null;
  }
  return trimmed;
}

function isInteraction(value: string): value is Interaction {
  return INTERACTIONS.has(value as Interaction);
}

function isFlag(value: string): value is NoteFlag {
  return FLAGS.has(value as NoteFlag);
}

function readCard(value: unknown): DraftCard | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }
  const card = value as Record<string, unknown>;
  if (typeof card.text !== "string" || !Array.isArray(card.studentIds) || !Array.isArray(card.candidateIds)) {
    return null;
  }
  if (!card.studentIds.every((id) => typeof id === "string")) {
    return null;
  }
  if (!card.candidateIds.every((id) => typeof id === "string")) {
    return null;
  }
  if (card.mention !== null && typeof card.mention !== "string") {
    return null;
  }
  if (!Array.isArray(card.flags) || !card.flags.every((flag) => typeof flag === "string" && isFlag(flag))) {
    return null;
  }
  return {
    text: card.text,
    studentIds: card.studentIds,
    candidateIds: card.candidateIds,
    mention: card.mention,
    flags: card.flags,
  };
}

export function readDraftResponse(value: unknown): DraftResponse | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }
  const body = value as Record<string, unknown>;
  if (typeof body.activity !== "string" || typeof body.interaction !== "string" || !isInteraction(body.interaction)) {
    return null;
  }
  if (typeof body.modelKeySet !== "boolean" || typeof body.askWho !== "boolean") {
    return null;
  }
  if (body.heard !== null && typeof body.heard !== "string") {
    return null;
  }
  if (!Array.isArray(body.cards)) {
    return null;
  }
  const cards: DraftCard[] = [];
  for (const item of body.cards) {
    const card = readCard(item);
    if (!card) {
      return null;
    }
    cards.push(card);
  }
  return {
    activity: body.activity,
    interaction: body.interaction,
    cards,
    modelKeySet: body.modelKeySet,
    heard: body.heard,
    askWho: body.askWho,
  };
}
