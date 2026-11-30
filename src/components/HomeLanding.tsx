"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  composeHeard,
  noteBaseForSpeech,
  type BrowserSpeechConstructor,
  type BrowserSpeechSession,
} from "@/lib/notes/speech";
import { NOTE_STORAGE_KEY } from "@/lib/notes/types";
import { BrandLink } from "./BrandLink";
import styles from "./HomeLanding.module.css";

const SAMPLE_NOTE =
  "Today in 9B science we did water filtration. Diya Nair explained how the filter worked. Aarav was good.";

const FULL_PROTOTYPE_URL = "https://scalerxwisper-final-prototype-sikshasaar.onrender.com/";

const WAVE_A =
  "M 0.0 60.0 L 6.0 59.1 L 12.0 56.6 L 18.0 53.5 L 24.0 51.2 L 30.0 50.9 L 36.0 53.5 L 42.0 58.9 L 48.0 66.4 L 54.0 74.4 L 60.0 81.1 L 66.0 84.4 L 72.0 82.2 L 78.0 74.3 L 84.0 63.8 L 90.0 52.5 L 96.0 42.6 L 102.0 36.1 L 108.0 34.0 L 114.0 36.9 L 120.0 44.1 L 126.0 54.3 L 132.0 65.7 L 138.0 75.9 L 144.0 83.1 L 150.0 86.0 L 156.0 83.9 L 162.0 77.4 L 168.0 67.5 L 174.0 56.2 L 180.0 45.7 L 186.0 37.8 L 192.0 34.9 L 198.0 38.2 L 204.0 45.0 L 210.0 53.4 L 216.0 61.2 L 222.0 66.9 L 228.0 69.7 L 234.0 69.5 L 240.0 67.2 L 246.0 64.0 L 252.0 61.3 L 258.0 60.0";
const WAVE_B =
  "M 0.0 60.0 L 6.0 58.0 L 12.0 57.1 L 18.0 58.3 L 24.0 61.6 L 30.0 66.5 L 36.0 71.7 L 42.0 75.6 L 48.0 76.7 L 54.0 73.9 L 60.0 67.2 L 66.0 57.3 L 72.0 46.5 L 78.0 38.3 L 84.0 34.3 L 90.0 35.1 L 96.0 40.6 L 102.0 49.8 L 108.0 60.9 L 114.0 71.9 L 120.0 80.6 L 126.0 85.4 L 132.0 85.4 L 138.0 80.6 L 144.0 71.9 L 150.0 60.9 L 156.0 49.8 L 162.0 40.6 L 168.0 35.1 L 174.0 34.3 L 180.0 38.3 L 186.0 46.5 L 192.0 57.2 L 198.0 67.4 L 204.0 74.4 L 210.0 77.3 L 216.0 76.3 L 222.0 72.3 L 228.0 66.9 L 234.0 61.8 L 240.0 58.1 L 246.0 56.7 L 252.0 57.3 L 258.0 59.3";

