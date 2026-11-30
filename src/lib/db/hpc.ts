import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { sheetKey, type SheetMarks } from "../reports/hpc";

type HpcFile = Record<string, SheetMarks>;

function hpcFile(): string {
  const folder = process.env.DATA_DIR?.trim() || path.join(process.cwd(), "data");
  return path.join(folder, "hpc.json");
}

function readHpc(file: string): { sheets: HpcFile; writable: boolean } {
  try {
    const parsed = JSON.parse(readFileSync(file, "utf8")) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { sheets: {}, writable: true };
    }
    return { sheets: parsed as HpcFile, writable: true };
  } catch (error) {
    const missing = typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";
    return { sheets: {}, writable: missing };
  }
}

function writeHpc(file: string, sheets: HpcFile): void {
  const folder = path.dirname(file);
  mkdirSync(folder, { recursive: true });
  const temporary = path.join(folder, `.hpc-${process.pid}.tmp`);
  writeFileSync(temporary, JSON.stringify(sheets));
  renameSync(temporary, file);
}

export function listHpc(): HpcFile {
  return readHpc(hpcFile()).sheets;
}

export function saveHpcSheet(studentId: string, recordId: string, marks: SheetMarks): void {
  const file = hpcFile();
  const loaded = readHpc(file);
  if (!loaded.writable) {
    throw new Error("unwritable");
  }
  writeHpc(file, { ...loaded.sheets, [sheetKey(studentId, recordId)]: marks });
}
