import { NextResponse } from "next/server";
import { listRecords } from "@/lib/db/records";
import { isModelKeySet } from "@/lib/env";
import { nextClassQuestions } from "@/lib/model/questions";
import { studentsForNextQuestion } from "@/lib/notes/reminders";
import { CLASS_STUDENTS } from "@/lib/register/class";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!isModelKeySet()) {
    return NextResponse.json({ questions: {} });
  }
  try {
    const questions = await nextClassQuestions(studentsForNextQuestion(listRecords(), CLASS_STUDENTS), {});
    return NextResponse.json({ questions });
  } catch {
    return NextResponse.json({ questions: {} });
  }
}
