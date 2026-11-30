import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";

export type DueItem = {
  id: string;
  text: string;
  when: string;
  createdAt: string;
};

const MAX_DUE = 40;

function remindersFile(): string {
  const folder = process.env.DATA_DIR?.trim() || path.join(process.cwd(), "data");
  return path.join(folder, "reminders.json");
}

function writeDue(file: string, items: DueItem[]): void {
  const folder = path.dirname(file);
  mkdirSync(folder, { recursive: true });
  const temporary = path.join(folder, `.reminders-${process.pid}.tmp`);
  writeFileSync(temporary, JSON.stringify(items));
  renameSync(temporary, file);
}

function readDue(file: string): DueItem[] {
  try {
    const parsed = JSON.parse(readFileSync(file, "utf8")) as unknown;
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter((item): item is DueItem => {
      if (!item || typeof item !== "object") {
        return false;
      }
      const row = item as DueItem;
      return typeof row.id === "string" && typeof row.text === "string" && typeof row.when === "string" && typeof row.createdAt === "string";
    });
  } catch {
    return [];
  }
}

export function listDue(): DueItem[] {
  return readDue(remindersFile());
}

export function addDue(text: string, when: string): DueItem | null {
  const file = remindersFile();
  const current = readDue(file);
  const same = current.find(
    (item) =>
      item.text.toLocaleLowerCase("en-US") === text.toLocaleLowerCase("en-US") &&
      item.when.toLocaleLowerCase("en-US") === when.toLocaleLowerCase("en-US"),
  );
  if (same) {
    return same;
  }
  if (current.length >= MAX_DUE) {
    return null;
  }
  const saved: DueItem = {
    id: randomUUID(),
    text,
    when,
    createdAt: new Date().toISOString(),
  };
  writeDue(file, [...current, saved]);
  return saved;
}

export function dismissDue(id: string): boolean {
  const file = remindersFile();
  const current = readDue(file);
  if (!current.some((item) => item.id === id)) {
    return false;
  }
  writeDue(
    file,
    current.filter((item) => item.id !== id),
  );
  return true;
}
