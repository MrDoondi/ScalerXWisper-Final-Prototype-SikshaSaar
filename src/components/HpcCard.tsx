"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { CLASS_PROFILE } from "@/lib/register/class";
import { BrandLink } from "./BrandLink";
import {
  ABILITIES,
  LEARNER_STATEMENTS,
  LEVEL_DETAILS,
  LEVELS,
  OFFICIAL_INTERACTIONS,
  PARAMETERS,
  PEER_STATEMENTS,
  PEDAGOGIES,
  SAMPLE_LEARNER_NOTE,
  SAMPLE_PEER_NOTE,
  abilityLabel,
  levelLabel,
  parameterTotal,
  type Ability,
  type HpcSheet,
  type Level,
  type SheetMarks,
} from "@/lib/reports/hpc";
import { formatDay, interactionLabel } from "@/lib/reports/student-report";
import styles from "./HpcCard.module.css";

const PARTS: readonly { id: string; title: string; note: string; current?: boolean }[] = [
  { id: "A", title: "Learner information", note: "Date of birth, attendance, APAAR, UDISE, and family occupation stay blank." },
  { id: "B", title: "Group project", note: "Not filled from a class note." },
  { id: "C", title: "Problem-based inquiry", note: "Not filled from a class note." },
  { id: "D", title: "Classroom interactions", note: "This is the working page.", current: true },
  { id: "E", title: "Online courses", note: "Not filled from a class note." },
  { id: "F", title: "Hours spent", note: "Not filled from a class note." },
];

const BLANKS = ["Date of birth", "Attendance", "APAAR", "UDISE", "Family occupation"];

type SaveState = "idle" | "saving" | "saved" | "error";

