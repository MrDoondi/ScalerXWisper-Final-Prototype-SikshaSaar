import { NextResponse } from "next/server";
import { addDue } from "@/lib/db/reminders";
import { listRecords, saveRecord } from "@/lib/db/records";
import { isModelKeySet } from "@/lib/env";
import { extractDuePlans } from "@/lib/model/due";
import { checkSave } from "@/lib/notes/edit-draft";
import { CLASS_STUDENTS } from "@/lib/register/class";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({ records: listRecords() });
  } catch {
    return NextResponse.json({ error: "read_failed" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "not_ready" }, { status: 400 });
  }
  const checked = checkSave(body, CLASS_STUDENTS);
  if (!checked.ok) {
    return NextResponse.json({ error: checked.error }, { status: 409 });
  }
  try {
    const saved = saveRecord(checked.draft);
    await rememberDue(checked.draft.note);
    return NextResponse.json({ ok: true, id: saved.id });
  } catch {
    return NextResponse.json({ error: "save_failed" }, { status: 500 });
  }
}

async function rememberDue(note: string): Promise<void> {
  if (!isModelKeySet()) {
    return;
  }
  try {
    const plans = await extractDuePlans(note, {});
    for (const plan of plans) {
      addDue(plan.text, plan.when);
    }
  } catch {
    // The class note is already saved. A missed bell item can be said again.
  }
}
