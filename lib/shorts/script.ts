import { z } from "zod"

/** Average narration pace for short-form explainers, in words per second. */
export const WORDS_PER_SECOND = 2.6

export const SCRIPT_LIMITS = {
  minScenes: 3,
  maxScenes: 12,
  narrationChars: 320,
  visualChars: 600,
  /** Caps what one render can cost in speech, whatever the length. */
  totalNarrationChars: 1600,
  titleChars: 100,
  descriptionChars: 600,
  hashtags: 8,
  hashtagChars: 40,
} as const

export const sceneSchema = z.object({
  narration: z
    .string()
    .trim()
    .min(1)
    .max(SCRIPT_LIMITS.narrationChars)
    .describe("What the narrator says in this scene. Plain spoken words, no stage directions."),
  visual: z
    .string()
    .trim()
    .min(1)
    .max(SCRIPT_LIMITS.visualChars)
    .describe(
      "A concrete description of one still image for this scene: subject, setting, composition. No text, letters or captions in the image."
    ),
})

export const scriptSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1)
      .max(SCRIPT_LIMITS.titleChars)
      .describe("A curiosity-driven title for posting the short."),
    description: z
      .string()
      .trim()
      .max(SCRIPT_LIMITS.descriptionChars)
      .describe("One or two sentences for the post description."),
    hashtags: z
      .array(
        z
          .string()
          .trim()
          .min(1)
          .max(SCRIPT_LIMITS.hashtagChars)
      )
      .max(SCRIPT_LIMITS.hashtags)
      .describe("Relevant hashtags without the # sign."),
    scenes: z
      .array(sceneSchema)
      .min(SCRIPT_LIMITS.minScenes)
      .max(SCRIPT_LIMITS.maxScenes)
      .describe("The scenes in order. The first scene is the hook."),
  })
  .refine(
    (script) => narrationChars(script.scenes) <= SCRIPT_LIMITS.totalNarrationChars,
    { message: "The narration is too long.", path: ["scenes"] }
  )

export type Scene = z.infer<typeof sceneSchema>
export type Script = z.infer<typeof scriptSchema>

/** Tidies what a writer, human or model, sent: hashtags without # or spaces. */
export function normalizeScript(script: Script): Script {
  const hashtags = script.hashtags
    .map((tag) => tag.replace(/^#+/, "").replace(/\s+/g, ""))
    .filter(Boolean)
  return { ...script, hashtags: [...new Set(hashtags)] }
}

export function narrationChars(scenes: readonly Pick<Scene, "narration">[]) {
  return scenes.reduce((sum, scene) => sum + scene.narration.length, 0)
}

export function countWords(text: string) {
  return text.split(/\s+/).filter(Boolean).length
}

/** About how long the narration takes to read, in seconds. */
export function estimateSeconds(scenes: readonly Pick<Scene, "narration">[]) {
  const words = scenes.reduce((sum, scene) => sum + countWords(scene.narration), 0)
  return Math.round(words / WORDS_PER_SECOND)
}

/** What to ask the script writer for, for a given length. */
export function scriptTarget(seconds: number) {
  const words = Math.round(seconds * WORDS_PER_SECOND)
  // About one image every five to seven seconds keeps a short moving.
  const scenes = Math.min(
    SCRIPT_LIMITS.maxScenes,
    Math.max(SCRIPT_LIMITS.minScenes, Math.round(seconds / 6))
  )
  return { words, scenes }
}

/** The script writer's instructions. */
export function scriptInstructions(seconds: number) {
  const target = scriptTarget(seconds)
  return [
    `You write scripts for faceless educational short videos (TikTok, YouTube Shorts, Reels) of about ${seconds} seconds.`,
    `Write about ${target.words} words of narration in total, split into ${target.scenes} scenes.`,
    "Scene 1 is the hook: a surprising fact, a question or a bold claim that makes the viewer stay. No greetings, no 'in this video'.",
    "Then explain clearly with concrete examples, one idea per scene, building to a satisfying payoff. End with a short memorable line, not a request to like or subscribe.",
    "Only state facts you are confident are true. Do not invent statistics, quotes or sources.",
    "Narration is spoken aloud: short sentences, no lists, no emojis, no hashtags, no stage directions.",
    "Each visual describes one still image that illustrates its scene. Never ask for text, letters, numbers, logos or captions in the image.",
    "Write in the language of the topic.",
  ].join("\n")
}

/** The script writer's prompt for one topic. */
export function scriptPrompt(topic: string, angle: string) {
  return angle ? `Topic: ${topic}\nAngle: ${angle}` : `Topic: ${topic}`
}
