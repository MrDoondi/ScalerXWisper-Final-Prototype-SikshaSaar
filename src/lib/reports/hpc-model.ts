import type { HpcBand, HpcCue, HpcNote } from "./hpc-cues";

const BANDS: Record<HpcBand, string> = {
  good: "Good",
  developing: "Developing",
  support: "Needs more support",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isBand(value: unknown): value is HpcBand {
  return value === "good" || value === "developing" || value === "support";
}

/** Keep a model suggestion only when the quote is copied from that saved note. */
export function acceptModelCues(payload: unknown, notes: readonly HpcNote[]): HpcCue[] {
  if (!isRecord(payload) || !Array.isArray(payload.suggestions)) {
    return [];
  }
  const byId = new Map(notes.map((note) => [note.id, note]));
  const cues: HpcCue[] = [];
  for (const item of payload.suggestions) {
    if (!isRecord(item) || typeof item.noteId !== "string" || typeof item.quote !== "string" || typeof item.label !== "string") {
      continue;
    }
    if (!isBand(item.band) || item.quote.trim().length === 0 || item.label.trim().length === 0) {
      continue;
    }
    const note = byId.get(item.noteId);
    if (!note || !note.text.includes(item.quote) || !item.quote.toLocaleLowerCase("en-US").includes(item.label.toLocaleLowerCase("en-US"))) {
      continue;
    }
    cues.push({
      id: `model-${item.noteId}-${item.label.toLocaleLowerCase("en-US")}`,
      label: item.label,
      band: item.band,
      bandLabel: BANDS[item.band],
      noteId: item.noteId,
      count: 1,
      olderDays: [],
    });
  }
  return cues;
}
