import assert from "node:assert/strict";
import { buildDraft } from "../src/lib/notes/build-draft";
import { buildClassLog, schoolDay } from "../src/lib/notes/class-log";
import { composeHeard, noteBaseForSpeech } from "../src/lib/notes/speech";
import { checkSave, chooseStudent, editCardText, type EditableCard } from "../src/lib/notes/edit-draft";
import { findHpcCues } from "../src/lib/reports/hpc-cues";
import { acceptModelCues } from "../src/lib/reports/hpc-model";
import { buildHpcSheets, checkHpcUpdate, emptyMarks, parameterTotal } from "../src/lib/reports/hpc";
import { entriesForStudent } from "../src/lib/reports/student-report";
import { getModelApiKey, getWisprApiKey, isModelKeySet, isWisprKeySet } from "../src/lib/env";
import { noteFromBody } from "../src/lib/notes/draft-response";
import { isUnnamedClass } from "../src/lib/notes/unnamed-class";
import { replaceOneCard } from "../src/lib/notes/replace-card";
import { buildReminderRows } from "../src/lib/notes/reminders";
import { readDuePlans } from "../src/lib/notes/due";
import { resolveDraft } from "../src/lib/notes/resolve-draft";
import { extractDuePlans } from "../src/lib/model/due";
import { nextClassQuestions } from "../src/lib/model/questions";
import { readRewriteCandidate, rewriteFromBody } from "../src/lib/notes/rewrite";
import { rewriteSentence } from "../src/lib/model/rewrite";
import { CLASS_STUDENTS } from "../src/lib/register/class";

const roster = CLASS_STUDENTS;

function cardFor(text: string, includes: string) {
  const draft = buildDraft(text, roster);
  const card = draft.cards.find((item) => item.text.includes(includes));
  assert.ok(card, `missing card containing ${includes}`);
  return { draft, card };
}

const diyaTwice = buildDraft(
  "Diya Nair explained the series connection. Diya Nair drew it on the board.",
  roster,
);
assert.equal(diyaTwice.cards.length, 1);
assert.deepEqual(diyaTwice.cards[0]?.studentIds, ["stu-diya-nair"]);
assert.match(diyaTwice.cards[0]?.text ?? "", /explained the series connection/);
assert.match(diyaTwice.cards[0]?.text ?? "", /drew it on the board/);

const pronoun = cardFor(
  "Diya Nair explained the series connection. She then drew it on the board.",
  "Diya Nair then drew",
);
assert.equal(pronoun.draft.cards.length, 1);
assert.equal(pronoun.card.studentIds[0], "stu-diya-nair");
assert.equal(pronoun.card.text.includes(" She "), false);

const pair = buildDraft("Rohan Das and Sara Khan debated the safety rules.", roster);
assert.equal(pair.cards.length, 1);
assert.deepEqual(pair.cards[0]?.studentIds, ["stu-rohan-das", "stu-sara-khan"]);
assert.match(pair.cards[0]?.text ?? "", /debated the safety rules/);

const phir = buildDraft(
  "Diya Nair explained the series connection phir Rohan Das asked a question.",
  roster,
);
assert.equal(phir.cards.length, 2);
assert.deepEqual(phir.cards[0]?.studentIds, ["stu-diya-nair"]);
assert.deepEqual(phir.cards[1]?.studentIds, ["stu-rohan-das"]);

const aarav = cardFor("Aarav was good.", "Aarav was good");
assert.equal(aarav.draft.cards.length, 1);
assert.deepEqual(aarav.card.studentIds, []);
assert.ok(aarav.card.flags.includes("ambiguous_name"));
assert.ok(aarav.card.flags.includes("vague"));

const hinglish = buildDraft(
  "Aaj lab kiya circuits pe. Meera Iyer ne clearly explain kiya matlab bahut accha. Aarav was nice only.",
  roster,
);
assert.equal(hinglish.interaction, "lab");
assert.equal(hinglish.cards.length, 2);
assert.match(hinglish.cards[0]?.text ?? "", /matlab bahut accha/);
assert.equal(hinglish.cards[0]?.studentIds[0], "stu-meera-iyer");
assert.ok(hinglish.cards[1]?.flags.includes("ambiguous_name"));
assert.ok(hinglish.cards[1]?.flags.includes("vague"));

