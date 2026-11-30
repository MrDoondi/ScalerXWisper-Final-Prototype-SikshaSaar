import type { StudentRecord } from "../register/class";
import type { Interaction } from "./types";

const SCHOOL_TIME_ZONE = "Asia/Kolkata";

const INTERACTIONS: ReadonlySet<Interaction> = new Set([
  "discussion",
  "debate",
  "roleplay",
  "lab",
  "dramatic_presentation",
  "unspecified",
]);

type StoredLine = {
  studentIds: string[];
  text: string;
};

type StoredMoment = {
  id: string;
  savedAt: string;
  day: string;
  activity: string;
  interaction: Interaction;
  lines: StoredLine[];
};

export type ClassMomentLine = {
  names: string[];
  text: string;
};

export type ClassMoment = {
  id: string;
  savedAt: string;
  day: string;
  activity: string;
  interaction: Interaction;
  lines: ClassMomentLine[];
};

export const NAME_GRACE_DAYS = 15;

export type ClassLogView = {
  today: string;
  focusDay: string;
  moments: ClassMoment[];
  notedDays: string[];
  unnamed: StudentRecord[];
};

export function schoolDay(iso: string, timeZone = SCHOOL_TIME_ZONE): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function shiftSchoolDay(day: string, delta: number): string {
  const [year, month, date] = day.split("-").map(Number);
  if (!year || !month || !date) {
    return day;
  }
  const shifted = new Date(Date.UTC(year, month - 1, date));
  shifted.setUTCDate(shifted.getUTCDate() + delta);
  return shifted.toISOString().slice(0, 10);
}

export function buildClassLog(
  records: readonly unknown[],
  roster: readonly StudentRecord[],
  now: Date = new Date(),
): ClassLogView {
  const today = schoolDay(now.toISOString());
  const stored = records
    .map(readMoment)
    .filter((moment): moment is StoredMoment => moment !== null)
    .sort((left, right) => right.savedAt.localeCompare(left.savedAt));
  const notedDays = [...new Set(stored.map((moment) => moment.day))].sort();
  const focusDay = notedDays.includes(today)
    ? today
    : (notedDays.filter((day) => day < today).at(-1) ?? today);
  const graceStart = shiftSchoolDay(today, -(NAME_GRACE_DAYS - 1));
  const namedInGrace = new Set<string>();
  for (const moment of stored) {
    if (moment.day < graceStart || moment.day > today) {
      continue;
    }
    for (const line of moment.lines) {
      for (const id of line.studentIds) {
        namedInGrace.add(id);
      }
    }
  }
  return {
    today,
    focusDay,
    moments: stored.map((moment) => presentMoment(moment, roster)),
    notedDays,
    unnamed: roster.filter((student) => !namedInGrace.has(student.id)),
  };
}

function presentMoment(moment: StoredMoment, roster: readonly StudentRecord[]): ClassMoment {
  return {
    id: moment.id,
    savedAt: moment.savedAt,
    day: moment.day,
    activity: moment.activity,
    interaction: moment.interaction,
    lines: moment.lines.map((line) => ({
      names: line.studentIds.map((id) => roster.find((student) => student.id === id)?.displayName ?? "Student"),
      text: line.text,
    })),
  };
}

function readMoment(value: unknown): StoredMoment | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const row = value as Record<string, unknown>;
  if (typeof row.id !== "string" || typeof row.savedAt !== "string" || typeof row.activity !== "string") {
    return null;
  }
  const day = schoolDay(row.savedAt);
  if (!day) {
    return null;
  }
  return {
    id: row.id,
    savedAt: row.savedAt,
    day,
    activity: row.activity.trim(),
    interaction: readInteraction(row.interaction),
    lines: readLines(row.cards),
  };
}

function readLines(value: unknown): StoredLine[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const lines: StoredLine[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") {
      continue;
    }
    const card = item as Record<string, unknown>;
    if (typeof card.text !== "string" || card.text.trim().length === 0) {
      continue;
    }
    const studentIds = Array.isArray(card.studentIds)
      ? card.studentIds.filter((id): id is string => typeof id === "string" && id.length > 0)
      : [];
    lines.push({ studentIds, text: card.text.trim() });
  }
  return lines;
}

function readInteraction(value: unknown): Interaction {
  if (typeof value === "string" && INTERACTIONS.has(value as Interaction)) {
    return value as Interaction;
  }
  return "unspecified";
}
