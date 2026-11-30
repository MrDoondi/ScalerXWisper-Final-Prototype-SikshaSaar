import type { Interaction } from "../notes/types";
import { entriesForStudent, type ReportEntry } from "./student-report";

export const SAMPLE_STUDENT_ID = "stu-meera-iyer";
export const SAMPLE_RECORD_ID = "week-2026-11-24";

export const ABILITIES = ["awareness", "sensitivity", "creativity"] as const;
export type Ability = (typeof ABILITIES)[number];

export const LEVELS = ["beginner", "proficient", "advanced"] as const;
export type Level = (typeof LEVELS)[number];

export const PARAMETERS: Record<Ability, readonly string[]> = {
  awareness: [
    "Produces valid positions, content, data, or findings relevant to the topic or problem.",
    "Demonstrates a clear understanding of key concepts relevant to the topic of the interaction.",
    "Acknowledges and addresses counterarguments effectively.",
    "Displays knowledge of interdisciplinary connections relevant to the topic of the interaction.",
    "Presents material relevant to the interaction in an organised and systematic manner.",
  ],
  sensitivity: [
    "Adopts communication strategies appropriate to the audience.",
    "Recognises the wider social implications of the subject, issue, or problem.",
    "Responds empathetically to the viewpoints of others.",
    "Handles disagreements or conflicts appropriately.",
    "Adopts a tone appropriate for the given format.",
  ],
  creativity: [
    "Utilises varied media resources to support key points as appropriate.",
    "Applies imaginative approaches to problem-solving.",
    "Inspires other group members to take novel approaches to the interaction.",
    "Relates issues to relevant personal experiences as appropriate.",
    "Adapts and modifies ideas in response to peer feedback.",
  ],
};

export const LEARNER_STATEMENTS: Record<Ability, readonly string[]> = {
  awareness: [
    "I was sufficiently prepared for the activity.",
    "I demonstrated a solid understanding of the key concepts covered.",
    "I changed my approach as per the changing dynamics of the activity.",
  ],
  sensitivity: [
    "I actively considered different perspectives during the activity.",
    "I acknowledged the feelings and opinions of my peers.",
    "I gave constructive feedback in a considerate manner.",
  ],
  creativity: [
    "I approached challenges with a willingness to explore unique solutions.",
    "I demonstrated flexibility in my thinking.",
    "I actively sought inspiration from different sources to improve my contribution.",
  ],
};

export const PEER_STATEMENTS: Record<Ability, readonly string[]> = {
  awareness: [
    "My peer was sufficiently prepared for the activity.",
    "My peer demonstrated a clear understanding of the key concepts covered.",
    "My peer changed her/his approach as per the changing dynamics of the activity.",
  ],
  sensitivity: [
    "My peer actively considered different perspectives during the activity.",
    "My peer acknowledged the feelings and opinions of her/his peers.",
    "My peer gave constructive feedback in a considerate manner.",
  ],
  creativity: [
    "My peer approached challenges with a willingness to explore unique solutions.",
    "My peer demonstrated flexibility in her/his thinking.",
    "My peer actively sought inspiration from different sources to improve her/his contribution.",
  ],
};

export const LEVEL_DETAILS: Record<Level, string> = {
  beginner: "Needs more support to show grade-level performance in this interaction.",
  proficient: "Shows progress, with some support still needed.",
  advanced: "Shows grade-level performance in this interaction.",
};

export const PEDAGOGIES: readonly { id: string; label: string }[] = [
  { id: "art_integrated", label: "Art-integrated" },
  { id: "sports_integrated", label: "Sports-integrated" },
  { id: "toy_based", label: "Toy-based" },
  { id: "technology_integrated", label: "Technology-integrated" },
  { id: "skill_based", label: "Skill-based learning" },
  { id: "drama", label: "Drama / theatre-integrated" },
  { id: "cross_cutting", label: "Cross-cutting theme" },
  { id: "experiential", label: "Experiential learning" },
  { id: "iks", label: "Indian Knowledge Systems" },
  { id: "other", label: "Any other" },
];

