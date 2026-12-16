# Higgz — AI explainer shorts for faceless channels

Status: approved 2026-12-16. Base: fork of OpenStudio (MIT).

## Problem and customer

Faceless education channels (TikTok, YouTube Shorts, Reels) publish many short
explainers. They need a cheap, consistent way to go from a topic to a finished
9:16 video with voiceover and captions. They are price-sensitive and publish in
volume, so cost per short drives every decision.

## Approach

Stills + motion + voice + captions, not a video model per scene.

| Approach | Provider cost / 60 s short |
| --- | --- |
| AI stills, Ken Burns, TTS, burned captions (chosen) | ~$0.25–0.45 |
| Full video model per scene (rejected) | $6–34 |

Phase 2 upsell: "Motion boost" animates the hook scene with a cheap video model.

## User flow

1. **Create** — topic, optional angle, length (30/45/60 s), art style, voice,
   caption style, image model. Saved channel styles prefill these.
2. **Write script** (flat 1 credit) — an LLM returns a hook-first script of
   3–12 scenes (narration + visual prompt each) plus title, description and
   hashtags for posting.
3. **Edit** — change any field, add/remove/reorder scenes, or rewrite the
   whole script (1 credit). Nothing expensive has been spent yet.
4. **Render** (priced live from the catalog, ~40–70 credits) — images and
   voiceover are generated, then ffmpeg composes the MP4.
5. **Result** — preview, download, copy title/description/hashtags. Editing
   and re-rendering charges a new render.

## Architecture

Unchanged from OpenStudio: Next.js 16 App Router, Clerk organizations and
billing, Postgres via Drizzle, private S3 bucket, Trigger.dev tasks, AI SDK v7
through AI Gateway. Every paid step is a `generations` row: charged up front in
the same transaction that records it, refunded in full if its run fails.

### Data

- `shorts` — org, user, topic, angle, seconds, production settings (voice,
  speech model, image model, art style, caption style), `script` (JSON, null
  until written), `scriptGenerationId`, `renderGenerationId`.
- `channel_styles` — per-org saved presets of the production settings.
- `generations` (kinds `script`, `render`) and `credit_ledger` — reused.

A render's settings snapshot the script at the time it was started, so the
price and the output are fixed by what was paid for.

Short status is derived: `writing` (script run pending), `draft`,
`rendering` (render run pending), `ready` (render completed), `failed` (script
failed and there is no script).

Concurrency: starting a script or render locks the short row inside the
charging transaction and refuses (409, nothing charged) while either run is
pending. Edits are refused while a run is pending.

### Tasks

- `write-script` — `generateText` with `Output.object(scriptSchema)`; writes
  the script to the short; completes the generation with no files.
- `render-short` — per scene, in parallel with bounded concurrency: image
  (`generateImage`, 9:16, style prefix, no text) and speech (`generateSpeech`).
  ffprobe measures each clip; the scene lasts its speech plus a short pad.
  Captions (2–3 words per cue, timed by character share within each scene) are
  written as ASS. One ffmpeg pass: zoompan per still (alternating in/out),
  per-scene audio padded to the scene length, concat, burned captions,
  1080×1920 H.264/AAC, faststart. Outputs: MP4 and the first scene still as
  thumbnail. One attempt per run (`maxAttempts: 1`); individual image/speech
  calls retry once inside the task.

### Pure modules (unit tested)

- `lib/shorts/script.ts` — schema, limits, word targets.
- `lib/shorts/captions.ts` — chunking, timing, ASS output.
- `lib/shorts/compose.ts` — timeline and ffmpeg argument builder.
- `lib/shorts/styles.ts` — art styles, caption styles, lengths.
- `lib/generation.ts` — settings types, price estimates.

### API

- `GET/POST /api/shorts` — list; create (+ script run).
- `GET/PATCH/DELETE /api/shorts/[id]` — read with jobs; edit; delete.
- `POST /api/shorts/[id]/script` — rewrite script.
- `POST /api/shorts/[id]/render` — render.
- `GET/POST /api/styles`, `DELETE /api/styles/[id]`.
- `GET /api/generations/[id]/file` — existing signed-link redirect.

### UI

- `/` — create form and recent shorts.
- `/shorts` — library.
- `/shorts/[id]` — script editor, render progress, result.
- `/styles` — channel styles.
- `/credits`, `/pricing` — unchanged.

## Testing

- Vitest unit tests for the pure modules.
- ffmpeg smoke test: real render from generated fixtures, checked with ffprobe
  (duration, 1080×1920, audio stream). Skipped when ffmpeg is missing.
- `tsc --noEmit`, `eslint`, `next build`.

## Out of scope (phase 2)

Motion boost, background music (needs licensed tracks), per-scene
regeneration, batch series, auto-posting to YouTube/TikTok, other languages.

## Risks

- Stills may lose on retention to tools with real motion. Mitigation: Motion
  boost in phase 2, measured against retention data.
- Model ids and prices in `lib/catalog.ts` drift; they are the single source
  for both pricing and calls.
- ffmpeg render time on small Trigger.dev machines; the render task runs on a
  larger preset.
