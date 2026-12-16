import {
  RENDER_USD,
  SCRIPT_USD,
  getImageModel,
  getSpeechModel,
  toCredits,
} from "@/lib/catalog"
import { narrationChars, type Scene } from "@/lib/shorts/script"

/** Every paid step is one generation: charged when it starts, refunded if it fails. */
export const GENERATION_KINDS = ["script", "render"] as const
export type GenerationKind = (typeof GENERATION_KINDS)[number]

/** Writing, or rewriting, a short's script. */
export type ScriptSettings = {
  kind: "script"
  shortId: string
  topic: string
  angle: string
  seconds: number
}

/** The look and voice of a short, chosen per short or from a channel style. */
export type Production = {
  voice: string
  speechModel: string
  imageModel: string
  artStyle: string
  captionStyle: string
}

/**
 * Rendering a short. The scenes are a snapshot of the script when the render
 * started, so what is made is exactly what was priced and paid for.
 */
export type RenderSettings = Production & {
  kind: "render"
  shortId: string
  title: string
  scenes: Scene[]
}

export type GenerationSettings = ScriptSettings | RenderSettings

/** A generation as the browser sees it. */
export type Job = {
  id: string
  /** Clerk id of the member who started it. */
  userId: string
  kind: GenerationKind
  credits: number
  createdAt: number
  status: "pending" | "completed" | "error"
  /** Permanent links to the stored results, set once the job has completed. */
  outputs: { url: string; contentType: string }[]
  error?: string
  /** While pending: the Trigger.dev run doing the work… */
  runId?: string
  /** …and a token that lets this browser read that run, and nothing else. */
  publicAccessToken?: string
}

/** Provider cost of a render in USD, from list prices. */
export function renderUsd(
  settings: Pick<RenderSettings, "scenes" | "speechModel" | "imageModel">
) {
  const speech = getSpeechModel(settings.speechModel)
  const image = getImageModel(settings.imageModel)
  if (!speech || !image) throw new Error("Unknown model.")
  return (
    narrationChars(settings.scenes) * speech.usdPerChar +
    settings.scenes.length * image.usdPerImage +
    RENDER_USD
  )
}

/**
 * Provider cost of a generation in USD, from list prices. Pinned to the
 * request, so it can be shown before generating and charged when it starts.
 */
export function estimateUsd(settings: GenerationSettings) {
  switch (settings.kind) {
    case "script":
      return SCRIPT_USD
    case "render":
      return renderUsd(settings)
  }
}

export function creditCost(settings: GenerationSettings) {
  return toCredits(estimateUsd(settings))
}

/** The line a generation gets in the credit ledger. */
export function describeGeneration(settings: GenerationSettings) {
  switch (settings.kind) {
    case "script":
      return `Script · ${settings.topic.slice(0, 60)}`
    case "render":
      return `Render · ${settings.title.slice(0, 60)}`
  }
}

/** The Trigger.dev task that runs each kind of generation. */
export const TASK_IDS = {
  script: "write-script",
  render: "render-short",
} as const satisfies Record<GenerationKind, string>