export function HpcCard({
  studentId,
  studentName,
  rollNumber,
  initialSheets,
}: {
  studentId: string;
  studentName: string;
  rollNumber: number;
  initialSheets: HpcSheet[];
}) {
  const [sheets, setSheets] = useState(initialSheets);
  const [openId, setOpenId] = useState(initialSheets[0]?.id ?? "");
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const sheetsRef = useRef(initialSheets);
  const savedRef = useRef(new Map(initialSheets.map((sheet) => [sheet.id, sheet.marks])));
  const chain = useRef(Promise.resolve());
  const latest = useRef(0);
  const open = sheets.find((sheet) => sheet.id === openId) ?? null;

  function update(recordId: string, recipe: (marks: SheetMarks) => SheetMarks, saveNow: boolean) {
    const current = sheetsRef.current.find((sheet) => sheet.id === recordId);
    if (!current) {
      return;
    }
    const next = recipe(current.marks);
    const nextSheets = sheetsRef.current.map((sheet) => (sheet.id === recordId ? { ...sheet, marks: next } : sheet));
    sheetsRef.current = nextSheets;
    setSheets(nextSheets);
    if (saveNow) {
      void persist(recordId, next);
    }
  }

  function persist(recordId: string, marks: SheetMarks) {
    const ticket = latest.current + 1;
    latest.current = ticket;
    setSaveState("saving");
    chain.current = chain.current.then(async () => {
      let ok = false;
      try {
        const response = await fetch("/api/hpc", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ studentId, recordId, marks }),
        });
        ok = response.ok;
      } catch {
        ok = false;
      }
      if (ticket !== latest.current) {
        return;
      }
      if (ok) {
        savedRef.current.set(recordId, marks);
        setSaveState("saved");
        return;
      }
      const previous = savedRef.current.get(recordId);
      if (previous) {
        const restored = sheetsRef.current.map((sheet) => (sheet.id === recordId ? { ...sheet, marks: previous } : sheet));
        sheetsRef.current = restored;
        setSheets(restored);
      }
      setSaveState("error");
    });
  }

  return (
    <main className={styles.page}>
      <header className={`${styles.header} ${styles.noprint}`}>
        <BrandLink />
        <span className={styles.nav}>
          <Link className={styles.back} href={`/report/student/${studentId}`}>
            Student report
          </Link>
          <Link className={styles.back} href="/roster">
            Roster
          </Link>
        </span>
      </header>
      <p className={styles.kicker}>Secondary Stage · Holistic Progress Card</p>
      <h1 className={styles.title}>{studentName}</h1>
      <p className={styles.lead}>
        Part D is filled from saved class notes. The teacher ticks the parameters and chooses the level. The total is only a count.
      </p>

      <dl className={styles.identity}>
        <div>
          <dt>School</dt>
          <dd />
        </div>
        <div>
          <dt>Class</dt>
          <dd>{CLASS_PROFILE.section}</dd>
        </div>
        <div>
          <dt>Student</dt>
          <dd>{studentName}</dd>
        </div>
        <div>
          <dt>Roll number</dt>
          <dd>{rollNumber}</dd>
        </div>
        <div>
          <dt>Teacher</dt>
          <dd>
            {CLASS_PROFILE.teacherName}, {CLASS_PROFILE.teacherRole}
          </dd>
        </div>
        {BLANKS.map((label) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd />
          </div>
        ))}
      </dl>

      <ol className={styles.parts}>
        {PARTS.map((part) => (
          <li key={part.id} className={part.current ? styles.partOn : styles.part}>
            <p>
              Part {part.id}. {part.title}
            </p>
            <p>{part.note}</p>
          </li>
        ))}
      </ol>

      {sheets.length === 0 ? (
        <p className={styles.quiet}>No class moment has been saved for this student, so there is no Part D sheet yet.</p>
      ) : (
        <>
          <div className={`${styles.year} ${styles.noprint}`} role="list" aria-label="Saved classroom interactions">
            {sheets.map((sheet) => (
              <button
                key={sheet.id}
                type="button"
                className={sheet.id === openId ? styles.yearOn : styles.yearItem}
                aria-pressed={sheet.id === openId}
                onClick={() => setOpenId(sheet.id)}
              >
                {formatDay(sheet.day)} · {interactionLabel(sheet.interaction)}
              </button>
            ))}
          </div>
          {open ? <Sheet sheet={open} onUpdate={update} /> : null}
          <p className={`${styles.status} ${styles.noprint}`} role="status">
            {saveState === "saving" ? "Saving the ticks…" : null}
            {saveState === "saved" ? "Saved on this machine." : null}
            {saveState === "error" ? "Could not save these ticks. Try the tick again." : null}
          </p>
        </>
      )}
    </main>
  );
}

