import { NextResponse } from "next/server";
import { listRecords } from "@/lib/db/records";
import { saveHpcSheet } from "@/lib/db/hpc";
import { checkHpcUpdate } from "@/lib/reports/hpc";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "not_ready" }, { status: 400 });
  }
  const checked = checkHpcUpdate(body, listRecords());
  if (!checked.ok) {
    return NextResponse.json({ error: checked.error }, { status: 409 });
  }
  try {
    saveHpcSheet(checked.studentId, checked.recordId, checked.marks);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "save_failed" }, { status: 500 });
  }
}
