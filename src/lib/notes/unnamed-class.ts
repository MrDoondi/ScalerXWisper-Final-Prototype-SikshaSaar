import type { StudentRecord } from "../register/class";

const GROUP = /\b(?:everyone|everybody|the class|whole class|poori class|puri class)\b/i;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function containsTerm(text: string, term: string): boolean {
  const pattern = new RegExp(`(?<![A-Za-z0-9])${escapeRegExp(term)}(?![A-Za-z0-9])`, "i");
  return pattern.test(text);
}

function noteNamesStudent(text: string, roster: StudentRecord[]): boolean {
  for (const student of roster) {
    if (containsTerm(text, student.displayName) || containsTerm(text, student.firstName)) {
      return true;
    }
    for (const alias of student.spokenAs ?? []) {
      if (containsTerm(text, alias)) {
        return true;
      }
    }
  }
  return false;
}

/** The note talks about the class and names nobody on the roster. */
export function isUnnamedClass(text: string, roster: StudentRecord[]): boolean {
  return GROUP.test(text) && !noteNamesStudent(text, roster);
}
