import Link from "next/link";
import { CLASS_PROFILE, type StudentRecord } from "@/lib/register/class";
import type { HpcCue } from "@/lib/reports/hpc-cues";
import { formatDay, interactionLabel, type ReportEntry } from "@/lib/reports/student-report";
import { BrandLink } from "./BrandLink";
import { HpcSuggestion } from "./HpcSuggestion";
import { RewriteControl } from "./RewriteControl";
import styles from "./StudentReport.module.css";

export function StudentReport({
  student,
  entries,
  rewriteEnabled,
}: {
  student: StudentRecord;
  entries: ReportEntry[];
  rewriteEnabled: boolean;
}) {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <BrandLink />
        <span className={styles.nav}>
          <Link className={styles.back} href="/roster">
            Roster
          </Link>
          <Link className={styles.back} href="/class">
            Class log
          </Link>
        </span>
      </header>
      <p className={styles.kicker}>
        {student.rollNumber} · {CLASS_PROFILE.section} · {CLASS_PROFILE.subject}
      </p>
      <h1 className={styles.title}>{student.displayName}</h1>
      <Link className={styles.hpc} href={`/report/student/${student.id}/hpc`}>
        HPC suggestions
      </Link>
      <p className={styles.lead}>
        {CLASS_PROFILE.teacherName}, {CLASS_PROFILE.teacherRole}. Saved class notes about this child, newest first.
      </p>
      {entries.length === 0 ? (
        <p className={styles.quiet}>No class note has been saved for this student yet.</p>
      ) : (
        <ol className={styles.entries}>
          {entries.map((entry) => (
            <li id={`note-${entry.id}`} key={entry.id} className={styles.entry}>
              <p className={styles.kind}>
                {formatDay(entry.day)} · {interactionLabel(entry.interaction)}
              </p>
              <p className={styles.activity}>{entry.activity || "No class moment was written."}</p>
              <p className={styles.saved}>Saved note</p>
              <p className={styles.text}>{entry.text}</p>
              {entry.parts.map((part, index) => (
                <RewriteControl
                  key={`${entry.id}-${index}`}
                  sentence={part}
                  enabled={rewriteEnabled}
                  recordId={entry.id}
                  studentId={student.id}
                />
              ))}
            </li>
          ))}
        </ol>
      )}
    </main>
  );
}

export function StudentHpc({
  student,
  cues,
}: {
  student: StudentRecord;
  cues: readonly HpcCue[];
}) {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <BrandLink />
        <Link className={styles.back} href={`/report/student/${student.id}`}>
          Notes
        </Link>
      </header>
      <p className={styles.kicker}>
        {student.rollNumber} · {CLASS_PROFILE.section} · {CLASS_PROFILE.subject}
      </p>
      <h1 className={styles.title}>HPC suggestions</h1>
      <p className={styles.lead}>
        {student.displayName}. Words found in the saved notes.
      </p>
      <HpcSuggestion studentId={student.id} cues={cues} />
    </main>
  );
}

export function MissingStudent() {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <BrandLink />
        <Link className={styles.back} href="/roster">
          Roster
        </Link>
      </header>
      <h1 className={styles.title}>Student not found</h1>
      <p className={styles.lead}>This student is not on the Class 9-B register.</p>
    </main>
  );
}