const corrected = buildDraft("Aarav, I mean Aarav Sharma explained the diagram.", roster);
assert.deepEqual(corrected.cards[0]?.studentIds, ["stu-aarav-sharma"]);
assert.match(corrected.cards[0]?.text ?? "", /I mean Aarav Sharma/);

const unclear = buildDraft(
  "Rohan Das and Sara Khan finished the task. She left the bench.",
  roster,
);
assert.equal(unclear.cards.length, 2);
assert.ok(unclear.cards[1]?.flags.includes("unclear_who"));
assert.deepEqual(unclear.cards[1]?.studentIds, []);

assert.equal(roster.length, 30);
assert.deepEqual(
  roster.map((student) => student.rollNumber),
  Array.from({ length: 30 }, (_, index) => index + 1),
);
assert.equal(roster.find((student) => student.rollNumber === 12)?.id, "stu-diya-nair");
assert.equal(roster.find((student) => student.rollNumber === 4)?.id, "stu-aarav-sharma");
const firstNames = roster.map((student) => student.firstName);
assert.deepEqual(
  firstNames.filter((name, index) => firstNames.indexOf(name) !== index),
  ["Aarav"],
);

const byRoll = buildDraft("Roll number 12 explained the filter.", roster);
assert.deepEqual(byRoll.cards[0]?.studentIds, ["stu-diya-nair"]);
const bareNumber = buildDraft("The reading was 12.", roster);
assert.equal(bareNumber.cards.length, 0);
const nickname = buildDraft("Vihan drew the filter.", roster);
assert.deepEqual(nickname.cards[0]?.studentIds, ["stu-vihaan-reddy"]);

const classCode = buildDraft("Today in 9B science we did water filtration.", roster);
assert.equal(classCode.cards.length, 0);
assert.match(classCode.activity, /water filtration/);

const blocked: EditableCard = {
  id: "card-1",
  text: "Aarav was good.",
  studentIds: [],
  candidateIds: ["stu-aarav-sharma", "stu-aarav-patel"],
  mention: "Aarav",
  flags: ["ambiguous_name", "vague"],
};
const chosen = chooseStudent(blocked, "stu-aarav-sharma", roster);
assert.deepEqual(chosen.studentIds, ["stu-aarav-sharma"]);
assert.deepEqual(chosen.flags, ["vague"]);
const cleared = editCardText(chosen, "Aarav Sharma explained the series connection.", roster);
assert.deepEqual(cleared.flags, []);

const saved = checkSave(
  {
    note: "We ran a lab.",
    activity: "We ran a lab.",
    interaction: "lab",
    cards: [{ text: "Diya Nair explained the series connection.", studentIds: ["stu-diya-nair"] }],
  },
  roster,
);
assert.equal(saved.ok, true);

const refused = checkSave(
  {
    note: "Aarav was good.",
    activity: "",
    interaction: "unspecified",
    cards: [{ text: "Aarav was good.", studentIds: ["stu-aarav-sharma"] }],
  },
  roster,
);
assert.equal(refused.ok, false);

const heard = buildDraft(
  "Today in 12th A, Divya Nair explained the concept in the mathematics subject clearly and Arav Sharma is well disciplined and he answered all the questions in mathematics.",
  roster,
);
assert.match(heard.activity, /12th A/);
assert.equal(heard.cards.length, 2);
const divya = heard.cards.find((card) => card.mention === "Divya Nair");
const arav = heard.cards.find((card) => card.mention === "Arav Sharma");
assert.deepEqual(divya?.studentIds, []);
assert.deepEqual(divya?.candidateIds, ["stu-diya-nair"]);
assert.equal(divya?.flags.includes("close_name"), true);
assert.deepEqual(arav?.studentIds, []);
assert.deepEqual(arav?.candidateIds, ["stu-aarav-sharma"]);
assert.equal(arav?.flags.includes("close_name"), true);
assert.match(arav?.text ?? "", /well disciplined/);
assert.match(arav?.text ?? "", /he answered/);
const confirmed = chooseStudent(
  { id: "card-close", ...arav! },
  "stu-aarav-sharma",
  roster,
);
assert.deepEqual(confirmed.studentIds, ["stu-aarav-sharma"]);
assert.deepEqual(confirmed.flags, []);

const stray = buildDraft("Ananya asked a question.", roster);
assert.deepEqual(stray.cards[0]?.candidateIds, []);
assert.equal(stray.cards[0]?.flags.includes("unknown_name"), true);

