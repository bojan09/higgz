import type { CaptionStyle } from "@/lib/shorts/styles"

/** One caption on screen, in seconds from the start of the video. */
export type Cue = { start: number; end: number; text: string }

/** A scene as the captions see it: what is said, and when it is said. */
export type TimedNarration = {
  narration: string
  /** When the voice starts, from the start of the video. */
  start: number
  /** How long the voice speaks. */
  speech: number
}

/**
 * Splits narration into short caption chunks: at most `maxWords` words, or
 * fewer when they would run past `maxChars`. A chunk also ends after
 * punctuation that closes a phrase, so captions follow the voice's pauses.
 */
export function chunkWords(text: string, maxWords = 3, maxChars = 18) {
  const words = text.split(/\s+/).filter(Boolean)
  const chunks: string[] = []
  let current: string[] = []

  for (const word of words) {
    const candidate = [...current, word].join(" ")
    if (current.length > 0 && (current.length >= maxWords || candidate.length > maxChars)) {
      chunks.push(current.join(" "))
      current = []
    }
    current.push(word)
    if (/[.!?;:,]$/.test(word)) {
      chunks.push(current.join(" "))
      current = []
    }
  }
  if (current.length > 0) chunks.push(current.join(" "))
  return chunks
}

/** Round to the centisecond, the precision of ASS timestamps. */
function cs(seconds: number) {
  return Math.round(seconds * 100) / 100
}

/**
 * Times each chunk by its share of the scene's characters. Speech is close
 * enough to constant pace within one scene that this lines up with the voice
 * without word-level timestamps. Cues never overlap and stay inside the scene.
 */
export function timeCaptions(scenes: readonly TimedNarration[], maxWords = 3): Cue[] {
  const cues: Cue[] = []

  for (const scene of scenes) {
    const chunks = chunkWords(scene.narration, maxWords)
    if (chunks.length === 0 || scene.speech <= 0) continue
    // One extra unit per chunk stands in for the gap between words.
    const weights = chunks.map((chunk) => chunk.length + 1)
    const total = weights.reduce((sum, weight) => sum + weight, 0)

    let at = scene.start
    chunks.forEach((text, index) => {
      const end =
        index === chunks.length - 1
          ? scene.start + scene.speech
          : at + (scene.speech * weights[index]) / total
      cues.push({ start: cs(at), end: cs(end), text })
      at = end
    })
  }
  return cues
}

/** `h:mm:ss.cc`, the ASS timestamp format. */
export function formatAssTime(seconds: number) {
  const total = Math.max(0, Math.round(seconds * 100))
  const h = Math.floor(total / 360000)
  const m = Math.floor((total % 360000) / 6000)
  const s = Math.floor((total % 6000) / 100)
  const c = total % 100
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${h}:${pad(m)}:${pad(s)}.${pad(c)}`
}

/** Keeps narration from being read as ASS override tags or line breaks. */
export function escapeAssText(text: string) {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/[{}]/g, "")
    .replace(/\r?\n/g, " ")
}

/** The subtitle file ffmpeg burns into the video. */
export function toAss(
  cues: readonly Cue[],
  style: CaptionStyle,
  frame: { width: number; height: number }
) {
  const header = [
    "[Script Info]",
    "ScriptType: v4.00+",
    `PlayResX: ${frame.width}`,
    `PlayResY: ${frame.height}`,
    "WrapStyle: 0",
    "ScaledBorderAndShadow: yes",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    `Style: Caption,${style.font},${style.size},${style.color},${style.color},${style.outlineColor},&H80000000,0,0,0,0,100,100,0,0,1,${style.outline},2,2,80,80,${style.marginBottom},1`,
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
  ]

  const events = cues.map((cue) => {
    const text = escapeAssText(style.uppercase ? cue.text.toUpperCase() : cue.text)
    return `Dialogue: 0,${formatAssTime(cue.start)},${formatAssTime(cue.end)},Caption,,0,0,0,,${text}`
  })

  return [...header, ...events, ""].join("\n")
}
