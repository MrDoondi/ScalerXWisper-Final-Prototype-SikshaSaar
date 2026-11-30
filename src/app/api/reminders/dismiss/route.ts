import { NextResponse } from "next/server";
import { dismissDue } from "@/lib/db/reminders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "not_ready" }, { status: 400 });
  }
  const id = body && typeof body === "object" && typeof (body as { id?: unknown }).id === "string" ? (body as { id: string }).id.trim() : "";
  if (!id || id.length > 80) {
    return NextResponse.json({ error: "not_ready" }, { status: 400 });
  }
  try {
    if (!dismissDue(id)) {
      return NextResponse.json({ error: "not_ready" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "save_failed" }, { status: 500 });
  }
}
