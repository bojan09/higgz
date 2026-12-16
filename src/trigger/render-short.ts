import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"

import { generateImage, generateSpeech } from "ai"
import { AbortTaskRunError, task } from "@trigger.dev/sdk"

import { extensionFor } from "@/lib/storage"
import { composeShort } from "@/lib/shorts/media"
import { getArtStyle, getCaptionStyle } from "@/lib/shorts/styles"
import {
  completeGeneration,
  loadGeneration,
  mapLimit,
  reportStep,
  settleFailure,
  twice,
  type GenerationPayload,
} from "@/src/trigger/shared"
import { log } from "./log"

/** Provider calls in flight at once, per kind. */
const CONCURRENCY = 4

/** What every scene image is told on top of its own visual and the style. */
const IMAGE_RULES =
  "Vertical 9:16 composition with the subject centred and room at the bottom third. No text, letters, numbers, captions, logos or watermarks."

/**
 * Renders a short from its script snapshot: one image and one line of
 * voiceover per scene, then ffmpeg composes the captioned vertical video.
 */
export const renderShortTask = task({
  id: "render-short",
  // A retry would pay for every image and line of speech again.
  retry: { maxAttempts: 1 },
  // ffmpeg encodes 1080x1920: 2 vCPU keeps a 60 s short to about a minute.
  machine: "medium-2x",
  maxDuration: 1200,
  onFailure: settleFailure,
  run: async ({ generationId }: GenerationPayload) => {
    const row = await loadGeneration(generationId)
    const settings = row.settings
    if (settings.kind !== "render") {
      throw new AbortTaskRunError("Not a render.")
    }
    const artStyle = getArtStyle(settings.artStyle)
    const captionStyle = getCaptionStyle(settings.captionStyle)
    if (!artStyle || !captionStyle) {
      throw new AbortTaskRunError("Unknown style.")
    }

    const workDir = await mkdtemp(path.join(tmpdir(), "higgz-"))
    try {
      reportStep("Drawing scenes and recording the voiceover")
      const [images, audios] = await Promise.all([
        mapLimit(settings.scenes, CONCURRENCY, (scene, index) =>
          twice(`Image ${index + 1}`, async () => {
            const { image } = await generateImage({
              model: settings.imageModel,
              prompt: `${scene.visual} ${artStyle.prompt} ${IMAGE_RULES}`,
              aspectRatio: "9:16",
            })
            const file = path.join(workDir, `image-${index}.${extensionFor(image.mediaType)}`)
            await writeFile(file, image.uint8Array)
            return { file, contentType: image.mediaType }
          })
        ),
        mapLimit(settings.scenes, CONCURRENCY, (scene, index) =>
          twice(`Speech ${index + 1}`, async () => {
            const { audio } = await generateSpeech({
              model: settings.speechModel,
              text: scene.narration,
              voice: settings.voice,
            })
            const file = path.join(workDir, `speech-${index}.${extensionFor(audio.mediaType)}`)
            await writeFile(file, audio.uint8Array)
            return file
          })
        ),
      ])

      reportStep("Rendering the video")
      const { output, seconds } = await composeShort({
        scenes: settings.scenes.map((scene, index) => ({
          image: images[index].file,
          audio: audios[index],
          narration: scene.narration,
        })),
        captionStyle,
        workDir,
      })
      log.info("Short rendered", { seconds, scenes: settings.scenes.length })

      reportStep("Saving")
      return await completeGeneration(row, [
        { body: new Uint8Array(await readFile(output)), contentType: "video/mp4" },
        // The hook scene doubles as the thumbnail.
        {
          body: new Uint8Array(await readFile(images[0].file)),
          contentType: images[0].contentType,
        },
      ])
    } finally {
      await rm(workDir, { recursive: true, force: true }).catch((error) =>
        log.warn("Could not clean up the render folder", { error })
      )
    }
  },
})
