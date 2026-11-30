"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import styles from "./RewriteControl.module.css";

type Phase = "idle" | "waiting" | "candidate" | "saved" | "failed";

export function RewriteControl({
  sentence,
  enabled,
  recordId,
  studentId,
  onAccept,
}: {
  sentence: string;
  enabled: boolean;
  recordId?: string;
  studentId?: string;
  onAccept?: (candidate: string) => void;
}) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("idle");
  const [instruction, setInstruction] = useState("");
  const [candidate, setCandidate] = useState<string | null>(null);

  if (!enabled) {
    return null;
  }

  async function ask() {
    const trimmed = instruction.trim();
    if (!trimmed) {
      return;
    }
    setPhase("waiting");
    setCandidate(null);
    try {
      const response = await fetch("/api/rewrite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sentence, instruction: trimmed }),
      });
      const payload = (await response.json()) as { candidate?: unknown };
      if (!response.ok || typeof payload.candidate !== "string" || !payload.candidate.trim()) {
        setPhase("failed");
        return;
      }
      setCandidate(payload.candidate);
      setPhase("candidate");
    } catch {
      setPhase("failed");
    }
  }

  async function accept() {
    if (!candidate) {
      return;
    }
    if (onAccept) {
      onAccept(candidate);
      setCandidate(null);
      setInstruction("");
      setPhase("idle");
      return;
    }
    if (!recordId || !studentId) {
      setPhase("failed");
      return;
    }
    try {
      const response = await fetch("/api/records/card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recordId, studentId, from: sentence, text: candidate }),
      });
      if (!response.ok) {
        setPhase("failed");
        return;
      }
      setPhase("saved");
      router.refresh();
    } catch {
      setPhase("failed");
    }
  }

  function dismiss() {
    setCandidate(null);
    setPhase("idle");
  }

  return (
    <div className={styles.box}>
      {phase === "candidate" && candidate ? (
        <>
          <p className={styles.kicker}>Suggested rewrite</p>
          <p className={styles.candidate}>{candidate}</p>
          <div className={styles.actions}>
            <button type="button" className={styles.ask} onClick={() => void accept()}>
              Accept
            </button>
            <button type="button" className={styles.dismiss} onClick={dismiss}>
              Dismiss
            </button>
          </div>
        </>
      ) : null}
      {phase === "saved" ? <p className={styles.saved}>Saved. The original line was replaced.</p> : null}
      {phase === "idle" || phase === "waiting" || phase === "failed" ? (
        <>
          <label className={styles.label}>
            How should this read?
            <input
              className={styles.input}
              value={instruction}
              onChange={(event) => {
                setInstruction(event.target.value);
                if (phase === "failed") {
                  setPhase("idle");
                }
              }}
            />
          </label>
          <button type="button" className={styles.ask} onClick={() => void ask()} disabled={phase === "waiting" || instruction.trim().length === 0}>
            {phase === "waiting" ? "Rewriting…" : "Rewrite"}
          </button>
        </>
      ) : null}
      {phase === "failed" ? (
        <p className={styles.failed} role="alert">
          Could not rewrite. The original is unchanged.
        </p>
      ) : null}
    </div>
  );
}
