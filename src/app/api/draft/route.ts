import { NextResponse } from "next/server";
import { noteFromBody } from "@/lib/notes/draft-response";
import { resolveDraft } from "@/lib/notes/resolve-draft";
import { CLASS_STUDENTS } from "@/lib/register/class";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "not_ready" }, { status: 400 });
  }
  const note = noteFromBody(body);
  if (!note) {
    return NextResponse.json({ error: "not_ready" }, { status: 400 });
  }
  try {
    const draft = await resolveDraft(note, CLASS_STUDENTS);
    return NextResponse.json(draft);
  } catch {
    return NextResponse.json({ error: "draft_failed" }, { status: 500 });
  }
}