export const OFFICIAL_INTERACTIONS: readonly { id: string; label: string; from: Interaction | null }[] = [
  { id: "discussion", label: "Classroom discussion", from: "discussion" },
  { id: "debate", label: "Organised debate", from: "debate" },
  { id: "roleplay", label: "Simulation / role play", from: "roleplay" },
  { id: "lab", label: "Lab experiment", from: "lab" },
  { id: "digital", label: "Digital learning", from: null },
  { id: "dramatic_presentation", label: "Dramatic presentation", from: "dramatic_presentation" },
];

export const SAMPLE_LEARNER_NOTE =
  "I checked where the water came from before I said the filter was enough.";
export const SAMPLE_PEER_NOTE = "Meera asked the class to name the water source.";

const TEXT_LIMIT = 500;
const PEDAGOGY_IDS = new Set(PEDAGOGIES.map((item) => item.id));
const LEVEL_IDS: ReadonlySet<string> = new Set(LEVELS);

export type SheetMarks = {
  ticks: Record<Ability, boolean[]>;
  level: Record<Ability, Level | null>;
  pedagogies: string[];
  subject: string;
  curricularGoal: string;
  competency: string;
  duration: string;
  preparation: string;
  otherInteraction: string;
  learnerTicks: Record<Ability, boolean[]>;
  learnerNote: string;
  peerTicks: Record<Ability, boolean[]>;
  peerNote: string;
};

export type HpcSheet = ReportEntry & {
  marks: SheetMarks;
  sample: boolean;
  example: boolean;
};

export function parameterTotal(ticks: readonly boolean[]): number {
  return ticks.filter(Boolean).length;
}

export function emptyMarks(): SheetMarks {
  return {
    ticks: { awareness: blank(5), sensitivity: blank(5), creativity: blank(5) },
    level: { awareness: null, sensitivity: null, creativity: null },
    pedagogies: [],
    subject: "Science",
    curricularGoal: "",
    competency: "",
    duration: "",
    preparation: "",
    otherInteraction: "",
    learnerTicks: { awareness: blank(3), sensitivity: blank(3), creativity: blank(3) },
    learnerNote: "",
    peerTicks: { awareness: blank(3), sensitivity: blank(3), creativity: blank(3) },
    peerNote: "",
  };
}

export function sheetKey(studentId: string, recordId: string): string {
  return `${studentId}:${recordId}`;
}

export function buildHpcSheets(
  records: readonly unknown[],
  studentId: string,
  saved: Readonly<Record<string, unknown>>,
): HpcSheet[] {
  return entriesForStudent(records, studentId).map((entry) => {
    const stored = readMarks(saved[sheetKey(studentId, entry.id)]);
    const example = studentId === SAMPLE_STUDENT_ID && entry.id === SAMPLE_RECORD_ID;
    const sample = stored === null && example;
    return {
      ...entry,
      marks: stored ?? (sample ? sampleMarks() : emptyMarks()),
      sample,
      example,
    };
  });
}

export function checkHpcUpdate(
  input: unknown,
  records: readonly unknown[],
): { ok: true; studentId: string; recordId: string; marks: SheetMarks } | { ok: false; error: "not_ready" } {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "not_ready" };
  }
  const body = input as Record<string, unknown>;
  if (typeof body.studentId !== "string" || typeof body.recordId !== "string") {
    return { ok: false, error: "not_ready" };
  }
  const marks = readMarks(body.marks);
  if (!marks) {
    return { ok: false, error: "not_ready" };
  }
  const known = entriesForStudent(records, body.studentId).some((entry) => entry.id === body.recordId);
  if (!known) {
    return { ok: false, error: "not_ready" };
  }
  return { ok: true, studentId: body.studentId, recordId: body.recordId, marks };
}