const bothAaravs = buildDraft("Arav was quiet today.", roster);
assert.deepEqual(bothAaravs.cards[0]?.studentIds, []);
assert.deepEqual(
  [...(bothAaravs.cards[0]?.candidateIds ?? [])].sort(),
  ["stu-aarav-patel", "stu-aarav-sharma"],
);

const samples = [
  "Today in 9B science we did water filtration. Diya Nair explained how the filter worked. Aarav was good.",
];
assert.equal(noteBaseForSpeech(samples[0] ?? "", samples), "");
assert.equal(noteBaseForSpeech("Rohan asked a question.", samples), "Rohan asked a question.");
assert.equal(composeHeard("", "Diya Nair explained the filter."), "Diya Nair explained the filter.");
assert.equal(
  composeHeard("We did a lab.", "Diya Nair explained the filter."),
  "We did a lab. Diya Nair explained the filter.",
);
assert.equal(composeHeard("We did a lab.", "   "), "We did a lab.");

const now = new Date("2026-11-28T12:00:00.000Z");
assert.equal(schoolDay(now.toISOString()), "2026-11-28");
const classLog = buildClassLog(
  [
    { junk: true },
    {
      id: "older",
      savedAt: "2026-11-27T12:00:00.000Z",
      activity: "Yesterday's filter.",
      interaction: "lab",
      cards: [{ text: "Meera Iyer explained the filter.", studentIds: ["stu-meera-iyer"] }],
    },
    {
      id: "newer",
      savedAt: "2026-11-28T10:00:00.000Z",
      activity: "Water filtration.",
      interaction: "lab",
      cards: [
        { text: "Diya Nair explained the filter.", studentIds: ["stu-diya-nair"] },
        { text: "Rohan Das and Sara Khan debated the safety rules.", studentIds: ["stu-rohan-das", "stu-sara-khan"] },
      ],
    },
    {
      id: "latest",
      savedAt: "2026-11-28T11:00:00.000Z",
      activity: "Questions after the lab.",
      interaction: "unspecified",
      cards: [{ text: "A visitor asked a question.", studentIds: ["missing-student"] }],
    },
  ],
  roster,
  now,
);
assert.deepEqual(
  classLog.moments.map((moment) => moment.id),
  ["latest", "newer", "older"],
);
assert.equal(classLog.moments[0]?.lines[0]?.names[0], "Student");
assert.deepEqual(classLog.moments[1]?.lines[1]?.names, ["Rohan Das", "Sara Khan"]);
assert.equal(classLog.focusDay, "2026-11-28");
const unnamedIds = classLog.unnamed.map((student) => student.id);
assert.equal(unnamedIds.includes("stu-diya-nair"), false);
assert.equal(unnamedIds.includes("stu-rohan-das"), false);
assert.equal(unnamedIds.includes("stu-sara-khan"), false);
assert.equal(unnamedIds.includes("stu-meera-iyer"), false);
assert.equal(unnamedIds.includes("stu-aisha-qureshi"), true);
assert.equal(classLog.moments.length, 3);

const grace = buildClassLog(
  [
    {
      id: "stale",
      savedAt: "2026-11-12T04:00:00.000Z",
      activity: "An old revision.",
      interaction: "unspecified",
      cards: [{ text: "Kabir Mehta revised the diagram.", studentIds: ["stu-kabir-mehta"] }],
    },
    {
      id: "recent",
      savedAt: "2026-11-27T04:00:00.000Z",
      activity: "Revision before the practical.",
      interaction: "unspecified",
      cards: [{ text: "Meera Iyer listed the filter layers.", studentIds: ["stu-meera-iyer"] }],
    },
  ],
  roster,
  now,
);
assert.equal(grace.focusDay, "2026-11-27");
assert.equal(grace.unnamed.some((student) => student.id === "stu-kabir-mehta"), true);
assert.equal(grace.unnamed.some((student) => student.id === "stu-meera-iyer"), false);

