import { z } from "zod"

import { getImageModel, getSpeechModel, getVoice } from "@/lib/catalog"
import { scriptSchema } from "@/lib/shorts/script"
import { SHORT_LENGTHS, getArtStyle, getCaptionStyle } from "@/lib/shorts/styles"

/** Request bodies, validated before anything is charged or stored. */

const known = (find: (id: string) => unknown, what: string) =>
  z.string().refine((id) => Boolean(find(id)), `Unknown ${what}.`)

export const productionSchema = z.object({
  voice: known(getVoice, "voice"),
  speechModel: known(getSpeechModel, "speech model"),
  imageModel: known(getImageModel, "image model"),
  artStyle: known(getArtStyle, "art style"),
  captionStyle: known(getCaptionStyle, "caption style"),
})

export const createShortSchema = productionSchema.extend({
  topic: z.string().trim().min(3, "Describe the topic.").max(200),
  angle: z.string().trim().max(300).default(""),
  seconds: z.number().refine(
    (seconds) => (SHORT_LENGTHS as readonly number[]).includes(seconds),
    "Unsupported length."
  ),
})

export const updateShortSchema = productionSchema.partial().extend({
  script: scriptSchema.optional(),
})

export const channelStyleSchema = productionSchema.extend({
  name: z.string().trim().min(1, "Name the style.").max(60),
})

/** The first problem with a body, as a sentence for the member. */
export function firstIssue(error: z.ZodError) {
  const issue = error.issues[0]
  return issue?.message ?? "Invalid request."
}
