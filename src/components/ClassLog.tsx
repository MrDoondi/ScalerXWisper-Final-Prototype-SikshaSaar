"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { buildClassLog, shiftSchoolDay, type ClassLogView } from "@/lib/notes/class-log";
import type { Interaction } from "@/lib/notes/types";
import { CLASS_STUDENTS } from "@/lib/register/class";
import { BrandLink } from "./BrandLink";
import styles from "./ClassLog.module.css";

type ScreenState = "loading" | "error" | "ready";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function ClassLog() {
  const [state, setState] = useState<ScreenState>("loading");
  const [log, setLog] = useState<ClassLogView | null>(null);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [visibleMonth, setVisibleMonth] = useState<string | null>(null);
  const [monthOpen, setMonthOpen] = useState(false);

  useEffect(() => {
    let gone = false;
    fetch("/api/records")
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("read_failed");
        }
        return (await response.json()) as { records?: unknown };
      })
      .then((body) => {
        if (gone) {
          return;
        }
        const records = Array.isArray(body.records) ? body.records : [];
        const next = buildClassLog(records, CLASS_STUDENTS);
        setLog(next);
        setSelectedDay(next.focusDay);
        setVisibleMonth(next.focusDay.slice(0, 7));
        setState("ready");
      })
      .catch(() => {
        if (!gone) {
          setState("error");
        }
      });
    return () => {
      gone = true;
    };
  }, []);

  const day = selectedDay ?? log?.focusDay ?? "";
  const month = visibleMonth ?? day.slice(0, 7);
  const weekOf = day ? weekStart(day) : "";
  const weekDays = weekOf ? Array.from({ length: 7 }, (_, index) => shiftSchoolDay(weekOf, index)) : [];
  const dayMoments = (log?.moments ?? []).filter((moment) => moment.day === day);
  const noted = new Set(log?.notedDays ?? []);

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <BrandLink />
        <span className={styles.nav}>
          <Link className={styles.back} href="/roster">
            Roster
          </Link>
          <Link className={styles.back} href="/">
            Back
          </Link>
        </span>
      </header>
      <h1 className={styles.title}>The class</h1>
      <p className={styles.lead}>
        Choose a day. Only that day’s class log is shown. Open the month for another week.
      </p>

      {state === "loading" ? <p className={styles.quiet}>Reading saved notes…</p> : null}
      {state === "error" ? (
        <p className={styles.hold} role="alert">
          The class log could not be read. Saved notes are still on this machine.
        </p>
      ) : null}

      {state === "ready" && log && month ? (
        <>
          <section className={styles.calendar} aria-label="Class calendar">
            <div className={styles.monthBar}>
              <button type="button" className={styles.monthStep} onClick={() => setSelectedDay(shiftSchoolDay(weekOf, -7))}>
                Previous week
              </button>
              <p className={styles.monthLabel}>{weekLabel(weekDays)}</p>
              <button type="button" className={styles.monthStep} onClick={() => setSelectedDay(shiftSchoolDay(weekOf, 7))}>
                Next week
              </button>
            </div>
            <button
              type="button"
              className={styles.monthToggle}
              aria-expanded={monthOpen}
              onClick={() => setMonthOpen((open) => !open)}
            >
              {monthOpen ? "Hide month" : "Month"}
            </button>
            <div className={styles.weekdays} aria-hidden="true">
              {WEEKDAYS.map((weekday) => (
                <span key={weekday}>{weekday}</span>
              ))}
            </div>
            <div className={styles.days}>
              {weekDays.map((date) => {
                const hasNote = noted.has(date);
                const className = [styles.day, date === day ? styles.dayOn : "", date === log.today ? styles.dayToday : ""]
                  .filter(Boolean)
                  .join(" ");
                return (
                  <button
                    key={date}
                    type="button"
                    className={className}
                    aria-pressed={date === day}
                    aria-label={`${dayLabel(date)}${hasNote ? ", has a class log" : ""}`}
                    onClick={() => setSelectedDay(date)}
                  >
                    {Number(date.slice(8))}
                    {hasNote ? <span className={styles.mark} /> : null}
                  </button>
                );
              })}
            </div>
            {monthOpen ? (
              <>
                <div className={styles.monthBar}>
                  <button type="button" className={styles.monthStep} onClick={() => setVisibleMonth(shiftMonth(month, -1))}>
                    Previous month
                  </button>
                  <p className={styles.monthLabel}>{monthLabel(month)}</p>
                  <button type="button" className={styles.monthStep} onClick={() => setVisibleMonth(shiftMonth(month, 1))}>
                    Next month
                  </button>
                </div>
                <div className={styles.weekdays} aria-hidden="true">
                  {WEEKDAYS.map((weekday) => (
                    <span key={`month-${weekday}`}>{weekday}</span>
                  ))}
                </div>
                <div className={styles.days}>
                  {monthCells(month).map((cell) => {
                    const hasNote = noted.has(cell.day);
                    const className = [
                      styles.day,
                      cell.inMonth ? "" : styles.dayOutside,
                      cell.day === day ? styles.dayOn : "",
                      cell.day === log.today ? styles.dayToday : "",
                    ]
                      .filter(Boolean)
                      .join(" ");
                    return (
                      <button
                        key={cell.day}
                        type="button"
                        className={className}
                        aria-pressed={cell.day === day}
                        aria-label={`${dayLabel(cell.day)}${hasNote ? ", has a class log" : ""}`}
                        onClick={() => {
                          setSelectedDay(cell.day);
                          setVisibleMonth(cell.day.slice(0, 7));
                          setMonthOpen(false);
                        }}
                      >
                        {Number(cell.day.slice(8))}
                        {hasNote ? <span className={styles.mark} /> : null}
                      </button>
                    );
                  })}
                </div>
              </>
            ) : null}
          </section>

          <section className={styles.moment} aria-label={`Class log for ${dayLabel(day)}`}>
            <p className={styles.kicker}>{day === log.today ? `Today · ${dayLabel(day)}` : dayLabel(day)}</p>
            {dayMoments.length === 0 ? (
              <p className={styles.quiet}>No class moment was saved on this day.</p>
            ) : (
              dayMoments.map((moment) => (
                <article key={moment.id} className={styles.entry}>
                  <p className={styles.entryKind}>
                    {dayLabel(moment.day)} · {interactionLabel(moment.interaction)}
                  </p>
                  <p className={styles.activity}>{moment.activity || "No class moment was written."}</p>
                  {moment.lines.length === 0 ? (
                    <p className={styles.quiet}>No child was named.</p>
                  ) : (
                    <ul className={styles.lines}>
                      {moment.lines.map((line, index) => (
                        <li key={`${moment.id}-${index}`}>
                          <h2>{line.names.join(" and ") || "Student"}</h2>
                          <p>{line.text}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              ))
            )}
          </section>

          <section className={styles.coverage} aria-label="Students without a note in the last 15 days">
            <h2>Not named in the last 15 days</h2>
            {log.unnamed.length === 0 ? (
              <p className={styles.quiet}>Every student has a note in the last 15 days.</p>
            ) : (
              <ul className={styles.names}>
                {log.unnamed.map((student) => (
                  <li key={student.id}>
                    <Link href={`/report/student/${student.id}`}>
                      {student.rollNumber} {student.displayName}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      ) : null}
    </main>
  );
}

function weekStart(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  if (!year || !month || !date) {
    return day;
  }
  const weekday = new Date(Date.UTC(year, month - 1, date)).getUTCDay();
  return shiftSchoolDay(day, -((weekday + 6) % 7));
}

function weekLabel(days: string[]): string {
  const first = days[0];
  const last = days[6];
  if (!first || !last) {
    return "";
  }
  return `${dayLabel(first)} – ${dayLabel(last)}`;
}

function monthCells(month: string): Array<{ day: string; inMonth: boolean }> {
  const [yearText, monthText] = month.split("-");
  const year = Number(yearText);
  const monthNumber = Number(monthText);
  if (!year || !monthNumber) {
    return [];
  }
  const first = `${yearText}-${monthText}-01`;
  const weekday = new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay();
  const leading = (weekday + 6) % 7;
  const cells: Array<{ day: string; inMonth: boolean }> = [];
  for (let index = leading; index > 0; index -= 1) {
    cells.push({ day: shiftSchoolDay(first, -index), inMonth: false });
  }
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  for (let date = 1; date <= daysInMonth; date += 1) {
    cells.push({
      day: `${yearText}-${monthText}-${String(date).padStart(2, "0")}`,
      inMonth: true,
    });
  }
  const cursor = cells[cells.length - 1]?.day ?? first;
  let extra = 1;
  while (cells.length % 7 !== 0) {
    cells.push({ day: shiftSchoolDay(cursor, extra), inMonth: false });
    extra += 1;
  }
  return cells;
}

function shiftMonth(month: string, delta: number): string {
  const [yearText, monthText] = month.split("-");
  const year = Number(yearText);
  const monthNumber = Number(monthText);
  if (!year || !monthNumber) {
    return month;
  }
  const shifted = new Date(Date.UTC(year, monthNumber - 1 + delta, 1));
  return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(month: string): string {
  const [year, monthText] = month.split("-");
  const name = MONTHS[Number(monthText) - 1];
  if (!year || !name) {
    return month;
  }
  return `${name} ${year}`;
}

function dayLabel(day: string): string {
  const [year, month, date] = day.split("-");
  const monthName = MONTHS[Number(month) - 1];
  if (!year || !monthName || !date) {
    return day;
  }
  return `${Number(date)} ${monthName} ${year}`;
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
