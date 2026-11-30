# SikshaSaar

A voice-first notebook for teachers. A teacher speaks one classroom note; SikshaSaar turns it into a structured draft: what the class did, one card per named student, and honest flags where a human should decide. The draft feeds a class log, per-student reports, Holistic Progress Card (HPC) sheets, and reminders for the next class.

Built for Scaler x Wispr Flow, Round 2. This is a working prototype, not a full product.

## The problem and the solution

Teachers notice dozens of small learning moments every class, but almost none get written down, so follow-up depends on memory. SikshaSaar makes the capture nearly free: speak for a few seconds, review a draft, save. The app never assigns levels or grades; it organizes what the teacher actually said and flags what needs their judgment.

## Quick start

The app starts and shows its main screen with **no keys and no `.env` file**.

**Docker (one command):**

```bash
docker compose up --build
# open http://localhost:3000
```

`docker-compose.yml` maps port `3000:3000`, passes optional keys through with empty defaults, and stores data in a named volume (`wisprxscaler-data` at `/data`).

**Local (Node 22+):**

```bash
npm install
npm run dev
# open http://localhost:3000
```

`.env.example` lists the two optional environment variables with empty placeholder values. Copy it to `.env` only if you want the optional AI features.

> Try it in one minute: open the app, tap **Use sample text**, then **See the draft**. No signup, no key, no setup.

## Requirement checklist (Round 2)

| Requirement | Status |
| --- | --- |
| Public GitHub repo | Yes |
| `docker-compose.yml` with port mapping | Yes: `3000:3000` |
| Starts without any secret keys | Yes. Verified by running the production server with no `.env`: all pages load, note-to-draft, save, class log, roster, reminders and reports all work |
| `.env.example` with placeholder values | Yes, two optional keys, both empty |
| 300+ lines of own code | About 6,900 lines of TypeScript/TSX written for this prototype (plus ~2,000 lines of CSS) |

## What it does, and where in the code

| Feature | Code | Needs a key? |
| --- | --- | --- |
| Voice capture in the browser (Web Speech API) | `src/components/HomeLanding.tsx` | No |
| Note -> structured draft (activity, interaction type, one card per named student) | `src/lib/notes/build-draft.ts`, `src/lib/notes/resolve-draft.ts` | No |
| Flags that ask a human, e.g. two students share a first name -> `ambiguous_name` with candidate ids | `src/lib/notes/build-draft.ts` | No |
| Review, edit, and save drafts | `src/app/api/records/route.ts`, `src/app/api/records/card/route.ts` | No |
| Class log across days | `src/app/class/page.tsx`, `src/components/ClassLog.tsx` | No |
| Class roster | `src/app/roster/page.tsx` | No |
| Per-student report and HPC sheet | `src/app/report/student/[studentId]/`, `src/lib/reports/` | No |
| Reminders: saved follow-ups and due plans the teacher named | `src/app/reminders/`, `src/lib/notes/reminders.ts`, `src/lib/notes/due.ts` | No |
| Optional: AI note-to-draft extraction | `src/lib/model/extract.ts` | Yes (`MODEL_API_KEY`) |
| Optional: rewrite one sentence as the teacher asks | `src/lib/model/rewrite.ts`, `src/app/api/rewrite/route.ts` | Yes |
| Optional: next-class question per student | `src/lib/model/questions.ts` | Yes |
| Optional: due-plan detection from a note | `src/lib/model/due.ts` | Yes |
| Optional: extra HPC suggestions from saved notes | `src/lib/model/suggest.ts` | Yes |

## Optional AI (Grok), and what happens without it

If `MODEL_API_KEY` is set, five server-side modules under `src/lib/model/` call Grok (`grok-4.7` via `https://api.x.ai/v1/chat/completions`) to make the drafts richer: better extraction, sentence rewrites, next-class questions, due plans, and extra HPC suggestions.

Design rules for the AI path:

- **Optional by construction.** The deterministic rules engine (`src/lib/notes/build-draft.ts`) always runs. With no key, or if the API call fails or times out, the app quietly falls back to the rules result. Nothing crashes and nothing blocks the demo.
- **Server-side only.** The key is read from `MODEL_API_KEY` in `src/lib/env.ts`, sent as a Bearer header, and never returned to the browser or logged. Notes sent to the model are not logged either.
- **Constrained outputs.** Every call requests strict JSON at temperature 0, instructs the model never to invent students, facts, or levels, and validates the response before use. Anything invalid is discarded.

`WISPR_API_KEY` exists only as a placeholder for the next iteration; **no Wispr API is called**. Voice input today uses the browser's built-in speech recognition, which needs no key.

## Data and privacy

- The demo class is fictional: Class 9-B, 30 invented students, teacher "Nandita Sen" (TGT Science). No real student data is used anywhere.
- Saved notes live as a plain JSON file (`records.json`) under `DATA_DIR` (default `./data`, or `/data` in Docker). On first run the app seeds one fictional demo week from `src/lib/db/class-week.json` so every screen opens populated.
- The seeded file is ignored by git (`.gitignore` covers `data/`), and `.env` files are ignored too.

## Tests

```bash
npm run test:notes
```

Type-checks the notes module and runs the rules-engine test suite (`scripts/test-notes.ts`). Passing as of this submission.

## Honest limitations

- The Docker image follows the same standalone build that was verified locally (`node .next/standalone/server.js`); the `docker compose` path itself has not been run end-to-end by us on a clean machine.
- Voice capture needs a browser with the Web Speech API (Chrome or Edge) and mic permission. Typing a note always works.
- The optional AI features need a Grok API key and network access; without them the app still works on rules.
- The landing page's "full prototype" link is a placeholder until the optional live URL is known.
- Storage is a JSON file, fine for a prototype; a real deployment would move to a database.

## Stack

Next.js 15, React 19, TypeScript, Node 22. No database, no external services required.
