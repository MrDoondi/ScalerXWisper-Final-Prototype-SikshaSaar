export type HpcBand = "good" | "developing" | "support";

export type HpcNote = {
  id: string;
  text: string;
  day?: string;
};

export type HpcCue = {
  id: string;
  label: string;
  band: HpcBand;
  bandLabel: string;
  noteId: string;
  count: number;
  olderDays: string[];
};

const CUES: readonly {
  id: string;
  label: string;
  forms: readonly string[];
  band: HpcBand;
  bandLabel: string;
}[] = [
  {
    id: "knowledgeable",
    label: "knowledgeable",
    forms: ["knowledgeable", "knowledge"],
    band: "good",
    bandLabel: "Good",
  },
  {
    id: "confident",
    label: "confident",
    forms: ["confident", "confidently", "confidence"],
    band: "good",
    bandLabel: "Good",
  },
  {
    id: "expressive",
    label: "expressive",
    forms: ["expressive"],
    band: "good",
    bandLabel: "Good",
  },
  {
    id: "thorough",
    label: "thorough",
    forms: ["thorough"],
    band: "good",
    bandLabel: "Good",
  },
  {
    id: "precise",
    label: "precise",
    forms: ["precise", "precisely"],
    band: "good",
    bandLabel: "Good",
  },
  {
    id: "curious",
    label: "curious",
    forms: ["curious"],
    band: "good",
    bandLabel: "Good",
  },
  {
    id: "independent",
    label: "independent",
    forms: ["independent", "independently"],
    band: "good",
    bandLabel: "Good",
  },
  {
    id: "developing",
    label: "developing",
    forms: ["developing"],
    band: "developing",
    bandLabel: "Developing",
  },
  {
    id: "improving",
    label: "improving",
    forms: ["improving"],
    band: "developing",
    bandLabel: "Developing",
  },
  {
    id: "practising",
    label: "practising",
    forms: ["practising", "practicing"],
    band: "developing",
    bandLabel: "Developing",
  },
  {
    id: "attempting",
    label: "attempting",
    forms: ["attempting"],
    band: "developing",
    bandLabel: "Developing",
  },
  {
    id: "partly",
    label: "partly",
    forms: ["partly"],
    band: "developing",
    bandLabel: "Developing",
  },
  {
    id: "unsure",
    label: "unsure",
    forms: ["unsure"],
    band: "support",
    bandLabel: "Needs more support",
  },
  {
    id: "hesitant",
    label: "hesitant",
    forms: ["hesitant"],
    band: "support",
    bandLabel: "Needs more support",
  },
  {
    id: "needed-help",
    label: "needed help",
    forms: ["needed help"],
    band: "support",
    bandLabel: "Needs more support",
  },
  {
    id: "confused",
    label: "confused",
    forms: ["confused"],
    band: "support",
    bandLabel: "Needs more support",
  },
  {
    id: "unfinished",
    label: "unfinished",
    forms: ["unfinished"],
    band: "support",
    bandLabel: "Needs more support",
  },
];

function matchesForm(text: string, form: string): boolean {
  return new RegExp(`\\b${form.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(text);
}

export function findHpcCues(notes: readonly HpcNote[]): HpcCue[] {
  const found: HpcCue[] = [];
  for (const cue of CUES) {
    const matches = notes.filter((item) => cue.forms.some((form) => matchesForm(item.text, form)));
    const newest = matches[0];
    if (!newest) {
      continue;
    }
    found.push({
      id: cue.id,
      label: cue.label,
      band: cue.band,
      bandLabel: cue.bandLabel,
      noteId: newest.id,
      count: matches.length,
      olderDays: matches.slice(1).flatMap((item) => (item.day ? [item.day] : [])),
    });
  }
  return found;
}
