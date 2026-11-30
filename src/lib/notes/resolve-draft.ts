import { getModelApiKey } from "../env";
import { extractModelDraft, type ModelExtractOptions } from "../model/extract";
import { buildDraft } from "./build-draft";
import type { DraftResponse } from "./draft-response";
import { draftReadBack, shapeDraft } from "./shape-draft";
import { isUnnamedClass } from "./unnamed-class";
import type { ClassDraft } from "./types";
import type { StudentRecord } from "../register/class";

function respond(
  draft: ClassDraft,
  modelKeySet: boolean,
  heard: string | null,
  askWho: boolean,
): DraftResponse {
  return {
    activity: draft.activity,
    interaction: draft.interaction,
    cards: askWho ? [] : draft.cards,
    modelKeySet,
    heard: modelKeySet ? heard : null,
    askWho,
  };
}

export async function resolveDraft(
  note: string,
  roster: StudentRecord[],
  options: ModelExtractOptions = {},
): Promise<DraftResponse> {
  const rules = buildDraft(note, roster);
  const askWho = isUnnamedClass(note, roster);
  const key = options.key === undefined ? getModelApiKey() : options.key;
  if (!key) {
    return respond(rules, false, null, askWho);
  }
  const model = await extractModelDraft(note, roster, { ...options, key });
  if (!model) {
    return respond(rules, true, null, askWho);
  }
  const draft: ClassDraft = shapeDraft(note, roster, model.draft, rules);
  return respond(draft, true, draftReadBack(model.heard, draft, note, roster), askWho);
}
