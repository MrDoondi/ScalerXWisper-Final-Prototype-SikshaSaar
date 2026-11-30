import { connection } from "next/server";
import { listRecords } from "@/lib/db/records";
import { isModelKeySet } from "@/lib/env";
import { CLASS_STUDENTS } from "@/lib/register/class";
import { entriesForStudent } from "@/lib/reports/student-report";
import { MissingStudent, StudentReport } from "@/components/StudentReport";

export const dynamic = "force-dynamic";

export function generateMetadata({ params }: { params: Promise<{ studentId: string }> }) {
  return params.then(({ studentId }) => {
    const student = CLASS_STUDENTS.find((item) => item.id === studentId);
    return { title: student ? `${student.displayName} · SikshaSaar` : "Student not found · SikshaSaar" };
  });
}

export default async function StudentReportPage({ params }: { params: Promise<{ studentId: string }> }) {
  await connection();
  const { studentId } = await params;
  const student = CLASS_STUDENTS.find((item) => item.id === studentId);
  if (!student) {
    return <MissingStudent />;
  }
  return (
    <StudentReport
      student={student}
      entries={entriesForStudent(listRecords(), student.id)}
      rewriteEnabled={isModelKeySet()}
    />
  );
}
