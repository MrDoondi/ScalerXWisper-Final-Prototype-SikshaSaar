"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { buildDraft } from "@/lib/notes/build-draft";
import { readDraftResponse } from "@/lib/notes/draft-response";
import {
  chooseStudent,
  editCardText,
  type EditableCard,
} from "@/lib/notes/edit-draft";
import { isUnnamedClass } from "@/lib/notes/unnamed-class";
import {
  NOTE_STORAGE_KEY,
  type ClassDraft,
  type DraftCard,
  type Interaction,
  type NoteFlag,
} from "@/lib/notes/types";
import { CLASS_STUDENTS, type StudentRecord } from "@/lib/register/class";
import { BrandLink } from "./BrandLink";
import { RewriteControl } from "./RewriteControl";
import styles from "./DraftScreen.module.css";

type ScreenState = "loading" | "empty" | "confirm" | "ready";
type SaveState = "idle" | "saving" | "saved" | "error";

type Editor = {
  note: string;
  activity: string;
  interaction: Interaction;
  cards: EditableCard[];
};

const INTERACTIONS: Interaction[] = [
  "lab",
  "debate",
  "discussion",
  "roleplay",
  "dramatic_presentation",
  "unspecified",
];

function editorFrom(saved: string, draft: ClassDraft): Editor {
  return {
    note: saved,
    activity: draft.activity,
    interaction: draft.interaction,
    cards: draft.cards.map((card, index) => ({ ...card, id: `card-${index}` })),
  };
}

export function DraftScreen() {
  const [state, setState] = useState<ScreenState>("loading");
  const [editor, setEditor] = useState<Editor | null>(null);
  const [heard, setHeard] = useState<string | null>(null);
  const [askWho, setAskWho] = useState(false);
  const [modelKeySet, setModelKeySet] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("idle");

  useEffect(() => {
    const saved = sessionStorage.getItem(NOTE_STORAGE_KEY) ?? "";
    if (!saved.trim()) {
      setState("empty");
      return;
    }
    let cancelled = false;
    const useLocal = () => {
      if (cancelled) {
        return;
      }
      setEditor(editorFrom(saved, buildDraft(saved, CLASS_STUDENTS)));
      setHeard(null);
      setAskWho(isUnnamedClass(saved, CLASS_STUDENTS));
      setModelKeySet(false);
      setState("ready");
    };
    void (async () => {
      try {
        const response = await fetch("/api/draft", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ note: saved }),
        });
        if (!response.ok) {
          useLocal();
          return;
        }
        const parsed = readDraftResponse(await response.json());
        if (!parsed || cancelled) {
          useLocal();
          return;
        }
        setEditor(editorFrom(saved, parsed));
        setHeard(parsed.heard);
        setAskWho(parsed.askWho);
        setModelKeySet(parsed.modelKeySet);
        setState(parsed.heard ? "confirm" : "ready");
      } catch {
        useLocal();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const needsFix = editor?.cards.some((card) => card.flags.length > 0 || card.studentIds.length === 0) ?? false;
  const blocked = askWho || needsFix;

  async function save() {
    if (!editor || blocked) {
      return;
    }
    setSaveState("saving");
    try {
      const response = await fetch("/api/records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          note: editor.note,
          activity: editor.activity,
          interaction: editor.interaction,
          cards: editor.cards.map((card) => ({
            text: card.text,
            studentIds: card.studentIds,
          })),
        }),
      });
      if (!response.ok) {
        setSaveState("error");
        return;
      }
      setSaveState("saved");
    } catch {
      setSaveState("error");
    }
  }

  function updateCard(id: string, next: EditableCard) {
    setSaveState("idle");
    setEditor((current) =>
      current
        ? { ...current, cards: current.cards.map((card) => (card.id === id ? next : card)) }
        : current,
    );
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <BrandLink />
        <span className={styles.nav}>
          <Link className={styles.back} href="/class">
            Class
          </Link>
          <Link className={styles.back} href="/roster">
            Roster
          </Link>
          <Link className={styles.back} href="/">
            Back
          </Link>
        </span>
      </header>
      <h1 className={styles.title}>The draft</h1>
      <p className={styles.lead}>One class moment, and one card for each child the note names.</p>

      {state === "loading" ? <p className={styles.quiet}>Reading the note…</p> : null}
      {state === "empty" ? (
        <p className={styles.quiet}>
          There is no note yet. Go back and write what happened, then open the draft again.
        </p>
      ) : null}
      {state === "confirm" && heard ? (
        <section className={styles.activity}>
          <p className={styles.kicker}>What I heard</p>
          <p className={styles.quiet}>{heard}</p>
          <button type="button" className={styles.save} onClick={() => setState("ready")}>
            Show the cards
          </button>
          <p className={styles.quiet}>
            <Link className={styles.back} href="/">
              Change the note
            </Link>
          </p>
        </section>
      ) : null}

      {state === "ready" && editor ? (
        <>
          <section className={styles.activity}>
            <p className={styles.kicker}>Class moment</p>
            <textarea
              className={styles.cardText}
              rows={3}
              value={editor.activity}
              aria-label="Class moment"
              onChange={(event) => {
                setSaveState("idle");
                setEditor({ ...editor, activity: event.target.value });
              }}
            />
            <div className={styles.choices} role="group" aria-label="Interaction">
              {INTERACTIONS.map((interaction) => (
                <button
                  key={interaction}
                  type="button"
                  className={editor.interaction === interaction ? styles.choiceOn : styles.choice}
                  onClick={() => {
                    setSaveState("idle");
                    setEditor({ ...editor, interaction });
                  }}
                >
                  {interactionLabel(interaction)}
                </button>
              ))}
            </div>
          </section>

          {editor.cards.length === 0 ? (
            <p className={styles.quiet}>
              {askWho
                ? "Who was this about? Go back and name the students. Nothing is saved for the whole class."
                : "No child was named in this note."}
            </p>
          ) : (
            <ul className={styles.cards}>
              {editor.cards.map((card) => (
                <li key={card.id} className={styles.card}>
                  <h2>{cardHeading(card, CLASS_STUDENTS)}</h2>
                  <textarea
                    className={styles.cardText}
                    rows={3}
                    value={card.text}
                    aria-label={`Words for ${cardHeading(card, CLASS_STUDENTS)}`}
                    onChange={(event) =>
                      updateCard(card.id, editCardText(card, event.target.value, CLASS_STUDENTS))
                    }
                  />
                  {card.flags.length > 0 ? (
                    <ul className={styles.flags}>
                      {card.flags.map((flag) => (
                        <li key={flag}>{flagLabel(flag)}</li>
                      ))}
                    </ul>
                  ) : null}
                  {choiceStudents(card, CLASS_STUDENTS).length > 0 ? (
                    <div className={styles.choices}>
                      {choiceStudents(card, CLASS_STUDENTS).map((student) => (
                        <button
                          key={student.id}
                          type="button"
                          className={styles.choice}
                          onClick={() =>
                            updateCard(card.id, chooseStudent(card, student.id, CLASS_STUDENTS))
                          }
                        >
                          This is {student.rollNumber} {student.displayName}
                        </button>
                      ))}
                    </div>
                  ) : null}
                  <RewriteControl
                    sentence={card.text}
                    enabled={modelKeySet}
                    onAccept={(candidate) => updateCard(card.id, editCardText(card, candidate, CLASS_STUDENTS))}
                  />
                  <button
                    type="button"
                    className={styles.remove}
                    onClick={() => {
                      setSaveState("idle");
                      setEditor({
                        ...editor,
                        cards: editor.cards.filter((item) => item.id !== card.id),
                      });
                    }}
                  >
                    Remove card
                  </button>
                </li>
              ))}
            </ul>
          )}

          {needsFix ? (
            <p className={styles.hold}>Choose a student and clear the notes above before saving.</p>
          ) : null}
          <button type="button" className={styles.save} onClick={() => void save()} disabled={blocked || saveState === "saving"}>
            {saveState === "saving" ? "Saving…" : "Save"}
          </button>
          {saveState === "saved" ? (
            <p className={styles.saved}>
              Saved for this class. <Link href="/class">Open the class log.</Link>
            </p>
          ) : null}
          {saveState === "error" ? (
            <p className={styles.hold} role="alert">
              Could not save. The draft is still on this page.
            </p>
          ) : null}
        </>
      ) : null}
    </main>
  );
}