const meeraNotes = [
  {
    id: "week-2026-11-24",
    savedAt: "2026-11-24T04:30:00.000Z",
    activity: "In 9B we debated filtered water and bottled water.",
    interaction: "debate",
    cards: [
      {
        text: "Meera Iyer argued that the class still has to check where the water came from.",
        studentIds: ["stu-meera-iyer"],
      },
    ],
  },
  {
    id: "week-2026-11-20",
    savedAt: "2026-11-20T04:30:00.000Z",
    activity: "In 9B we built a filter with cloth, sand, and gravel.",
    interaction: "lab",
    cards: [
      {
        text: "Meera Iyer placed the cloth at the top and named each layer from the top down.",
        studentIds: ["stu-meera-iyer"],
      },
    ],
  },
  {
    id: "other",
    savedAt: "2026-11-28T10:00:00.000Z",
    activity: "Water filtration.",
    interaction: "lab",
    cards: [{ text: "Diya Nair explained the filter.", studentIds: ["stu-diya-nair"] }],
  },
];
assert.deepEqual(
  entriesForStudent(meeraNotes, "stu-meera-iyer").map((entry) => entry.id),
  ["week-2026-11-24", "week-2026-11-20"],
);
assert.equal(entriesForStudent(meeraNotes, "stu-aisha-qureshi").length, 0);
assert.equal(entriesForStudent(meeraNotes, "stu-diya-nair")[0]?.text.includes("Meera"), false);

const sameDay = entriesForStudent(
  [
    {
      id: "later",
      savedAt: "2026-11-28T12:00:00.000Z",
      activity: "Second period.",
      interaction: "discussion",
      cards: [{ text: "Tanvi Bhatt answered.", studentIds: ["stu-tanvi-bhatt"] }],
    },
    {
      id: "earlier",
      savedAt: "2026-11-28T04:00:00.000Z",
      activity: "First period.",
      interaction: "lab",
      cards: [{ text: "Tanvi Bhatt set up the filter.", studentIds: ["stu-tanvi-bhatt"] }],
    },
  ],
  "stu-tanvi-bhatt",
);
assert.deepEqual(
  sameDay.map((entry) => entry.id),
  ["later", "earlier"],
);
assert.equal(sameDay[0]?.day, sameDay[1]?.day);

const shared = [
  {
    id: "pair",
    savedAt: "2026-11-28T10:00:00.000Z",
    activity: "Debate.",
    interaction: "debate",
    cards: [
      {
        text: "Rohan Das and Sara Khan debated the safety rules.",
        studentIds: ["stu-rohan-das", "stu-sara-khan"],
      },
    ],
  },
];
assert.equal(entriesForStudent(shared, "stu-sara-khan").length, 1);
assert.equal(entriesForStudent(shared, "stu-rohan-das").length, 1);

const sheets = buildHpcSheets(meeraNotes, "stu-meera-iyer", {});
assert.equal(sheets[0]?.sample, true);
assert.equal(parameterTotal(sheets[0]?.marks.ticks.awareness ?? []), 3);
assert.equal(sheets[0]?.marks.level.awareness, "proficient");
assert.equal(sheets[0]?.marks.level.sensitivity, "beginner");
assert.equal(sheets[0]?.marks.level.creativity, null);
assert.equal(parameterTotal(sheets[0]?.marks.ticks.creativity ?? []), 0);
assert.equal(sheets[0]?.marks.pedagogies.length, 0);
assert.equal(sheets[1]?.sample, false);
assert.equal(parameterTotal(sheets[1]?.marks.ticks.awareness ?? []), 0);
assert.equal(sheets[1]?.marks.level.awareness, null);

const counted = emptyMarks();
counted.ticks.awareness = [true, true, true, true, true];
counted.level.awareness = null;
const overridden = buildHpcSheets(meeraNotes, "stu-meera-iyer", {
  "stu-meera-iyer:week-2026-11-24": counted,
});
assert.equal(overridden[0]?.sample, false);
assert.equal(parameterTotal(overridden[0]?.marks.ticks.awareness ?? []), 5);
assert.equal(overridden[0]?.marks.level.awareness, null);
assert.equal(buildHpcSheets(meeraNotes, "stu-diya-nair", {})[0]?.sample, false);

assert.equal(
  checkHpcUpdate({ studentId: "stu-diya-nair", recordId: "week-2026-11-24", marks: emptyMarks() }, meeraNotes).ok,
  false,
);
assert.equal(
  checkHpcUpdate(
    {
      studentId: "stu-meera-iyer",
      recordId: "week-2026-11-24",
      marks: { ...emptyMarks(), level: { awareness: "expert", sensitivity: null, creativity: null } },
    },
    meeraNotes,
  ).ok,
  false,
);
const accepted = checkHpcUpdate(
  { studentId: "stu-meera-iyer", recordId: "week-2026-11-20", marks: counted },
  meeraNotes,
);
assert.equal(accepted.ok, true);
if (accepted.ok) {
  assert.equal(accepted.marks.level.awareness, null);
  assert.equal(parameterTotal(accepted.marks.ticks.awareness), 5);
}

