import { schoolDay } from "../notes/class-log";
import type { Interaction } from "../notes/types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const INTERACTIONS: ReadonlySet<Interaction> = new Set([
  "discussion",
  "debate",
  "roleplay",
  "lab",
  "dramatic_presentation",
  "unspecified",
]);

export type ReportEntry = {
  id: string;
  savedAt: string;
  day: string;
  activity: string;
  interaction: Interaction;
  text: string;
  parts: string[];
};

export function formatDay(day: string): string {
  const [year, month, date] = day.split("-");
  const monthName = MONTHS[Number(month) - 1];
  if (!year || !monthName || !date) {
    return day;
  }
  return `${Number(date)} ${monthName} ${year}`;
}

export function interactionLabel(interaction: Interaction): string {
  switch (interaction) {
    case "lab":
      return "Lab";
    case "debate":
      return "Debate";
    case "discussion":
      return "Discussion";
    case "roleplay":
      return "Role play";
    case "dramatic_presentation":
      return "Dramatic presentation";
    case "unspecified":
      return "Class moment";
    default: {
      const neverInteraction: never = interaction;
      return neverInteraction;
    }
  }
}

export function entriesForStudent(records: readonly unknown[], studentId: string): ReportEntry[] {
  const entries: ReportEntry[] = [];
  for (const value of records) {
    const entry = readEntry(value, studentId);
    if (entry) {
      entries.push(entry);
    }
  }
  return entries.sort((left, right) => right.savedAt.localeCompare(left.savedAt));
}

function readEntry(value: unknown, studentId: string): ReportEntry | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const row = value as Record<string, unknown>;
  if (typeof row.id !== "string" || typeof row.savedAt !== "string" || typeof row.activity !== "string") {
    return null;
  }
  const day = schoolDay(row.savedAt);
  if (!day || !Array.isArray(row.cards)) {
    return null;
  }
  const texts: string[] = [];
  for (const item of row.cards) {
    if (!item || typeof item !== "object") {
      continue;
    }
    const card = item as Record<string, unknown>;
    if (typeof card.text !== "string" || card.text.trim().length === 0) {
      continue;
    }
    const studentIds = Array.isArray(card.studentIds) ? card.studentIds : [];
    if (!studentIds.includes(studentId)) {
      continue;
    }
    texts.push(card.text.trim());
  }
  if (texts.length === 0) {
    return null;
  }
  return {
    id: row.id,
    savedAt: row.savedAt,
    day,
    activity: row.activity.trim(),
    interaction: readInteraction(row.interaction),
    text: texts.join("\n\n"),
    parts: texts,
  };
}

function readInteraction(value: unknown): Interaction {
  if (typeof value === "string" && INTERACTIONS.has(value as Interaction)) {
    return value as Interaction;
  }
  return "unspecified";
}