export function HomeLanding({ modelKeySet }: { modelKeySet: boolean }) {
  const router = useRouter();
  const [note, setNote] = useState(SAMPLE_NOTE);
  const [listening, setListening] = useState(false);
  const [speechNote, setSpeechNote] = useState<string | null>(null);
  const [reminderCount, setReminderCount] = useState<number | null>(null);
  const [due, setDue] = useState<DueNotice[]>([]);
  const [bellOpening, setBellOpening] = useState(false);
  const [keyNoticeOpen, setKeyNoticeOpen] = useState(!modelKeySet);
  const recognitionRef = useRef<BrowserSpeechSession | null>(null);
  const baseRef = useRef("");

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      recognitionRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!keyNoticeOpen) {
      return;
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setKeyNoticeOpen(false);
      }
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [keyNoticeOpen]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/reminders")
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error("read_failed"))))
      .then((body: unknown) => {
        if (cancelled) {
          return;
        }
        const parsed = readReminderNotice(body);
        setReminderCount(parsed.count);
        setDue(parsed.due);
      })
      .catch(() => {
        if (!cancelled) {
          setReminderCount(null);
          setDue([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function dismissDue(id: string) {
    try {
      const response = await fetch("/api/reminders/dismiss", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (!response.ok) {
        return;
      }
      setDue((items) => items.filter((item) => item.id !== id));
      setReminderCount((count) => (count === null ? count : Math.max(0, count - 1)));
    } catch {
      // The due line stays in the bell.
    }
  }

  function stopListening() {
    recognitionRef.current?.stop();
    setListening(false);
  }

  function startListening() {
    const Ctor = listenConstructor();
    if (!Ctor) {
      setSpeechNote("This browser cannot listen. Type the note below.");
      return;
    }
    recognitionRef.current?.abort();
    const recognition = new Ctor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-IN";
    baseRef.current = noteBaseForSpeech(note, [SAMPLE_NOTE]);
    recognition.onresult = (event) => {
      let heard = "";
      for (let index = 0; index < event.results.length; index += 1) {
        heard += event.results[index]?.[0]?.transcript ?? "";
      }
      setNote(composeHeard(baseRef.current, heard));
    };
    recognition.onerror = (event) => {
      if (recognitionRef.current !== recognition) {
        return;
      }
      if (event.error === "aborted" || event.error === "no-speech") {
        return;
      }
      setListening(false);
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setSpeechNote("The microphone is blocked. Type the note below.");
        return;
      }
      setSpeechNote("Listening failed. Type the note below.");
    };
    recognition.onend = () => {
      if (recognitionRef.current === recognition) {
        setListening(false);
      }
    };
    recognitionRef.current = recognition;
    try {
      recognition.start();
      setListening(true);
      setSpeechNote(null);
    } catch {
      setSpeechNote("This browser cannot listen. Type the note below.");
      setListening(false);
    }
  }

  function toggleListening() {
    if (listening) {
      stopListening();
      return;
    }
    startListening();
  }

  function openDraft() {
    stopListening();
    const text = note.trim();
    if (!text) {
      return;
    }
    sessionStorage.setItem(NOTE_STORAGE_KEY, text);
    router.push("/draft");
  }

  return (
    <main className={styles.page}>
      {keyNoticeOpen ? (
        <div className={styles.keyScrim}>
          <div className={styles.keyDialog} role="dialog" aria-modal="true" aria-labelledby="key-notice-title">
            <h2 id="key-notice-title">The API key is not set</h2>
            <p>This is a prototype. For the full prototype, open the app link.</p>
            <a className={styles.keyLink} href={FULL_PROTOTYPE_URL}>
              Open the full prototype
            </a>
            <button type="button" className={styles.keyContinue} onClick={() => setKeyNoticeOpen(false)}>
              Continue here
            </button>
          </div>
        </div>
      ) : null}
      <img className={styles.vineTop} src="/vine-top.png" alt="" />
      <img className={styles.vineCorner} src="/vine-corner.png" alt="" />
      <img className={styles.scene} src="/class-scene.png" alt="" />

      <header className={styles.topbar}>
        <BrandLink />
        <nav className={styles.topnav} aria-label="Class pages">
          <Link href="/class">Class log</Link>
          <Link href="/roster">Students</Link>
        </nav>
        <div className={styles.topTools}>
          <p className={styles.classPill}>
            <BookIcon />
            Class 9-B · Science
          </p>
          <div className={styles.bellWrap}>
            <Link
              href="/reminders"
              className={bellOpening ? `${styles.bell} ${styles.bellOpening}` : styles.bell}
              prefetch={false}
              aria-label={reminderCount === null || reminderCount === 0 ? "Reminders" : `${reminderCount} reminders`}
              onClick={() => setBellOpening(true)}
            >
              <BellIcon />
              {reminderCount !== null && reminderCount > 0 ? <span className={styles.badge}>{reminderCount}</span> : null}
            </Link>
            {due.length > 0 ? (
              <div className={styles.notice} role="status">
                <p className={styles.noticeTitle}>Due</p>
                <ul className={styles.dueList}>
                  {due.map((item) => (
                    <li key={item.id}>
                      <span>
                        {item.text} · {item.when}
                      </span>
                      <button type="button" className={styles.dismiss} onClick={() => void dismissDue(item.id)}>
                        Dismiss
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </div>
      </header>

      <h1 className={styles.title}>
        Ready to speak?
      </h1>
      <p className={styles.subtitle}>Capture today’s classroom moments with your voice.</p>

      <div className={listening ? `${styles.stage} ${styles.stageListening}` : styles.stage}>
        <SideWave className={styles.waveLeft} primary="#7fa05f" secondary="#a9c08a" />
        <button
          type="button"
          className={listening ? `${styles.mic} ${styles.micListening}` : styles.mic}
          aria-pressed={listening}
          aria-label={listening ? "Stop listening" : "Start listening"}
          onClick={toggleListening}
        >
          <MicIcon />
        </button>
        <SideWave className={styles.waveRight} primary="#e0a050" secondary="#eebf80" />
      </div>

      <p className={styles.record} role="status">
        <MiniWave />
        {listening ? "Listening. Tap the microphone to stop." : speechNote ?? "Tap the microphone to speak."}
        <MiniWave />
      </p>

      <section className={styles.sheet}>
        <label className={styles.noteLabel} htmlFor="class-note">
          Today’s note
        </label>
        <textarea
          id="class-note"
          className={styles.note}
          value={note}
          rows={4}
          onChange={(event) => setNote(event.target.value)}
        />
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.sample}
            onClick={() => {
              stopListening();
              setNote(SAMPLE_NOTE);
            }}
          >
            Use sample text
          </button>
          <button type="button" className={styles.openDraft} onClick={openDraft} disabled={!note.trim()}>
            See the draft
          </button>
        </div>
      </section>
    </main>
  );
}

type DueNotice = {
  id: string;
  text: string;
  when: string;
};

function readReminderNotice(body: unknown): { count: number; due: DueNotice[] } {
  if (!body || typeof body !== "object") {
    return { count: 0, due: [] };
  }
  const record = body as { count?: unknown; due?: unknown };
  const due = Array.isArray(record.due)
    ? record.due.filter((item): item is DueNotice => {
        if (!item || typeof item !== "object") {
          return false;
        }
        const row = item as DueNotice;
        return typeof row.id === "string" && typeof row.text === "string" && typeof row.when === "string";
      })
    : [];
  return { count: typeof record.count === "number" ? record.count : due.length, due };
}

function listenConstructor(): BrowserSpeechConstructor | null {
  if (typeof window === "undefined") {
    return null;
  }
  const host = window as Window & {
    SpeechRecognition?: BrowserSpeechConstructor;
    webkitSpeechRecognition?: BrowserSpeechConstructor;
  };
  if (typeof host.SpeechRecognition === "function") {
    return host.SpeechRecognition;
  }
  if (typeof host.webkitSpeechRecognition === "function") {
    return host.webkitSpeechRecognition;
  }
  return null;
}

function BellIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M6.2 16.2h11.6c-.7-1.1-.9-2.4-.9-3.8 0-3.2-1.6-5.2-4.1-5.8V6.1a.8.8 0 1 0-1.6 0v.5c-2.5.6-4.1 2.6-4.1 5.8 0 1.4-.2 2.7-.9 3.8Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M10 17.2a2 2 0 0 0 4 0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function BookIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M5 6.2c2-.9 3.8-.8 7 .4 3.2-1.2 5-1.3 7-.4v11.2c-2-.9-3.8-.8-7 .4-3.2-1.2-5-1.3-7-.4V6.2Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M12 6.6v11.2" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function MicIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
      <path
        d="M6.4 11.4a5.6 5.6 0 0 0 11.2 0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path
        d="M12 17v3.1M9 20.2h6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

function MiniWave() {
  return (
    <svg className={styles.miniWave} viewBox="0 0 28 16" aria-hidden="true">
      <rect x="1" y="6" width="2.4" height="4" rx="1.2" />
      <rect x="6.2" y="3.5" width="2.4" height="9" rx="1.2" />
      <rect x="11.4" y="1" width="2.4" height="14" rx="1.2" />
      <rect x="16.6" y="4" width="2.4" height="8" rx="1.2" />
      <rect x="21.8" y="6" width="2.4" height="4" rx="1.2" />
    </svg>
  );
}

function SideWave({
  className,
  primary,
  secondary,
}: {
  className: string;
  primary: string;
  secondary: string;
}) {
  return (
    <svg className={className} viewBox="0 0 260 120" aria-hidden="true">
      <path d={WAVE_A} fill="none" stroke={primary} strokeWidth="3.5" strokeLinecap="round" opacity="0.9" />
      <path d={WAVE_B} fill="none" stroke={secondary} strokeWidth="3" strokeLinecap="round" opacity="0.55" />
    </svg>
  );
}