const cues = findHpcCues([
  { id: "note-1", text: "Meera was knowledgeable and spoke confidently about the filter." },
]);
assert.deepEqual(
  cues.map((cue) => cue.label),
  ["knowledgeable", "confident"],
);
assert.equal(cues[0]?.band, "good");
assert.equal(cues[0]?.noteId, "note-1");
assert.equal(findHpcCues([{ id: "note-2", text: "Meera placed the cloth at the top." }]).length, 0);
const kept = findHpcCues([
  { id: "recent", text: "Aisha poured the water." },
  { id: "months-old", text: "Aisha was unsure and needed help to name the top layer." },
]);
assert.deepEqual(
  kept.map((cue) => cue.noteId),
  ["months-old", "months-old"],
);
assert.equal(kept[0]?.band, "support");

const previousModelKey = process.env.MODEL_API_KEY;
const previousWisprKey = process.env.WISPR_API_KEY;
delete process.env.MODEL_API_KEY;
delete process.env.WISPR_API_KEY;
assert.equal(isModelKeySet(), false);
assert.equal(isWisprKeySet(), false);
assert.equal(getModelApiKey(), null);
assert.equal(getWisprApiKey(), null);
process.env.MODEL_API_KEY = " ";
process.env.WISPR_API_KEY = " ";
assert.equal(isModelKeySet(), false);
assert.equal(isWisprKeySet(), false);
process.env.MODEL_API_KEY = "present";
process.env.WISPR_API_KEY = "present";
assert.equal(isModelKeySet(), true);
assert.equal(isWisprKeySet(), true);
assert.equal(getModelApiKey() === "present", true);
assert.equal(getWisprApiKey() === "present", true);
if (previousModelKey === undefined) {
  delete process.env.MODEL_API_KEY;
} else {
  process.env.MODEL_API_KEY = previousModelKey;
}
if (previousWisprKey === undefined) {
  delete process.env.WISPR_API_KEY;
} else {
  process.env.WISPR_API_KEY = previousWisprKey;
}

const slipNote = "I want to conduct a slip test on Friday.";
assert.deepEqual(readDuePlans({ due: [{ text: "slip test", when: "Friday" }] }, slipNote), [
  { text: "Slip test", when: "Friday" },
]);
assert.deepEqual(readDuePlans({ due: [{ text: "sleep study", when: "Monday" }] }, slipNote), []);
assert.deepEqual(readDuePlans({ due: [] }, slipNote), []);

const reminderNow = new Date("2026-11-29T04:30:00.000Z");
const reminderRecords = [
  {
    id: "note-aisha",
    savedAt: "2026-11-20T04:30:00.000Z",
    activity: "Built a filter with cloth, sand, and gravel.",
    interaction: "lab",
    cards: [{ text: "Aisha was knowledgeable about the filter.", studentIds: ["stu-aisha-qureshi"] }],
  },
];
const reminderRows = buildReminderRows(reminderRecords, roster, reminderNow);
const aishaRows = reminderRows.filter((row) => row.studentId === "stu-aisha-qureshi");
assert.equal(aishaRows.some((row) => row.kind === "missing"), false);
assert.equal(aishaRows.some((row) => row.kind === "hpc"), true);
const thin = aishaRows.find((row) => row.kind === "thin");
assert.match(thin?.detail ?? "", /20 Nov 2026/);
assert.equal(thin?.detail.toLowerCase().includes("weak"), false);
const diyaMissing = reminderRows.find((row) => row.studentId === "stu-diya-nair" && row.kind === "missing");
assert.equal(diyaMissing?.question, null);
assert.equal(diyaMissing?.href, "/report/student/stu-diya-nair");
const withQuestion = buildReminderRows(reminderRecords, roster, reminderNow, {
  "stu-diya-nair": "Can she set the filter up again?",
  "stu-aisha-qureshi": "Skip this.",
});
assert.equal(
  withQuestion.find((row) => row.studentId === "stu-diya-nair" && row.kind === "missing")?.question,
  "Can she set the filter up again?",
);
assert.equal(withQuestion.some((row) => row.question === "Skip this."), false);
assert.equal(JSON.stringify(reminderRows).toLowerCase().includes("weak"), false);

