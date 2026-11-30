export type DuePlan = {
  text: string;
  when: string;
};

const MAX_PLANS = 3;

function tidy(value: unknown, max: number): string {
  if (typeof value !== "string") {
    return "";
  }
  const text = value.replace(/\s+/g, " ").trim();
  if (!text || text.length > max) {
    return "";
  }
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function quotedInNote(note: string, phrase: string): boolean {
  return note.toLocaleLowerCase("en-US").includes(phrase.toLocaleLowerCase("en-US"));
}

/** Keeps a model plan only when both parts are the teacher's own words. */
export function readDuePlans(payload: unknown, note: string): DuePlan[] {
  if (!payload || typeof payload !== "object" || !Array.isArray((payload as { due?: unknown }).due)) {
    return [];
  }
  const plans: DuePlan[] = [];
  const seen = new Set<string>();
  for (const item of (payload as { due: unknown[] }).due) {
    if (!item || typeof item !== "object") {
      continue;
    }
    const row = item as { text?: unknown; when?: unknown };
    const text = tidy(row.text, 200);
    const when = tidy(row.when, 80);
    if (!text || !when || !quotedInNote(note, text) || !quotedInNote(note, when)) {
      continue;
    }
    const key = `${text.toLocaleLowerCase("en-US")}|${when.toLocaleLowerCase("en-US")}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    plans.push({ text, when });
    if (plans.length >= MAX_PLANS) {
      break;
    }
  }
  return plans;
}
