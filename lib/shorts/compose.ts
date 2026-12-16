/** The finished video's frame: vertical full HD. */
export const FRAME = { width: 1080, height: 1920 } as const
export const FPS = 30

/** Silence after each scene's line, so sentences do not run into each other. */
export const SCENE_PAD_SECONDS = 0.35
/** A scene with a very short line still stays on screen this long. */
export const MIN_SCENE_SECONDS = 1.5
/** How far the slow zoom travels over one scene. */
const ZOOM = 0.12

/** When each scene is on screen, and how long its voice speaks. */
export type SceneSlot = { start: number; duration: number; speech: number }

/** Lays the scenes end to end from the length of each scene's voiceover. */
export function sceneTimeline(speechSeconds: readonly number[]): SceneSlot[] {
  let start = 0
  return speechSeconds.map((speech) => {
    const duration = Math.max(MIN_SCENE_SECONDS, speech + SCENE_PAD_SECONDS)
    const slot = { start, duration: round3(duration), speech: round3(speech) }
    start = round3(start + duration)
    return slot
  })
}

function round3(value: number) {
  return Math.round(value * 1000) / 1000
}

export function totalSeconds(timeline: readonly SceneSlot[]) {
  const last = timeline.at(-1)
  return last ? round3(last.start + last.duration) : 0
}

/**
 * A path used inside the filter graph. ffmpeg's filter escaping has two
 * levels and is easy to get wrong, so only plain paths are accepted: ours are
 * a temp directory and fixed file names, and anything else is a bug.
 */
export function filterPath(path: string) {
  if (!/^[A-Za-z0-9/_.-]+$/.test(path)) {
    throw new Error(`Unsupported characters in render path: ${path}`)
  }
  return path
}

export type RenderInput = {
  images: readonly string[]
  audios: readonly string[]
  timeline: readonly SceneSlot[]
  subtitles: string
  fontsDir: string
  output: string
}

/** The filter that turns one still into a slowly zooming clip. */
export function kenBurns(index: number, frames: number) {
  const { width, height } = FRAME
  const step = (ZOOM / Math.max(1, frames)).toFixed(6)
  // Alternate zooming in and out so cuts between scenes feel different.
  const zoom =
    index % 2 === 0
      ? `min(1+${step}*on,${1 + ZOOM})`
      : `max(${1 + ZOOM}-${step}*on,1)`
  return [
    // Fill the frame at 1.5x first: zoompan on a larger source avoids jitter.
    `scale=${width * 1.5}:${height * 1.5}:force_original_aspect_ratio=increase`,
    `crop=${width * 1.5}:${height * 1.5}`,
    `zoompan=z='${zoom}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${width}x${height}:fps=${FPS}`,
    "setsar=1",
    "format=yuv420p",
  ].join(",")
}

/**
 * The ffmpeg arguments for the whole short, in one pass: each still becomes a
 * zooming clip as long as its scene, each line of voiceover is padded with
 * silence to the same length, the scenes are joined, and the captions burned in.
 */
export function buildRenderArgs(input: RenderInput) {
  const { images, audios, timeline } = input
  if (images.length === 0 || images.length !== audios.length || images.length !== timeline.length) {
    throw new Error("Every scene needs one image, one voiceover and one slot.")
  }
  const count = images.length

  const filters: string[] = []
  const joined: string[] = []
  timeline.forEach((slot, index) => {
    const frames = Math.max(1, Math.round(slot.duration * FPS))
    const seconds = (frames / FPS).toFixed(3)
    filters.push(`[${index}:v]${kenBurns(index, frames)}[v${index}]`)
    filters.push(
      `[${count + index}:a]aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo,apad,atrim=duration=${seconds},asetpts=N/SR/TB[a${index}]`
    )
    joined.push(`[v${index}][a${index}]`)
  })
  filters.push(`${joined.join("")}concat=n=${count}:v=1:a=1[vc][ac]`)
  filters.push(
    `[vc]subtitles=filename=${filterPath(input.subtitles)}:fontsdir=${filterPath(input.fontsDir)}[vout]`
  )

  return [
    "-hide_banner",
    "-loglevel",
    "error",
    "-y",
    ...images.flatMap((image) => ["-i", image]),
    ...audios.flatMap((audio) => ["-i", audio]),
    "-filter_complex",
    filters.join(";"),
    "-map",
    "[vout]",
    "-map",
    "[ac]",
    "-r",
    String(FPS),
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "21",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-b:a",
    "160k",
    "-movflags",
    "+faststart",
    input.output,
  ]
}