async function checkDraftUnderstanding(): Promise<void> {
assert.equal(isUnnamedClass("Everyone finished the filtration.", roster), true);
assert.equal(isUnnamedClass("The class set up the gravel, sand, and cloth.", roster), true);
assert.equal(isUnnamedClass("Everyone listened while Diya Nair explained filtration.", roster), false);
assert.equal(noteFromBody({ note: "Diya Nair explained filtration." }), "Diya Nair explained filtration.");
assert.equal(noteFromBody({ note: "  " }), null);
assert.equal(noteFromBody({ text: "Diya Nair explained filtration." }), null);
assert.equal(noteFromBody({ note: "x".repeat(4001) }), null);

const groupNote = "Everyone finished the filtration.";
const withoutKey = await resolveDraft(groupNote, roster, {
  key: null,
  fetchImpl: async () => {
    throw new Error("fetch");
  },
});
assert.equal(withoutKey.modelKeySet, false);
assert.equal(withoutKey.heard, null);
assert.equal(withoutKey.askWho, true);
assert.equal(withoutKey.cards.length, 0);

const secret = "model-key";
const diyaNote = "Diya Nair explained filtration through gravel, sand, and cloth.";
let sawModel = "";
let sawTemperature = -1;
let authorized = false;
const diyaDraft = await resolveDraft(diyaNote, roster, {
  key: secret,
  fetchImpl: async (input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
    assert.equal(String(input), "https://api.x.ai/v1/chat/completions");
    const header = new Headers(init?.headers).get("authorization");
    authorized = header === `Bearer ${secret}`;
    const request = JSON.parse(String(init?.body)) as { model?: string; temperature?: number };
    sawModel = request.model ?? "";
    sawTemperature = request.temperature ?? -1;
    return new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                heard: diyaNote,
                activity: "Filtration lab",
                interaction: "lab",
                cards: [
                  { text: diyaNote, studentIds: ["stu-diya-nair", "stu-not-real"] },
                  { text: "Diya Nair was brilliant.", studentIds: ["stu-diya-nair"] },
                ],
              }),
            },
          },
        ],
      }),
      { status: 200 },
    );
  },
});
assert.equal(authorized, true);
assert.equal(sawModel, "grok-4.7");
assert.equal(sawTemperature, 0);
assert.equal(diyaDraft.modelKeySet, true);
assert.equal(diyaDraft.heard, diyaNote);
assert.equal(diyaDraft.askWho, false);
assert.equal(diyaDraft.cards.length, 1);
assert.deepEqual(diyaDraft.cards[0]?.studentIds, ["stu-diya-nair"]);
assert.match(diyaDraft.cards[0]?.text ?? "", /gravel, sand, and cloth/);
assert.equal(JSON.stringify(diyaDraft).split(secret).length, 1);

const expanded = await resolveDraft(groupNote, roster, {
  key: secret,
  fetchImpl: async () =>
    new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                heard: groupNote,
                activity: groupNote,
                interaction: "unspecified",
                cards: roster.map((student) => ({ text: groupNote, studentIds: [student.id] })),
              }),
            },
          },
        ],
      }),
      { status: 200 },
    ),
});
assert.equal(expanded.cards.length, 0);
assert.equal(expanded.askWho, true);
assert.equal(expanded.modelKeySet, true);
assert.equal(expanded.heard, groupNote);

const pairNote = "Rohan Das and Sara Khan debated the safety rules.";
const pairDraft = await resolveDraft(pairNote, roster, {
  key: secret,
  fetchImpl: async () =>
    new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                heard: pairNote,
                activity: "Safety debate",
                interaction: "debate",
                cards: [
                  { text: "Rohan Das", studentIds: ["stu-rohan-das"] },
                  { text: "Sara Khan", studentIds: ["stu-sara-khan"] },
                ],
              }),
            },
          },
        ],
      }),
      { status: 200 },
    ),
});
assert.equal(pairDraft.cards.length, 1);
assert.deepEqual(pairDraft.cards[0]?.studentIds, ["stu-rohan-das", "stu-sara-khan"]);