function choiceStudents(card: EditableCard, roster: StudentRecord[]): StudentRecord[] {
  if (card.studentIds.length > 0 && !card.flags.some((flag) => flag === "ambiguous_name" || flag === "unknown_name" || flag === "close_name" || flag === "unclear_who")) {
    return [];
  }
  if (card.candidateIds.length === 0) {
    return [];
  }
  const ids = card.candidateIds;
  return ids
    .map((id) => roster.find((student) => student.id === id))
    .filter((student): student is StudentRecord => Boolean(student));
}

function cardHeading(card: DraftCard, roster: StudentRecord[]): string {
  if (card.studentIds.length > 0) {
    return card.studentIds
      .map((id) => roster.find((student) => student.id === id)?.displayName ?? "Student")
      .join(" and ");
  }
  if (card.candidateIds.length > 0) {
    return card.mention ?? "Choose the student";
  }
  if (card.flags.includes("unclear_who")) {
    return "Not sure who";
  }
  return card.mention ?? "Note";
}

function interactionLabel(interaction: Interaction): string {
  switch (interaction) {
    case "lab":
      return "Lab";
    case "debate":
      return "Debate";
    case "discussion":
      return "Discussion";
    case "roleplay":
      return "Role play";
    case "dramatic_presentation":
      return "Dramatic presentation";
    case "unspecified":
      return "Class moment";
    default: {
      const neverInteraction: never = interaction;
      return neverInteraction;
    }
  }
}

function flagLabel(flag: NoteFlag): string {
  switch (flag) {
    case "ambiguous_name":
      return "Two students share this name. Choose which one.";
    case "unknown_name":
      return "This name is not close to anyone on the class list. Remove the card.";
    case "close_name":
      return "This spelling is close to one student. Choose them if this is the right child.";
    case "unclear_who":
      return "It is not clear who this is about. Remove the card.";
    case "vague":
      return "Rewrite this in the teacher’s own clearer words.";
    case "harsh":
      return "Soften this in the box above before it is saved.";
    default: {
      const neverFlag: never = flag;
      return neverFlag;
    }
  }
}
