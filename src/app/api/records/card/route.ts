import { NextResponse } from "next/server";
import { replaceCardText } from "@/lib/db/records";
import { isModelKeySet } from "@/lib/env";
import { wordingFlagsForCard } from "@/lib/notes/edit-draft";
import { CLASS_STUDENTS } from "@/lib/register/class";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function readBody(body: unknown): { recordId: string; studentId: string; from: string; text: string } | null {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return null;
  }
  const row = body as Record<string, unknown>;
  if (typeof row.recordId !== "string" || typeof row.studentId !== "string" || typeof row.from !== "string" || typeof row.text !== "string") {
    return null;
  }
  const recordId = row.recordId.trim();
  const studentId = row.studentId.trim();
  const from = row.from.trim();
  const text = row.text.replace(/\s+/g, " ").trim();
  if (!recordId || !studentId || !from || !text || from.length > 2000 || text.length > 2000) {
    return null;
  }
  if (!CLASS_STUDENTS.some((student) => student.id === studentId)) {
    return null;
  }
  return { recordId, studentId, from, text };
}

export async function POST(request: Request) {
  if (!isModelKeySet()) {
    return NextResponse.json({ error: "not_ready" }, { status: 404 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "not_ready" }, { status: 400 });
  }
  const parsed = readBody(body);
  if (!parsed) {
    return NextResponse.json({ error: "not_ready" }, { status: 400 });
  }
  if (wordingFlagsForCard(parsed.text, [parsed.studentId], CLASS_STUDENTS).length > 0) {
    return NextResponse.json({ error: "not_ready" }, { status: 409 });
  }
  try {
    const saved = replaceCardText(parsed.recordId, parsed.studentId, parsed.from, parsed.text);
    if (!saved) {
      return NextResponse.json({ error: "not_ready" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "save_failed" }, { status: 500 });
  }
}