const aaravNote = "Aarav was good.";
const aaravDraft = await resolveDraft(aaravNote, roster, {
  key: secret,
  fetchImpl: async () =>
    new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                heard: aaravNote,
                activity: "",
                interaction: "unspecified",
                cards: [{ text: aaravNote, studentIds: ["stu-aarav-sharma"] }],
              }),
            },
          },
        ],
      }),
      { status: 200 },
    ),
});
assert.deepEqual(aaravDraft.cards[0]?.studentIds, []);
assert.equal(aaravDraft.cards[0]?.flags.includes("ambiguous_name"), true);
assert.equal(aaravDraft.cards[0]?.flags.includes("vague"), true);

const failed = await resolveDraft(diyaNote, roster, {
  key: secret,
  fetchImpl: async () => new Response("no", { status: 500 }),
});
assert.equal(failed.modelKeySet, true);
assert.equal(failed.heard, null);
assert.equal(failed.cards[0]?.studentIds[0], "stu-diya-nair");
assert.match(failed.cards[0]?.text ?? "", /gravel, sand, and cloth/);

const timedOut = await resolveDraft(diyaNote, roster, {
  key: secret,
  timeoutMs: 20,
  fetchImpl: (_input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) =>
    new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => {
        reject(new Error("aborted"));
      });
    }),
});
assert.equal(timedOut.heard, null);
assert.equal(timedOut.modelKeySet, true);
assert.equal(timedOut.cards[0]?.studentIds[0], "stu-diya-nair");

const momentNote = "Today in 9B science we did water filtration. Diya Nair explained how the filter worked. Rohan Das asked about the sand.";
const moment = await resolveDraft(momentNote, roster, {
  key: secret,
  fetchImpl: async () =>
    new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                heard: "Today in 9B science we did water filtration.",
                activity: "The class did water filtration in science.",
                interaction: "lab",
                cards: [
                  { text: "Diya Nair explained how the filter worked.", studentIds: ["stu-diya-nair"] },
                  { text: "Rohan Das asked about the sand.", studentIds: ["stu-rohan-das"] },
                ],
              }),
            },
          },
        ],
      }),
      { status: 200 },
    ),
});
assert.equal(moment.activity, "The class did water filtration in science.");
assert.equal(moment.interaction, "lab");
assert.deepEqual(
  moment.cards.map((card) => card.studentIds[0]),
  ["stu-diya-nair", "stu-rohan-das"],
);
assert.match(moment.heard ?? "", /Diya Nair/);
assert.match(moment.heard ?? "", /Rohan Das/);
assert.match(moment.cards[0]?.text ?? "", /filter worked/);
assert.match(moment.cards[1]?.text ?? "", /sand/);

const childOnly = "Diya Nair explained filtration through gravel, sand, and cloth.";
const filled = await resolveDraft(childOnly, roster, {
  key: secret,
  fetchImpl: async () =>
    new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                heard: childOnly,
                activity: "Filtration through gravel, sand, and cloth.",
                interaction: "unspecified",
                cards: [{ text: "Diya Nair explained it clearly.", studentIds: ["stu-diya-nair"] }],
              }),
            },
          },
        ],
      }),
      { status: 200 },
    ),
});
assert.equal(filled.activity, "Filtration through gravel, sand, and cloth.");
assert.match(filled.cards[0]?.text ?? "", /gravel, sand, and cloth/);
assert.equal(filled.cards[0]?.text.includes("clearly"), false);

const repeated = findHpcCues([
  { id: "new", text: "Aisha was knowledgeable about the filter.", day: "2026-11-20" },
  { id: "old", text: "Aisha was knowledgeable in the lab.", day: "2026-09-08" },
]);
const knowledgeable = repeated.find((cue) => cue.id === "knowledgeable");
assert.equal(knowledgeable?.noteId, "new");
assert.equal(knowledgeable?.count, 2);
assert.deepEqual(knowledgeable?.olderDays, ["2026-09-08"]);

const accepted = acceptModelCues(
  {
    suggestions: [
      { noteId: "new", quote: "knowledgeable about the filter", label: "knowledgeable", band: "good" },
      { noteId: "missing", quote: "knowledgeable", label: "knowledgeable", band: "good" },
      { noteId: "new", quote: "Aisha invented a talent", label: "talent", band: "good" },
    ],
  },
  [{ id: "new", text: "Aisha was knowledgeable about the filter.", day: "2026-11-20" }],
);
assert.equal(accepted.length, 1);
assert.equal(accepted[0]?.noteId, "new");
assert.equal(accepted[0]?.label, "knowledgeable");

