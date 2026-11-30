export type NoteFlag =
  | "ambiguous_name"
  | "unknown_name"
  | "close_name"
  | "unclear_who"
  | "vague"
  | "harsh";

export type Interaction =
  | "discussion"
  | "debate"
  | "roleplay"
  | "lab"
  | "dramatic_presentation"
  | "unspecified";

export type DraftCard = {
  text: string;
  studentIds: string[];
  candidateIds: string[];
  mention: string | null;
  flags: NoteFlag[];
};

export type ClassDraft = {
  activity: string;
  interaction: Interaction;
  cards: DraftCard[];
};

export const NOTE_STORAGE_KEY = "sikshasaar.note";