export function abilityLabel(ability: Ability): string {
  switch (ability) {
    case "awareness":
      return "Awareness";
    case "sensitivity":
      return "Sensitivity";
    case "creativity":
      return "Creativity";
    default: {
      const neverAbility: never = ability;
      return neverAbility;
    }
  }
}

export function levelLabel(level: Level): string {
  switch (level) {
    case "beginner":
      return "Beginner";
    case "proficient":
      return "Proficient";
    case "advanced":
      return "Advanced";
    default: {
      const neverLevel: never = level;
      return neverLevel;
    }
  }
}

function sampleMarks(): SheetMarks {
  const marks = emptyMarks();
  marks.ticks.awareness = [true, true, false, false, true];
  marks.level.awareness = "proficient";
  marks.ticks.sensitivity = [true, false, true, false, false];
  marks.level.sensitivity = "beginner";
  return marks;
}

function blank(length: number): boolean[] {
  return Array.from({ length }, () => false);
}

function readMarks(value: unknown): SheetMarks | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const row = value as Record<string, unknown>;
  const ticks = readAbilityTicks(row.ticks, 5);
  const learnerTicks = readAbilityTicks(row.learnerTicks, 3);
  const peerTicks = readAbilityTicks(row.peerTicks, 3);
  const level = readLevels(row.level);
  const pedagogies = readPedagogies(row.pedagogies);
  const subject = readText(row.subject);
  const curricularGoal = readText(row.curricularGoal);
  const competency = readText(row.competency);
  const duration = readText(row.duration);
  const preparation = readText(row.preparation);
  const otherInteraction = readText(row.otherInteraction);
  const learnerNote = readText(row.learnerNote);
  const peerNote = readText(row.peerNote);
  if (
    !ticks ||
    !learnerTicks ||
    !peerTicks ||
    !level ||
    !pedagogies ||
    subject === null ||
    curricularGoal === null ||
    competency === null ||
    duration === null ||
    preparation === null ||
    otherInteraction === null ||
    learnerNote === null ||
    peerNote === null
  ) {
    return null;
  }
  return {
    ticks,
    level,
    pedagogies,
    subject,
    curricularGoal,
    competency,
    duration,
    preparation,
    otherInteraction,
    learnerTicks,
    learnerNote,
    peerTicks,
    peerNote,
  };
}

function readAbilityTicks(value: unknown, count: number): Record<Ability, boolean[]> | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const row = value as Record<string, unknown>;
  const ticks = {} as Record<Ability, boolean[]>;
  for (const ability of ABILITIES) {
    const flags = readFlags(row[ability], count);
    if (!flags) {
      return null;
    }
    ticks[ability] = flags;
  }
  return ticks;
}

function readFlags(value: unknown, count: number): boolean[] | null {
  if (!Array.isArray(value) || value.length !== count || value.some((item) => typeof item !== "boolean")) {
    return null;
  }
  return [...value];
}

function readLevels(value: unknown): Record<Ability, Level | null> | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const row = value as Record<string, unknown>;
  const level = {} as Record<Ability, Level | null>;
  for (const ability of ABILITIES) {
    const chosen = row[ability];
    if (chosen === null) {
      level[ability] = null;
      continue;
    }
    if (typeof chosen !== "string" || !LEVEL_IDS.has(chosen)) {
      return null;
    }
    level[ability] = chosen as Level;
  }
  return level;
}

function readPedagogies(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length > PEDAGOGIES.length) {
    return null;
  }
  const chosen: string[] = [];
  for (const item of value) {
    if (typeof item !== "string" || !PEDAGOGY_IDS.has(item) || chosen.includes(item)) {
      return null;
    }
    chosen.push(item);
  }
  return chosen;
}

function readText(value: unknown): string | null {
  if (typeof value !== "string" || value.length > TEXT_LIMIT) {
    return null;
  }
  return value.trim();
}
