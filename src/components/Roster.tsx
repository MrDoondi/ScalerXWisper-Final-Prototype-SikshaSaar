import Link from "next/link";
import { CLASS_PROFILE, CLASS_STUDENTS } from "@/lib/register/class";
import { entriesForStudent, formatDay, interactionLabel } from "@/lib/reports/student-report";
import { BrandLink } from "./BrandLink";
import styles from "./Roster.module.css";

export function Roster({ records }: { records: readonly unknown[] }) {
  const students = [...CLASS_STUDENTS].sort((left, right) => left.rollNumber - right.rollNumber);
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <BrandLink />
        <span className={styles.nav}>
          <Link className={styles.back} href="/class">
            Class log
          </Link>
          <Link className={styles.back} href="/">
            Back
          </Link>
        </span>
      </header>
      <h1 className={styles.title}>Class 9-B</h1>
      <p className={styles.lead}>
        {CLASS_PROFILE.stage} · {CLASS_PROFILE.subject}. {CLASS_PROFILE.teacherName}, {CLASS_PROFILE.teacherRole}.
        Each child shows the notes already saved about them.
      </p>
      <ol className={styles.rows}>
        {students.map((student) => {
          const entries = entriesForStudent(records, student.id);
          return (
            <li key={student.id} className={styles.row}>
              <div className={styles.head}>
                <span className={styles.roll}>{student.rollNumber}</span>
                <Link className={styles.name} href={`/report/student/${student.id}`}>
                  {student.displayName}
                </Link>
                <Link className={styles.report} href={`/report/student/${student.id}`}>
                  Open
                </Link>
              </div>
              {entries.length === 0 ? (
                <p className={styles.quiet}>No class note yet.</p>
              ) : (
                <ul className={styles.notes}>
                  {entries.map((entry) => (
                    <li key={entry.id} className={styles.note}>
                      <p className={styles.kind}>
                        {formatDay(entry.day)} · {interactionLabel(entry.interaction)}
                      </p>
                      <p className={styles.words}>{entry.text}</p>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
    </main>
  );
}
