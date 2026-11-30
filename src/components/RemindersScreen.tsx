"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { ReminderKind, ReminderRow } from "@/lib/notes/reminders";
import { BrandLink } from "./BrandLink";
import styles from "./RemindersScreen.module.css";

export type DueNotice = {
  id: string;
  text: string;
  when: string;
};

const GROUPS: ReminderKind[] = ["missing", "hpc", "thin"];

export function RemindersScreen({ due, rows }: { due: readonly DueNotice[]; rows: readonly ReminderRow[] }) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [questions, setQuestions] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    fetch("/api/reminders/questions")
      .then((response) => (response.ok ? response.json() : { questions: {} }))
      .then((body: unknown) => {
        if (cancelled) {
          return;
        }
        setQuestions(readQuestions(body));
      })
      .catch(() => {
        if (!cancelled) {
          setQuestions({});
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function dismiss(id: string) {
    setPendingId(id);
    setFailed(false);
    try {
      const response = await fetch("/api/reminders/dismiss", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (!response.ok) {
        setFailed(true);
        return;
      }
      router.refresh();
    } catch {
      setFailed(true);
    } finally {
      setPendingId(null);
    }
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <BrandLink />
        <Link className={styles.back} href="/">
          Back
        </Link>
      </header>
      <h1 className={styles.title}>Reminders</h1>
      <p className={styles.lead}>Due plans from a saved note, and who still needs a closer look.</p>

      <section className={styles.block} aria-labelledby="due-heading">
        <h2 id="due-heading" className={styles.kicker}>
          Due
        </h2>
        {due.length === 0 ? (
          <p className={styles.quiet}>Nothing is due.</p>
        ) : (
          <ul className={styles.list}>
            {due.map((item) => (
              <li key={item.id} className={styles.card}>
                <p className={styles.words}>
                  {item.text}
                  <span className={styles.when}> · {item.when}</span>
                </p>
                <button type="button" className={styles.dismiss} disabled={pendingId === item.id} onClick={() => void dismiss(item.id)}>
                  Dismiss
                </button>
              </li>
            ))}
          </ul>
        )}
        {failed ? <p className={styles.quiet}>Could not dismiss that. It is still in the bell.</p> : null}
      </section>

      {GROUPS.map((kind) => {
        const group = rows.filter((row) => row.kind === kind);
        if (group.length === 0) {
          return null;
        }
        return (
          <section key={kind} className={styles.block} aria-labelledby={`${kind}-heading`}>
            <h2 id={`${kind}-heading`} className={styles.kicker}>
              {kindLabel(kind)}
            </h2>
            <ul className={styles.list}>
              {group.map((row) => (
                <li key={row.id} className={styles.card}>
                  <Link className={styles.name} href={row.href}>
                    {row.title}
                  </Link>
                  <p className={styles.words}>{row.detail}</p>
                  {row.kind === "missing" && questions[row.studentId] ? (
                    <p className={styles.question}>{questions[row.studentId]}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      {due.length === 0 && rows.length === 0 ? <p className={styles.quiet}>Nothing to remind you about.</p> : null}
    </main>
  );
}

function readQuestions(body: unknown): Record<string, string> {
  if (!body || typeof body !== "object" || !("questions" in body)) {
    return {};
  }
  const raw = (body as { questions?: unknown }).questions;
  if (!raw || typeof raw !== "object") {
    return {};
  }
  const questions: Record<string, string> = {};
  for (const [studentId, question] of Object.entries(raw)) {
    if (typeof question === "string" && question.trim()) {
      questions[studentId] = question.trim();
    }
  }
  return questions;
}

function kindLabel(kind: ReminderKind): string {
  switch (kind) {
    case "missing":
      return "Needs an observation";
    case "hpc":
      return "HPC suggestion";
    case "thin":
      return "So far";
    default: {
      const neverKind: never = kind;
      return neverKind;
    }
  }
}
