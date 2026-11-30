export type HeardSpeechEvent = {
  results: ArrayLike<ArrayLike<{ transcript: string } | undefined> | undefined>;
};

export type HeardSpeechError = {
  error: string;
};

export type BrowserSpeechSession = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: HeardSpeechEvent) => void) | null;
  onerror: ((event: HeardSpeechError) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

export type BrowserSpeechConstructor = new () => BrowserSpeechSession;

export function noteBaseForSpeech(note: string, samples: readonly string[]): string {
  const trimmed = note.trim();
  if (trimmed.length === 0 || samples.includes(trimmed)) {
    return "";
  }
  return note.replace(/\s+$/u, "");
}

export function composeHeard(base: string, heard: string): string {
  const speech = heard.replace(/\s+/gu, " ").trim();
  if (speech.length === 0) {
    return base;
  }
  if (base.length === 0) {
    return speech;
  }
  return `${base} ${speech}`;
}