function Sheet({
  sheet,
  onUpdate,
}: {
  sheet: HpcSheet;
  onUpdate: (recordId: string, recipe: (marks: SheetMarks) => SheetMarks, saveNow: boolean) => void;
}) {
  const marks = sheet.marks;
  const matched = OFFICIAL_INTERACTIONS.find((item) => item.from === sheet.interaction)?.id ?? "";

  function edit(recipe: (marks: SheetMarks) => SheetMarks, saveNow: boolean) {
    onUpdate(sheet.id, recipe, saveNow);
  }

  return (
    <article className={styles.sheet} aria-label={`Part D for ${formatDay(sheet.day)}`}>
      <div className={`${styles.sheetBar} ${styles.noprint}`}>
        <p>
          {formatDay(sheet.day)} · {interactionLabel(sheet.interaction)}
        </p>
        <button type="button" className={styles.print} onClick={() => window.print()}>
          Print this sheet
        </button>
      </div>
      <h2>Part D. Classroom interaction</h2>
      <fieldset className={styles.block}>
        <legend>Interaction</legend>
        <ul className={styles.ticks}>
          {OFFICIAL_INTERACTIONS.map((item) => (
            <li key={item.id}>
              <span className={item.id === matched ? styles.markOn : styles.mark} aria-hidden="true" />
              <span>
                {item.label}
                {item.id === matched ? <span className={styles.sr}> Selected from the saved class moment</span> : null}
              </span>
            </li>
          ))}
        </ul>
        <label className={styles.field}>
          Another type
          <input
            value={marks.otherInteraction}
            maxLength={500}
            onChange={(event) => edit((current) => ({ ...current, otherInteraction: event.target.value }), false)}
            onBlur={(event) => edit((current) => ({ ...current, otherInteraction: event.target.value }), true)}
          />
        </label>
      </fieldset>

      <label className={styles.field}>
        Subject
        <input
          value={marks.subject}
          maxLength={500}
          onChange={(event) => edit((current) => ({ ...current, subject: event.target.value }), false)}
          onBlur={(event) => edit((current) => ({ ...current, subject: event.target.value }), true)}
        />
      </label>
      <label className={styles.field}>
        Curricular goal
        <input
          value={marks.curricularGoal}
          maxLength={500}
          onChange={(event) => edit((current) => ({ ...current, curricularGoal: event.target.value }), false)}
          onBlur={(event) => edit((current) => ({ ...current, curricularGoal: event.target.value }), true)}
        />
      </label>
      <label className={styles.field}>
        Competency
        <input
          value={marks.competency}
          maxLength={500}
          onChange={(event) => edit((current) => ({ ...current, competency: event.target.value }), false)}
          onBlur={(event) => edit((current) => ({ ...current, competency: event.target.value }), true)}
        />
      </label>

      <fieldset className={styles.block}>
        <legend>Pedagogies</legend>
        <ul className={styles.ticks}>
          {PEDAGOGIES.map((item) => (
            <li key={item.id}>
              <label>
                <input
                  type="checkbox"
                  checked={marks.pedagogies.includes(item.id)}
                  onChange={(event) =>
                    edit((current) => ({ ...current, pedagogies: togglePedagogy(current.pedagogies, item.id, event.target.checked) }), true)
                  }
                />
                {item.label}
              </label>
            </li>
          ))}
        </ul>
      </fieldset>

      <p className={styles.topic}>
        <span>Topic</span>
        {sheet.activity || "No class moment was written."}
      </p>
      <label className={styles.field}>
        Duration
        <input
          value={marks.duration}
          maxLength={500}
          onChange={(event) => edit((current) => ({ ...current, duration: event.target.value }), false)}
          onBlur={(event) => edit((current) => ({ ...current, duration: event.target.value }), true)}
        />
      </label>
      <label className={styles.field}>
        Prior preparation, materials, and notes
        <textarea
          rows={2}
          value={marks.preparation}
          maxLength={500}
          onChange={(event) => edit((current) => ({ ...current, preparation: event.target.value }), false)}
          onBlur={(event) => edit((current) => ({ ...current, preparation: event.target.value }), true)}
        />
      </label>
      <p className={styles.comment}>
        <span>Teacher’s note</span>
        {sheet.text}
      </p>

      {ABILITIES.map((ability) => (
        <AbilityBlock key={ability} ability={ability} marks={marks} onEdit={edit} />
      ))}

      <Reflection
        title="Learner"
        statements={LEARNER_STATEMENTS}
        ticks={marks.learnerTicks}
        note={marks.learnerNote}
        example={sheet.example ? SAMPLE_LEARNER_NOTE : ""}
        onTick={(ability, index, checked) =>
          edit((current) => ({ ...current, learnerTicks: toggleGroup(current.learnerTicks, ability, index, checked) }), true)
        }
        onNote={(value, saveNow) => edit((current) => ({ ...current, learnerNote: value }), saveNow)}
      />
      <Reflection
        title="Peer"
        statements={PEER_STATEMENTS}
        ticks={marks.peerTicks}
        note={marks.peerNote}
        example={sheet.example ? SAMPLE_PEER_NOTE : ""}
        onTick={(ability, index, checked) =>
          edit((current) => ({ ...current, peerTicks: toggleGroup(current.peerTicks, ability, index, checked) }), true)
        }
        onNote={(value, saveNow) => edit((current) => ({ ...current, peerNote: value }), saveNow)}
      />
    </article>
  );
}

