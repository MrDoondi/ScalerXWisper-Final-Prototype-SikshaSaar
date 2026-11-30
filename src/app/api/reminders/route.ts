import { NextResponse } from "next/server";
import { listDue } from "@/lib/db/reminders";
import { listRecords } from "@/lib/db/records";
import { buildReminderRows } from "@/lib/notes/reminders";
import { CLASS_STUDENTS } from "@/lib/register/class";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const due = listDue().map((item) => ({ id: item.id, text: item.text, when: item.when }));
    const rows = buildReminderRows(listRecords(), CLASS_STUDENTS);
    return NextResponse.json({ count: rows.length + due.length, due });
  } catch {
    return NextResponse.json({ error: "read_failed" }, { status: 500 });
  }
}