const original = "Diya Nair explained filtration through gravel, sand, and cloth.";
assert.equal(rewriteFromBody({ sentence: original, instruction: "Make it one clear sentence." })?.instruction, "Make it one clear sentence.");
assert.equal(rewriteFromBody({ sentence: " ", instruction: "clearer" }), null);
assert.equal(
  readRewriteCandidate(
    { candidate: "Diya Nair explained filtration through gravel, sand, and cloth." },
    original,
    "Make it one clear sentence.",
    roster,
  ),
  "Diya Nair explained filtration through gravel, sand, and cloth.",
);
assert.equal(
  readRewriteCandidate(
    { candidate: "Diya Nair explained the filter clearly." },
    original,
    "Make it one clear sentence.",
    roster,
  ),
  null,
);
assert.equal(
  readRewriteCandidate(
    { candidate: "Diya Nair and Rohan Das explained filtration through gravel, sand, and cloth." },
    original,
    "Make it one clear sentence.",
    roster,
  ),
  null,
);
const stored = [
  {
    id: "rec-1",
    cards: [
      { text: "Diya Nair explained filtration.", studentIds: ["stu-diya-nair"] },
      { text: "Rohan Das asked about the sand.", studentIds: ["stu-rohan-das"] },
    ],
  },
];
const replaced = replaceOneCard(stored, "rec-1", "stu-diya-nair", "Diya Nair explained filtration.", "Diya Nair explained filtration through gravel.");
assert.match(replaced?.[0]?.cards[0]?.text ?? "", /gravel/);
assert.match(replaced?.[0]?.cards[1]?.text ?? "", /sand/);
assert.equal(replaceOneCard(stored, "missing", "stu-diya-nair", "Diya Nair explained filtration.", "x"), null);
assert.equal(stored[0]?.cards[0]?.text, "Diya Nair explained filtration.");

let rewriteCalled = false;
const skipped = await rewriteSentence(original, "Make it one clear sentence.", {
  key: null,
  fetchImpl: async () => {
    rewriteCalled = true;
    throw new Error("fetch");
  },
});
assert.equal(skipped, null);
assert.equal(rewriteCalled, false);
const rewritten = await rewriteSentence(original, "Make it one clear sentence.", {
  key: secret,
  fetchImpl: async (input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
    assert.equal(String(input), "https://api.x.ai/v1/chat/completions");
    assert.equal(new Headers(init?.headers).get("authorization") === `Bearer ${secret}`, true);
    return new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                candidate: "Diya Nair explained filtration through gravel, sand, and cloth.",
              }),
            },
          },
        ],
      }),
      { status: 200 },
    );
  },
});
assert.match(rewritten ?? "", /gravel, sand, and cloth/);
assert.equal(JSON.stringify(rewritten).split(secret).length, 1);

let questionCalled = false;
const noQuestions = await nextClassQuestions([{ studentId: "stu-diya-nair", activity: "Built a filter." }], {
  key: null,
  fetchImpl: async () => {
    questionCalled = true;
    throw new Error("fetch");
  },
});
assert.deepEqual(noQuestions, {});
assert.equal(questionCalled, false);
const questions = await nextClassQuestions([{ studentId: "stu-diya-nair", activity: "Built a filter." }], {
  key: secret,
  fetchImpl: async () =>
    new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                questions: [
                  { studentId: "stu-diya-nair", question: "Can she set the filter up again?" },
                  { studentId: "stu-not-real", question: "Ignore this." },
                ],
              }),
            },
          },
        ],
      }),
      { status: 200 },
    ),
});
assert.deepEqual(questions, { "stu-diya-nair": "Can she set the filter up again?" });

let dueCalled = false;
const noDue = await extractDuePlans(slipNote, {
  key: null,
  fetchImpl: async () => {
    dueCalled = true;
    throw new Error("fetch");
  },
});
assert.deepEqual(noDue, []);
assert.equal(dueCalled, false);
const duePlans = await extractDuePlans(slipNote, {
  key: secret,
  fetchImpl: async () =>
    new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                due: [
                  { text: "slip test", when: "Friday" },
                  { text: "a quiz", when: "Monday" },
                ],
              }),
            },
          },
        ],
      }),
      { status: 200 },
    ),
});
assert.deepEqual(duePlans, [{ text: "Slip test", when: "Friday" }]);
assert.equal(JSON.stringify(duePlans).split(secret).length, 1);
}

checkDraftUnderstanding()
  .then(() => {
    console.log("notes ok");
  })
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
