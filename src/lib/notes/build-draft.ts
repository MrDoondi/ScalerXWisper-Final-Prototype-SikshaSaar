import type { StudentRecord } from "../register/class";
import type { ClassDraft, DraftCard, Interaction, NoteFlag } from "./types";

const STOPWORDS = new Set(
  [
    "we", "the", "today", "this", "that", "then", "after", "before", "during",
    "while", "when", "our", "their", "his", "her", "they", "she", "he", "it",
    "i", "a", "an", "in", "on", "at", "lab", "group", "class", "science",
    "english", "hindi", "next", "finally", "first", "second", "last",
    "everyone", "someone", "students", "student", "also", "later", "aaj",
    "kal", "phir", "and", "was", "were",
  ].map((word) => word.toLocaleLowerCase("en-US")),
);

const VAGUE = new Set(["good", "nice", "fine", "ok", "okay", "average", "bad", "poor"]);
const HARSH = new Set([
  "stupid", "dumb", "useless", "lazy", "hopeless", "idiot", "bewakoof", "nalayak", "pagal",
]);
const LIGHT = new Set([
  "was", "is", "were", "are", "seems", "seemed", "looked", "looks", "very",
  "really", "quite", "a", "an", "the", "only", "in", "on", "at", "to", "of",
  "and", "or", "ne", "kiya", "tha", "thi",
]);

const PRONOUN = /\b(she|he|they|woh)\b/i;

function wordKey(word: string): string {
  return word.toLocaleLowerCase("en-US");
}

