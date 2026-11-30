import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import classWeek from "./class-week.json";
import type { SaveDraft } from "../notes/edit-draft";
import { replaceOneCard } from "../notes/replace-card";
import type { Interaction } from "../notes/types";

export type StoredRecord = SaveDraft & {
  id: string;
  savedAt: string;
};

const INTERACTIONS: ReadonlySet<string> = new Set<Interaction>([
  "discussion",
  "debate",
  "roleplay",
  "lab",
  "dramatic_presentation",
  "unspecified",
]);

function seedRecords(): StoredRecord[] {
  const rows: StoredRecord[] = [];
  for (const row of classWeek) {
    if (!INTERACTIONS.has(row.interaction)) {
      continue;
    }
    rows.push({ ...row, interaction: row.interaction as Interaction });
  }
  return rows;
}

function recordsFile(): string {
  const folder = process.env.DATA_DIR?.trim() || path.join(process.cwd(), "data");
  return path.join(folder, "records.json");
}

function writeRecords(file: string, records: StoredRecord[]): void {
  const folder = path.dirname(file);
  mkdirSync(folder, { recursive: true });
  const temporary = path.join(folder, `.records-${process.pid}.tmp`);
  writeFileSync(temporary, JSON.stringify(records));
  renameSync(temporary, file);
}

function readRecords(file: string): { records: StoredRecord[]; writable: boolean } {
  try {
    const parsed = JSON.parse(readFileSync(file, "utf8")) as unknown;
    return { records: Array.isArray(parsed) ? (parsed as StoredRecord[]) : [], writable: true };
  } catch (error) {
    const missing = typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";
    return { records: [], writable: missing };
  }
}

export function listRecords(): StoredRecord[] {
  const file = recordsFile();
  const loaded = readRecords(file);
  const seen = new Set(loaded.records.map((row) => row.id));
  const missing = seedRecords().filter((row) => !seen.has(row.id));
  if (missing.length === 0) {
    return loaded.records;
  }
  const records = [...loaded.records, ...missing].sort((left, right) => left.savedAt.localeCompare(right.savedAt));
  if (loaded.writable) {
    try {
      writeRecords(file, records);
    } catch {
      return records;
    }
  }
  return records;
}

export function saveRecord(draft: SaveDraft): StoredRecord {
  const file = recordsFile();
  const stored: StoredRecord = {
    ...draft,
    id: randomUUID(),
    savedAt: new Date().toISOString(),
  };
  const records = readRecords(file).records;
  records.push(stored);
  writeRecords(file, records);
  return stored;
}

/** Replaces one saved card. Writes with a temp file and rename. Returns false when the card is missing. */
export function replaceCardText(recordId: string, studentId: string, from: string, text: string): boolean {
  const file = recordsFile();
  const next = replaceOneCard(listRecords(), recordId, studentId, from, text);
  if (!next) {
    return false;
  }
  writeRecords(file, next);
  return true;
}