function AbilityBlock({
  ability,
  marks,
  onEdit,
}: {
  ability: Ability;
  marks: SheetMarks;
  onEdit: (recipe: (marks: SheetMarks) => SheetMarks, saveNow: boolean) => void;
}) {
  const chosen = marks.level[ability];
  return (
    <fieldset className={styles.block}>
      <legend>{abilityLabel(ability)}</legend>
      <ul className={styles.ticks}>
        {PARAMETERS[ability].map((statement, index) => (
          <li key={statement}>
            <label>
              <input
                type="checkbox"
                checked={marks.ticks[ability][index] ?? false}
                onChange={(event) =>
                  onEdit(
                    (current) => ({
                      ...current,
                      ticks: toggleGroup(current.ticks, ability, index, event.target.checked),
                    }),
                    true,
                  )
                }
              />
              {statement}
            </label>
          </li>
        ))}
      </ul>
      <p className={styles.total}>Total {parameterTotal(marks.ticks[ability])}</p>
      <div className={styles.levels} role="group" aria-label={`${abilityLabel(ability)} level`}>
        {LEVELS.map((level) => (
          <button
            key={level}
            type="button"
            className={chosen === level ? styles.levelOn : styles.level}
            aria-pressed={chosen === level}
            onClick={() =>
              onEdit(
                (current) => ({
                  ...current,
                  level: { ...current.level, [ability]: current.level[ability] === level ? null : level },
                }),
                true,
              )
            }
          >
            {levelLabel(level)}
          </button>
        ))}
      </div>
      <ul className={styles.scale}>
        {LEVELS.map((level) => (
          <li key={level}>
            <strong>{levelLabel(level)}.</strong> {LEVEL_DETAILS[level]}
          </li>
        ))}
      </ul>
    </fieldset>
  );
}

function Reflection({
  title,
  statements,
  ticks,
  note,
  example,
  onTick,
  onNote,
}: {
  title: string;
  statements: Record<Ability, readonly string[]>;
  ticks: Record<Ability, boolean[]>;
  note: string;
  example: string;
  onTick: (ability: Ability, index: number, checked: boolean) => void;
  onNote: (value: string, saveNow: boolean) => void;
}) {
  return (
    <section className={styles.block}>
      <h3>{title}</h3>
      {ABILITIES.map((ability) => (
        <fieldset key={ability} className={styles.inner}>
          <legend>{abilityLabel(ability)}</legend>
          <ul className={styles.ticks}>
            {statements[ability].map((statement, index) => (
              <li key={statement}>
                <label>
                  <input
                    type="checkbox"
                    checked={ticks[ability][index] ?? false}
                    onChange={(event) => onTick(ability, index, event.target.checked)}
                  />
                  {statement}
                </label>
              </li>
            ))}
          </ul>
          <p className={styles.total}>Total {parameterTotal(ticks[ability])}</p>
        </fieldset>
      ))}
      {example ? (
        <p className={styles.example}>
          <span>Sample</span>
          {example}
        </p>
      ) : null}
      <label className={styles.field}>
        {title} note
        <textarea
          rows={2}
          value={note}
          maxLength={500}
          onChange={(event) => onNote(event.target.value, false)}
          onBlur={(event) => onNote(event.target.value, true)}
        />
      </label>
    </section>
  );
}

function toggleGroup(
  groups: Record<Ability, boolean[]>,
  ability: Ability,
  index: number,
  checked: boolean,
): Record<Ability, boolean[]> {
  return {
    ...groups,
    [ability]: groups[ability].map((value, item) => (item === index ? checked : value)),
  };
}

function togglePedagogy(chosen: string[], id: string, checked: boolean): string[] {
  if (checked) {
    return chosen.includes(id) ? chosen : [...chosen, id];
  }
  return chosen.filter((item) => item !== id);
}
