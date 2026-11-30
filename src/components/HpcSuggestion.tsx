import type { HpcCue } from "@/lib/reports/hpc-cues";
import { formatDay } from "@/lib/reports/student-report";
import styles from "./HpcSuggestion.module.css";

function cueDetail(cue: HpcCue): string {
  if (cue.count < 2) {
    return `${cue.bandLabel}. The saved note shows this.`;
  }
  const dates = cue.olderDays.map((day) => formatDay(day));
  if (dates.length === 0) {
    return `${cue.bandLabel}. Seen in ${cue.count} saved notes.`;
  }
  return `${cue.bandLabel}. Seen in ${cue.count} saved notes. Also ${dates.join(", ")}.`;
}

export function HpcSuggestion({ studentId, cues }: { studentId: string; cues: readonly HpcCue[] }) {
  if (cues.length === 0) {
    return (
      <p className={styles.empty}>
        No saved note uses a listed word for good, developing, or more support, so nothing is suggested.
      </p>
    );
  }
  return (
    <ul className={styles.list}>
      {cues.map((cue) => (
        <li key={cue.id}>
          <a className={styles.card} href={`/report/student/${studentId}#note-${cue.noteId}`}>
            <mark>{cue.label}</mark>
            <span>{cueDetail(cue)}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
