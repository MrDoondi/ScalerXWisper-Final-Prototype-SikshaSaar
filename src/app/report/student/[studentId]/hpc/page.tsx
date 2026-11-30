import { connection } from "next/server";
import { MissingStudent, StudentHpc } from "@/components/StudentReport";
import { listRecords } from "@/lib/db/records";
import { CLASS_STUDENTS } from "@/lib/register/class";
import { resolveHpcCues } from "@/lib/reports/hpc-resolve";
import { entriesForStudent } from "@/lib/reports/student-report";

export const dynamic = "force-dynamic";

export function generateMetadata({ params }: { params: Promise<{ studentId: string }> }) {
  return params.then(({ studentId }) => {
    const student = CLASS_STUDENTS.find((item) => item.id === studentId);
    return {
      title: student ? `HPC suggestions · ${student.displayName} · SikshaSaar` : "Student not found · SikshaSaar",
    };
  });
}

export default async function HpcPage({ params }: { params: Promise<{ studentId: string }> }) {
  await connection();
  const { studentId } = await params;
  const student = CLASS_STUDENTS.find((item) => item.id === studentId);
  if (!student) {
    return <MissingStudent />;
  }
  const entries = entriesForStudent(listRecords(), student.id);
  const { cues } = await resolveHpcCues(entries.map((entry) => ({ id: entry.id, text: entry.text, day: entry.day })));
  return <StudentHpc student={student} cues={cues} />;
}
