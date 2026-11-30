import { NextResponse } from "next/server";
import { isModelKeySet } from "@/lib/env";
import { rewriteSentence } from "@/lib/model/rewrite";
import { rewriteFromBody } from "@/lib/notes/rewrite";
import { CLASS_STUDENTS } from "@/lib/register/class";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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
  const parsed = rewriteFromBody(body);
  if (!parsed) {
    return NextResponse.json({ error: "not_ready" }, { status: 400 });
  }
  try {
    const candidate = await rewriteSentence(parsed.sentence, parsed.instruction, { roster: CLASS_STUDENTS });
    if (!candidate) {
      return NextResponse.json({ error: "rewrite_failed" }, { status: 502 });
    }
    return NextResponse.json({ candidate });
  } catch {
    return NextResponse.json({ error: "rewrite_failed" }, { status: 502 });
  }
}
