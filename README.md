# Higgz

**Explainer shorts for faceless channels.** Type a topic, edit a hook-first
script, and get a ready-to-post 9:16 video: AI visuals in one consistent style,
a natural voiceover and bold burned-in captions.

Built on [OpenStudio](https://github.com/code-with-antonio/open-studio) (MIT):
its auth, organizations, credit ledger, storage and background-job foundation,
with the studios replaced by one focused product.

## How it works

1. **Script, 1 credit.** An LLM writes a hook-first script: 3–12 scenes, each
   with narration and an image description, plus a title, description and
   hashtags for posting.
2. **Edit for free.** Change any line, reorder or remove scenes, or rewrite the
   whole script.
3. **Render, priced up front.** Each scene's image and voiceover are generated
   in parallel, then ffmpeg composes the video in one pass: a slow zoom on each
   still, the scene's voiceover, captions timed to the voice, 1080×1920 H.264.
4. **Post.** Download the MP4 and copy the post text.

A 60-second short costs about $0.25–0.45 in provider fees, so it sells
profitably at about 40–70 credits. Credits are charged when a step starts and
refunded in full if it fails.

## Stack

| Tool | Used for |
| --- | --- |
| Next.js 16, React 19, shadcn/ui | App and API routes |
| Clerk | Sign-in, organizations, subscriptions ([credit ledger](lib/credits.ts)) |
| PostgreSQL + Drizzle | [Shorts, styles, generations, ledger](lib/db/schema.ts) |
| S3-compatible bucket | [Rendered videos and thumbnails](lib/storage.ts) |
| Trigger.dev | [Script and render tasks](src/trigger/), with ffmpeg in the build |
| AI SDK + AI Gateway | Script, image and speech models, priced in [lib/catalog.ts](lib/catalog.ts) |

Key modules:

- [lib/shorts/script.ts](lib/shorts/script.ts): script schema, limits and writer prompt
- [lib/shorts/captions.ts](lib/shorts/captions.ts): caption chunking, timing and ASS output
- [lib/shorts/compose.ts](lib/shorts/compose.ts): scene timeline and ffmpeg arguments
- [src/trigger/render-short.ts](src/trigger/render-short.ts): the render pipeline
- [docs/specs/2026-12-16-higgz-design.md](docs/specs/2026-12-16-higgz-design.md): the design

## Getting started

Use Node.js 22 and npm. ffmpeg must be installed locally for renders and the
smoke test.

```sh
npm ci
cp .env.example .env.local   # then fill it in
```

### Services

- **Clerk**: enable Organizations and require one. For credits, enable
  organization billing with plans whose slugs are `studio` and `scale` (see
  `PLAN_CREDITS` in [lib/credits.ts](lib/credits.ts)). Point the billing webhook
  at `/api/webhooks/clerk`.
- **PostgreSQL** and a private **S3-compatible bucket** (Railway works).
- **Trigger.dev**: create a project and set `TRIGGER_PROJECT_REF`. Give the
  worker `DATABASE_URL`, the `AWS_*` variables and `AI_GATEWAY_API_KEY`.
- **AI Gateway**: a Vercel AI Gateway key. Renders cost real money.

### Run

```sh
npm run db:migrate
npm run dev
```

In a second terminal:

```sh
npx trigger.dev@4.9.3 dev --env-file .env.local
```

### Checks

```sh
npm test          # unit tests + ffmpeg render smoke test
npm run typecheck
npm run lint
npm run build
```

## Deployment

Deploy the web app and the Trigger.dev tasks separately
(`npx trigger.dev@4.9.3 deploy`). The render task runs on a `medium-2x` machine;
the ffmpeg build extension installs ffmpeg and the caption fonts in
`assets/fonts` ship with the build.

## Roadmap

- Motion boost: animate the hook scene with a cheap video model
- Background music (licensed tracks)
- Regenerate a single scene's image before rendering
- Batch series from a list of topics
- Auto-posting to YouTube Shorts and TikTok

## License

[MIT](LICENSE). Caption fonts: Anton and Archivo Black, SIL Open Font License
([assets/fonts](assets/fonts)).