function tokens(text: string): string[] {
  return text.match(/[A-Za-z][A-Za-z'-]*/g) ?? [];
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function wordingFlags(remainder: string): Array<"vague" | "harsh"> {
  const kept = tokens(remainder)
    .map(wordKey)
    .filter((word) => word && !LIGHT.has(word));
  const flags: Array<"vague" | "harsh"> = [];
  if (kept.length > 0 && kept.every((word) => VAGUE.has(word))) {
    flags.push("vague");
  }
  if (tokens(remainder).some((word) => HARSH.has(wordKey(word)))) {
    flags.push("harsh");
  }
  return flags;
}

function editDistance(left: string, right: string): number {
  const grid: number[][] = Array.from({ length: left.length + 1 }, () =>
    Array<number>(right.length + 1).fill(0),
  );
  for (let row = 0; row <= left.length; row += 1) {
    grid[row]![0] = row;
  }
  for (let column = 0; column <= right.length; column += 1) {
    grid[0]![column] = column;
  }
  for (let row = 1; row <= left.length; row += 1) {
    for (let column = 1; column <= right.length; column += 1) {
      const cost = left[row - 1] === right[column - 1] ? 0 : 1;
      grid[row]![column] = Math.min(
        (grid[row - 1]![column] ?? 0) + 1,
        (grid[row]![column - 1] ?? 0) + 1,
        (grid[row - 1]![column - 1] ?? 0) + cost,
      );
    }
  }
  return grid[left.length]?.[right.length] ?? Math.max(left.length, right.length);
}

function closeName(heard: string, registered: string): boolean {
  const left = wordKey(heard);
  const right = wordKey(registered);
  if (left === right) {
    return true;
  }
  if (left.length < 4 || right.length < 4 || Math.abs(left.length - right.length) > 1) {
    return false;
  }
  return editDistance(left, right) <= 1;
}

function surnameOf(student: StudentRecord): string {
  const parts = student.displayName.split(" ");
  return parts[parts.length - 1] ?? student.displayName;
}

function startsWithName(text: string, name: string): boolean {
  const lower = text.toLocaleLowerCase("en-US");
  const needle = name.toLocaleLowerCase("en-US");
  if (!lower.startsWith(needle)) {
    return false;
  }
  const after = lower[needle.length] ?? " ";
  return !/[a-z0-9]/i.test(after);
}

function continuesWithPerson(text: string, roster: StudentRecord[]): boolean {
  if (/^(she|he|they|woh)\b/i.test(text)) {
    return true;
  }
  const names = [...roster].sort((a, b) => b.displayName.length - a.displayName.length);
  for (const student of names) {
    if (startsWithName(text, student.displayName) || startsWithName(text, student.firstName)) {
      return true;
    }
  }
  const first = text.match(/^[A-Z][A-Za-z'-]*/);
  if (!first?.[0]) {
    return false;
  }
  return !STOPWORDS.has(wordKey(first[0]));
}

function startsWithStudent(text: string, roster: StudentRecord[]): boolean {
  const ordered = [...roster].sort((a, b) => b.displayName.length - a.displayName.length);
  for (const student of ordered) {
    if (startsWithName(text, student.displayName) || startsWithName(text, student.firstName)) {
      return true;
    }
  }
  const pair = text.match(/^([A-Z][A-Za-z'-]*)\s+([A-Z][A-Za-z'-]*)/);
  if (pair?.[1] && pair[2]) {
    if (roster.some((student) => closeName(pair[1] ?? "", student.firstName) && closeName(pair[2] ?? "", surnameOf(student)))) {
      return true;
    }
  }
  const first = text.match(/^[A-Z][A-Za-z'-]*/);
  if (!first?.[0]) {
    return false;
  }
  return roster.some((student) => closeName(first[0], student.firstName));
}

function leftHasClause(left: string, roster: StudentRecord[]): boolean {
  let rest = left;
  for (const student of roster) {
    rest = rest.replace(new RegExp(escapeRegExp(student.displayName), "ig"), " ");
    rest = rest.replace(new RegExp(`\\b${escapeRegExp(student.firstName)}\\b`, "ig"), " ");
    rest = rest.replace(new RegExp(`\\b${escapeRegExp(surnameOf(student))}\\b`, "ig"), " ");
  }
  const words = tokens(rest)
    .map(wordKey)
    .filter((word) => word && !STOPWORDS.has(word) && !LIGHT.has(word));
  return words.length > 0;
}

function splitConnectors(piece: string, roster: StudentRecord[]): string[] {
  const cuts: Array<{ start: number; end: number }> = [];
  const connector = /\b(?:and then|uske baad|phir|and)\b/gi;
  let found: RegExpExecArray | null;
  while ((found = connector.exec(piece))) {
    const after = piece.slice(found.index + found[0].length).trim();
    const word = found[0].toLocaleLowerCase("en-US");
    if (word === "and") {
      const left = piece.slice(0, found.index);
      if (startsWithStudent(after, roster) && leftHasClause(left, roster)) {
        cuts.push({ start: found.index, end: found.index + found[0].length });
      }
      continue;
    }
    if (continuesWithPerson(after, roster)) {
      cuts.push({ start: found.index, end: found.index + found[0].length });
    }
  }
  if (cuts.length === 0) {
    return piece.trim() ? [piece.trim()] : [];
  }
  const parts: string[] = [];
  let cursor = 0;
  for (const cut of cuts) {
    const left = piece.slice(cursor, cut.start).trim();
    if (left) {
      parts.push(left);
    }
    cursor = cut.end;
  }
  const tail = piece.slice(cursor).trim();
  if (tail) {
    parts.push(tail);
  }
  return parts;
}

function peelSetting(sentence: string, roster: StudentRecord[]): string[] {
  const comma = sentence.indexOf(",");
  if (comma <= 0 || comma > 40) {
    return [sentence];
  }
  const left = sentence.slice(0, comma).trim();
  const right = sentence.slice(comma + 1).trim();
  if (!right || !/^[A-Z]/.test(right) || matchNames(left, roster).kind !== "none") {
    return [sentence];
  }
  return [left, right];
}

function splitNote(text: string, roster: StudentRecord[]): string[] {
  const normalized = text.replace(/\r\n/g, "\n").trim();
  if (!normalized) {
    return [];
  }
  const pieces: string[] = [];
  for (const line of normalized.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) {
      continue;
    }
    for (const sentence of trimmed.split(/(?<=[.?!।])\s+/u)) {
      for (const clause of peelSetting(sentence.trim(), roster)) {
        pieces.push(...splitConnectors(clause, roster));
      }
    }
  }
  return pieces;
}

type NameMatch =
  | { kind: "exact"; studentId: string; matchedText: string }
  | { kind: "close"; studentId: string; matchedText: string }
  | { kind: "ambiguous"; matchedText: string; candidateIds: string[] }
  | { kind: "multiple"; studentIds: string[]; matchedTexts: string[] }
  | { kind: "unknown"; token: string }
  | { kind: "none" };

function fullNameHits(piece: string, roster: StudentRecord[]) {
  const lower = piece.toLocaleLowerCase("en-US");
  const hits: Array<{ student: StudentRecord; matchedText: string; length: number }> = [];
  for (const student of roster) {
    const needle = student.displayName.toLocaleLowerCase("en-US");
    const index = lower.indexOf(needle);
    if (index === -1) {
      continue;
    }
    const before = index === 0 ? " " : lower[index - 1] ?? " ";
    const after = lower[index + needle.length] ?? " ";
    if (/[a-z0-9]/i.test(before) || /[a-z0-9]/i.test(after)) {
      continue;
    }
    hits.push({
      student,
      matchedText: piece.slice(index, index + student.displayName.length),
      length: student.displayName.length,
    });
  }
  hits.sort((a, b) => b.length - a.length);
  return hits;
}

function findRoll(piece: string, roster: StudentRecord[]) {
  const found = piece.match(/\broll(?:\s+number|\s+no\.?)?\s+(\d{1,2})\b/i);
  if (!found?.[1] || found.index === undefined) {
    return null;
  }
  const rollNumber = Number(found[1]);
  const student = roster.find((row) => row.rollNumber === rollNumber);
  if (!student) {
    return null;
  }
  return { student, matchedText: piece.slice(found.index, found.index + found[0].length) };
}

function closeNameHits(piece: string, roster: StudentRecord[]): NameMatch | null {
  const words: Array<{ word: string; index: number }> = [];
  const capitals = /\b[A-Z][A-Za-z'-]*/g;
  let capital: RegExpExecArray | null;
  while ((capital = capitals.exec(piece))) {
    words.push({ word: capital[0], index: capital.index });
  }
  const full: Array<{ student: StudentRecord; matchedText: string; index: number }> = [];
  const used = new Set<number>();
  for (let index = 0; index < words.length - 1; index += 1) {
    const first = words[index];
    const last = words[index + 1];
    if (!first || !last || last.index !== first.index + first.word.length + 1) {
      continue;
    }
    const students = roster.filter(
      (student) => closeName(first.word, student.firstName) && closeName(last.word, surnameOf(student)),
    );
    if (students.length === 0) {
      continue;
    }
    used.add(index);
    used.add(index + 1);
    for (const student of students) {
      full.push({
        student,
        matchedText: piece.slice(first.index, last.index + last.word.length),
        index: first.index,
      });
    }
  }
  if (full.length > 0) {
    const ids = [...new Set(full.map((hit) => hit.student.id))];
    const firstHit = full[0];
    if (ids.length === 1 && firstHit) {
      return { kind: "close", studentId: ids[0] ?? firstHit.student.id, matchedText: firstHit.matchedText };
    }
    if (ids.length >= 2 && firstHit) {
      return {
        kind: "ambiguous",
        matchedText: firstHit.matchedText,
        candidateIds: ids,
      };
    }
  }
  const firstHits: Array<{ students: StudentRecord[]; matchedText: string }> = [];
  for (const [index, word] of words.entries()) {
    if (used.has(index)) {
      continue;
    }
    const students = roster.filter((student) => closeName(word.word, student.firstName));
    if (students.length === 0) {
      continue;
    }
    firstHits.push({ students, matchedText: word.word });
  }
  const first = firstHits[0];
  if (!first) {
    return null;
  }
  if (first.students.length > 1) {
    return {
      kind: "ambiguous",
      matchedText: first.matchedText,
      candidateIds: first.students.map((student) => student.id),
    };
  }
  const only = first.students[0];
  if (!only) {
    return null;
  }
  return { kind: "close", studentId: only.id, matchedText: first.matchedText };
}

function matchNames(piece: string, roster: StudentRecord[]): NameMatch {
  const full = fullNameHits(piece, roster);
  const roll = findRoll(piece, roster);
  if (roll) {
    const others = full.filter((hit) => hit.student.id !== roll.student.id);
    if (others.length > 0) {
      const ids = [roll.student.id, ...others.map((hit) => hit.student.id)];
      const texts = [roll.matchedText, ...others.map((hit) => hit.matchedText)];
      return { kind: "multiple", studentIds: [...new Set(ids)], matchedTexts: texts };
    }
    return { kind: "exact", studentId: roll.student.id, matchedText: roll.matchedText };
  }
  const unique = new Map<string, string>();
  for (const hit of full) {
    unique.set(hit.student.id, hit.matchedText);
  }
  if (unique.size >= 2) {
    return {
      kind: "multiple",
      studentIds: [...unique.keys()],
      matchedTexts: [...unique.values()],
    };
  }
  if (unique.size === 1) {
    const [studentId, matchedText] = [...unique.entries()][0] ?? [];
    if (studentId && matchedText) {
      return { kind: "exact", studentId, matchedText };
    }
  }

  const byFirst = new Map<string, StudentRecord[]>();
  for (const student of roster) {
    const key = wordKey(student.firstName);
    byFirst.set(key, [...(byFirst.get(key) ?? []), student]);
  }
  const firstHits: Array<{ students: StudentRecord[]; matchedText: string; index: number }> = [];
  const lower = piece.toLocaleLowerCase("en-US");
  for (const [first, students] of byFirst) {
    const pattern = new RegExp(`\\b${escapeRegExp(first)}\\b`, "iu");
    const found = pattern.exec(lower);
    if (!found || found.index === undefined) {
      continue;
    }
    firstHits.push({
      students,
      matchedText: piece.slice(found.index, found.index + found[0].length),
      index: found.index,
    });
  }
  firstHits.sort((a, b) => a.index - b.index);
  if (firstHits.length >= 2) {
    const ids: string[] = [];
    const texts: string[] = [];
    for (const hit of firstHits) {
      if (hit.students.length > 1) {
        return {
          kind: "ambiguous",
          matchedText: hit.matchedText,
          candidateIds: hit.students.map((student) => student.id),
        };
      }
      const only = hit.students[0];
      if (only) {
        ids.push(only.id);
        texts.push(hit.matchedText);
      }
    }
    if (new Set(ids).size >= 2) {
      return { kind: "multiple", studentIds: ids, matchedTexts: texts };
    }
  }
  const single = firstHits[0];
  if (single && single.students.length > 1) {
    return {
      kind: "ambiguous",
      matchedText: single.matchedText,
      candidateIds: single.students.map((student) => student.id),
    };
  }
  if (single?.students.length === 1 && single.students[0]) {
    return {
      kind: "exact",
      studentId: single.students[0].id,
      matchedText: single.matchedText,
    };
  }

  const spokenHits: Array<{ student: StudentRecord; matchedText: string }> = [];
  for (const student of roster) {
    for (const alias of student.spokenAs ?? []) {
      const pattern = new RegExp(`\\b${escapeRegExp(alias)}\\b`, "iu");
      const found = pattern.exec(piece);
      if (!found || found.index === undefined) {
        continue;
      }
      spokenHits.push({
        student,
        matchedText: piece.slice(found.index, found.index + found[0].length),
      });
    }
  }
  const spokenIds = new Set(spokenHits.map((hit) => hit.student.id));
  if (spokenIds.size === 1 && spokenHits[0]) {
    return {
      kind: "exact",
      studentId: spokenHits[0].student.id,
      matchedText: spokenHits[0].matchedText,
    };
  }

  const close = closeNameHits(piece, roster);
  if (close) {
    return close;
  }

  const names = /[A-Za-z][A-Za-z'-]*/g;
  let foundName: RegExpExecArray | null;
  while ((foundName = names.exec(piece))) {
    const word = foundName[0];
    const before = piece[foundName.index - 1] ?? "";
    if (/\d/.test(before) || word.length < 3) {
      continue;
    }
    if (!/^[A-Z][A-Za-z'-]*$/.test(word) || STOPWORDS.has(wordKey(word))) {
      continue;
    }
    return { kind: "unknown", token: word };
  }
  return { kind: "none" };
}

function correctionTarget(piece: string, roster: StudentRecord[]): StudentRecord | null {
  const named = piece.match(/(?:matlab|i mean)\s+([A-Z][A-Za-z'-]*(?:\s+[A-Z][A-Za-z'-]*)*)/);
  const phrase = named?.[1]?.trim();
  if (!phrase) {
    return null;
  }
  const full = roster.find(
    (student) => student.displayName.toLocaleLowerCase("en-US") === phrase.toLocaleLowerCase("en-US"),
  );
  if (full) {
    return full;
  }
  const lastName = roster.filter((student) => {
    const parts = student.displayName.split(" ");
    return (parts[parts.length - 1] ?? "").toLocaleLowerCase("en-US") === phrase.toLocaleLowerCase("en-US");
  });
  if (lastName.length === 1) {
    return lastName[0] ?? null;
  }
  const firstName = roster.filter(
    (student) => student.firstName.toLocaleLowerCase("en-US") === phrase.toLocaleLowerCase("en-US"),
  );
  if (firstName.length === 1) {
    return firstName[0] ?? null;
  }
  return null;
}

function stripName(piece: string, name: string): string {
  return piece.replace(new RegExp(escapeRegExp(name), "i"), " ").replace(/\s+/g, " ").trim();
}

function detectInteraction(text: string): Interaction {
  const lower = text.toLocaleLowerCase("en-US");
  const table: Array<{ type: Interaction; words: string[] }> = [
    { type: "lab", words: ["lab", "experiment"] },
    { type: "debate", words: ["debate", "debated"] },
    { type: "discussion", words: ["discussion", "discuss"] },
    { type: "roleplay", words: ["roleplay", "role play", "role-play"] },
    { type: "dramatic_presentation", words: ["drama", "skit", "dramatic"] },
  ];
  for (const entry of table) {
    for (const word of entry.words) {
      if (word.includes(" ")) {
        if (lower.includes(word)) {
          return entry.type;
        }
        continue;
      }
      if (new RegExp(`\\b${escapeRegExp(word)}\\b`, "i").test(lower)) {
        return entry.type;
      }
    }
  }
  return "unspecified";
}

function replacePronoun(piece: string, name: string): string {
  return piece.replace(/\b(she|he|they|woh)\b/gi, name).replace(/\s+/g, " ").trim();
}

function addFlags(card: DraftCard, flags: NoteFlag[]) {
  for (const flag of flags) {
    if (!card.flags.includes(flag)) {
      card.flags.push(flag);
    }
  }
}

export function buildDraft(text: string, roster: StudentRecord[]): ClassDraft {
  const pieces = splitNote(text, roster);
  const activity: string[] = [];
  const cards: DraftCard[] = [];
  let lastSingle: { id: string; index: number } | null = null;

  const openCard = (card: DraftCard, singleId: string | null) => {
    cards.push(card);
    if (!singleId) {
      return null;
    }
    return { id: singleId, index: cards.length - 1 };
  };

  for (const piece of pieces) {
    const corrected = correctionTarget(piece, roster);
    if (corrected) {
      const flags = wordingFlags(stripName(stripName(piece, corrected.displayName), corrected.firstName));
      if (lastSingle && lastSingle.id === corrected.id) {
        const card = cards[lastSingle.index];
        if (card) {
          card.text = `${card.text} ${piece}`.replace(/\s+/g, " ").trim();
          addFlags(card, flags);
        }
      } else {
        lastSingle = openCard(
          {
            text: piece,
            studentIds: [corrected.id],
            candidateIds: [],
            mention: null,
            flags,
          },
          corrected.id,
        );
      }
      continue;
    }

    const match = matchNames(piece, roster);
    switch (match.kind) {
      case "none": {
        if (PRONOUN.test(piece)) {
          if (lastSingle) {
            const student = roster.find((row) => row.id === lastSingle?.id);
            const card = cards[lastSingle.index];
            if (card && student) {
              card.text = `${card.text} ${replacePronoun(piece, student.displayName)}`
                .replace(/\s+/g, " ")
                .trim();
            }
          } else {
            lastSingle = openCard(
              {
                text: piece,
                studentIds: [],
                candidateIds: [],
                mention: null,
                flags: ["unclear_who", ...wordingFlags(piece)],
              },
              null,
            );
          }
        } else {
          activity.push(piece);
        }
        break;
      }
      case "close": {
        lastSingle = openCard(
          {
            text: piece,
            studentIds: [],
            candidateIds: [match.studentId],
            mention: match.matchedText,
            flags: ["close_name", ...wordingFlags(stripName(piece, match.matchedText))],
          },
          null,
        );
        break;
      }
      case "exact": {
        const flags = wordingFlags(stripName(piece, match.matchedText));
        if (lastSingle && lastSingle.id === match.studentId) {
          const card = cards[lastSingle.index];
          if (card) {
            card.text = `${card.text} ${piece}`.replace(/\s+/g, " ").trim();
            addFlags(card, flags);
          }
        } else {
          lastSingle = openCard(
            {
              text: piece,
              studentIds: [match.studentId],
              candidateIds: [],
              mention: null,
              flags,
            },
            match.studentId,
          );
        }
        break;
      }
      case "ambiguous": {
        lastSingle = openCard(
          {
            text: piece,
            studentIds: [],
            candidateIds: match.candidateIds,
            mention: match.matchedText,
            flags: ["ambiguous_name", ...wordingFlags(stripName(piece, match.matchedText))],
          },
          null,
        );
        break;
      }
      case "multiple": {
        let remainder = piece;
        for (const name of match.matchedTexts) {
          remainder = stripName(remainder, name);
        }
        lastSingle = openCard(
          {
            text: piece,
            studentIds: match.studentIds,
            candidateIds: [],
            mention: null,
            flags: wordingFlags(remainder),
          },
          null,
        );
        break;
      }
      case "unknown": {
        lastSingle = openCard(
          {
            text: piece,
            studentIds: [],
            candidateIds: [],
            mention: match.token,
            flags: ["unknown_name", ...wordingFlags(stripName(piece, match.token))],
          },
          null,
        );
        break;
      }
      default: {
        const neverMatch: never = match;
        return neverMatch;
      }
    }
  }

  return {
    activity: activity.join(" ").replace(/\s+/g, " ").trim(),
    interaction: detectInteraction(text),
    cards,
  };
}
