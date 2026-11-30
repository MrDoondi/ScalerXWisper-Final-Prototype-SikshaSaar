import type { StudentRecord } from "../register/class";
import { findHpcCues } from "../reports/hpc-cues";
import { entriesForStudent, formatDay, interactionLabel } from "../reports/student-report";
import { buildClassLog } from "./class-log";

export type ReminderKind = "missing" | "hpc" | "thin";

export type ReminderRow = {
  id: string;
  kind: ReminderKind;
  studentId: string;
  title: string;
  detail: string;
  href: string;
  question: string | null;
};

function joinDates(days: readonly string[]): string {
  return days.map((day) => formatDay(day)).join(" and ");
}

function thinDetail(days: readonly string[], interactions: readonly string[]): string {
  const dates = joinDates(days);
  if (days.length === 1) {
    return `Only ${dates} so far.`;
  }
  if (interactions.length === 1) {
    return `Only ${interactions[0]} notes, on ${dates}.`;
  }
  return `Notes on ${dates}.`;
}

export function buildReminderRows(
  records: readonly unknown[],
  roster: readonly StudentRecord[],
  now: Date = new Date(),
  questions: Readonly<Record<string, string>> = {},
): ReminderRow[] {
  const log = buildClassLog(records, roster, now);
  const missing = new Set(log.unnamed.map((student) => student.id));
  const rows: ReminderRow[] = [];
  for (const student of roster) {
    const entries = entriesForStudent(records, student.id);
    const href = `/report/student/${student.id}`;
    if (missing.has(student.id)) {
      const question = questions[student.id]?.trim();
      rows.push({
        id: `missing:${student.id}`,
        kind: "missing",
        studentId: student.id,
        title: student.displayName,
        detail: "No observation in the last 15 days.",
        href,
        question: question ? question : null,
      });
    }
    const cues = findHpcCues(entries.map((entry) => ({ id: entry.id, text: entry.text, day: entry.day })));
    if (cues.length > 0) {
      const labels = cues.map((cue) => cue.label);
      rows.push({
        id: `hpc:${student.id}`,
        kind: "hpc",
        studentId: student.id,
        title: student.displayName,
        detail: `A saved note shows ${labels.join(" and ")}.`,
        href,
        question: null,
      });
    }
    if (entries.length > 0) {
      const days = [...new Set(entries.map((entry) => entry.day))].sort();
      const interactions = [...new Set(entries.map((entry) => interactionLabel(entry.interaction)))];
      if (days.length === 1 || interactions.length === 1) {
        rows.push({
          id: `thin:${student.id}`,
          kind: "thin",
          studentId: student.id,
          title: student.displayName,
          detail: thinDetail(days, interactions),
          href,
          question: null,
        });
      }
    }
  }
  const kindOrder: Record<ReminderKind, number> = { missing: 0, hpc: 1, thin: 2 };
  return rows.sort(
    (left, right) => kindOrder[left.kind] - kindOrder[right.kind] || left.title.localeCompare(right.title),
  );
}

export function studentsForNextQuestion(
  records: readonly unknown[],
  roster: readonly StudentRecord[],
  now: Date = new Date(),
): Array<{ studentId: string; activity: string }> {
  const missing = new Set(buildClassLog(records, roster, now).unnamed.map((student) => student.id));
  const ask: Array<{ studentId: string; activity: string }> = [];
  for (const student of roster) {
    if (!missing.has(student.id)) {
      continue;
    }
    const activity = entriesForStudent(records, student.id)[0]?.activity.trim() ?? "";
    if (!activity) {
      continue;
    }
    ask.push({ studentId: student.id, activity });
  }
  return ask;
}
