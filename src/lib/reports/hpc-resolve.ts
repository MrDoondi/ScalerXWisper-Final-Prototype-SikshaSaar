import { getModelApiKey } from "../env";
import { extractCueSuggestions, type SuggestOptions } from "../model/suggest";
import { findHpcCues, type HpcCue, type HpcNote } from "./hpc-cues";
import { acceptModelCues } from "./hpc-model";

export async function resolveHpcCues(
  notes: readonly HpcNote[],
  options: SuggestOptions = {},
): Promise<{ cues: HpcCue[]; modelFailed: boolean }> {
  const base = findHpcCues(notes);
  const key = options.key === undefined ? getModelApiKey() : options.key;
  if (!key) {
    return { cues: base, modelFailed: false };
  }
  const payload = await extractCueSuggestions(notes, { ...options, key });
  if (!payload) {
    return { cues: base, modelFailed: true };
  }
  const known = new Set(base.map((cue) => cue.label.toLocaleLowerCase("en-US")));
  const extras = acceptModelCues(payload, notes).filter(
    (cue) => !known.has(cue.label.toLocaleLowerCase("en-US")),
  );
  return { cues: [...base, ...extras], modelFailed: false };
}
