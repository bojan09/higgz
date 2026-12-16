/**
 * Every model Higgz calls, with what it costs.
 *
 * Prices come from the AI Gateway model list
 * (https://ai-gateway.vercel.sh/v1/models). They are the provider's list price
 * in USD; credits add our margin on top, see `toCredits`. This file is the
 * single source for both the price shown and the model called.
 */

/** What one credit sells for, in USD. Plans are priced close to this. */
export const CREDIT_USD = 0.01
/** Markup over provider cost. */
export const MARGIN = 1.3

/** Provider cost plus margin, in whole credits. Nothing is free. */
export function toCredits(usd: number) {
  return Math.max(1, Math.ceil((usd * MARGIN) / CREDIT_USD))
}

/** "1 credit", "1,250 credits". */
export function formatCredits(credits: number) {
  return `${credits.toLocaleString()} ${credits === 1 ? "credit" : "credits"}`
}

// --------------------------------------------------------------- script

/** Writes the script: a fast model that follows a JSON schema well. */
export const SCRIPT_MODEL = "google/gemini-3.8-flash"
/** A generous ceiling on one script call, input and output tokens included. */
export const SCRIPT_USD = 0.005

// ---------------------------------------------------------------- image

export type ImageModel = {
  /** AI Gateway model string. */
  id: string
  name: string
  description: string
  usdPerImage: number
}

/** Text-to-image models that draw a 9:16 frame. */
export const IMAGE_MODELS: readonly ImageModel[] = [
  {
    id: "spacexai/grok-imagine-image",
    name: "Grok Imagine",
    description: "Fast and cheapest",
    usdPerImage: 0.02,
  },
  {
    id: "recraft/recraft-v4.1",
    name: "Recraft V4.1",
    description: "Strong illustration and design taste",
    usdPerImage: 0.035,
  },
  {
    id: "bytedance/seedream-4.5",
    name: "Seedream 4.5",
    description: "Most detailed, follows long prompts",
    usdPerImage: 0.04,
  },
]

export const DEFAULT_IMAGE_MODEL = IMAGE_MODELS[0].id

export function getImageModel(id: string) {
  return IMAGE_MODELS.find((model) => model.id === id)
}

// --------------------------------------------------------------- speech

export type SpeechModel = {
  id: string
  name: string
  description: string
  usdPerChar: number
}

export const SPEECH_MODELS: readonly SpeechModel[] = [
  {
    id: "elevenlabs/eleven-v4-turbo",
    name: "Eleven v4 Turbo",
    description: "Half the cost, nearly as natural",
    usdPerChar: 0.00004,
  },
  {
    id: "elevenlabs/eleven-v4",
    name: "Eleven v4",
    description: "The most expressive delivery",
    usdPerChar: 0.00008,
  },
]

export const DEFAULT_SPEECH_MODEL = SPEECH_MODELS[0].id

export function getSpeechModel(id: string) {
  return SPEECH_MODELS.find((model) => model.id === id)
}

export type Voice = {
  /** ElevenLabs voice id. */
  id: string
  name: string
  gender: "Female" | "Male"
  tone: string
}

export const VOICES: readonly Voice[] = [
  { id: "pNInz6obpgDQGcFmaJgB", name: "Adam", gender: "Male", tone: "Deep narrator" },
  { id: "21m00Tcm4TlvDq8ikWAM", name: "Rachel", gender: "Female", tone: "Calm narrator" },
  { id: "TxGEqnHWrfWFTfGW9XjX", name: "Josh", gender: "Male", tone: "Energetic" },
  { id: "EXAVITQu4vr4xnSDxMaL", name: "Bella", gender: "Female", tone: "Soft and warm" },
  { id: "ErXwobaYiN019PkySvjV", name: "Antoni", gender: "Male", tone: "Friendly" },
  { id: "MF3mGyEYCl7XYWbV6V6O", name: "Elli", gender: "Female", tone: "Bright and young" },
  { id: "VR6AewLTigWG4xSOukaG", name: "Arnold", gender: "Male", tone: "Gravelly" },
  { id: "AZnzlk1XvdvUeBnXmlld", name: "Domi", gender: "Female", tone: "Confident" },
]

export const DEFAULT_VOICE = VOICES[0].id

export function getVoice(id: string) {
  return VOICES.find((voice) => voice.id === id)
}

// --------------------------------------------------------------- render

/**
 * Compute for composing the video: a medium Trigger.dev machine for a couple
 * of minutes, rounded up.
 */
export const RENDER_USD = 0.02
