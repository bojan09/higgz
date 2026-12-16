import { execFile } from "node:child_process"
import { writeFile } from "node:fs/promises"
import path from "node:path"
import { promisify } from "node:util"

import { timeCaptions, toAss } from "@/lib/shorts/captions"
import { FRAME, buildRenderArgs, sceneTimeline, totalSeconds } from "@/lib/shorts/compose"
import type { CaptionStyle } from "@/lib/shorts/styles"

const run = promisify(execFile)

/** Set by the Trigger.dev ffmpeg build extension; plain names work locally. */
const ffmpegPath = () => process.env.FFMPEG_PATH || "ffmpeg"
const ffprobePath = () => process.env.FFPROBE_PATH || "ffprobe"

/** Where the caption fonts are: copied next to the build by `additionalFiles`. */
export function fontsDir() {
  return path.join(process.cwd(), "assets/fonts")
}

/** A media file's length in seconds. */
export async function probeDuration(file: string) {
  const { stdout } = await run(ffprobePath(), [
    "-v",
    "error",
    "-show_entries",
    "format=duration",
    "-of",
    "default=noprint_wrappers=1:nokey=1",
    file,
  ])
  const seconds = Number(stdout.trim())
  if (!Number.isFinite(seconds) || seconds <= 0) {
    throw new Error(`Could not read the length of ${path.basename(file)}.`)
  }
  return seconds
}

export type ComposeScene = { image: string; audio: string; narration: string }

/**
 * Composes the short from files already on disk: times the scenes from their
 * voiceovers, writes the captions and renders the MP4 in one ffmpeg pass.
 */
export async function composeShort({
  scenes,
  captionStyle,
  workDir,
}: {
  scenes: readonly ComposeScene[]
  captionStyle: CaptionStyle
  workDir: string
}) {
  const speech = await Promise.all(scenes.map((scene) => probeDuration(scene.audio)))
  const timeline = sceneTimeline(speech)

  const cues = timeCaptions(
    timeline.map((slot, index) => ({
      narration: scenes[index].narration,
      start: slot.start,
      speech: slot.speech,
    }))
  )
  const subtitles = path.join(workDir, "captions.ass")
  await writeFile(subtitles, toAss(cues, captionStyle, FRAME), "utf8")

  const output = path.join(workDir, "short.mp4")
  try {
    await run(
      ffmpegPath(),
      buildRenderArgs({
        images: scenes.map((scene) => scene.image),
        audios: scenes.map((scene) => scene.audio),
        timeline,
        subtitles,
        fontsDir: fontsDir(),
        output,
      }),
      { maxBuffer: 16 * 1024 * 1024 }
    )
  } catch (error) {
    const stderr = (error as { stderr?: string }).stderr?.trim()
    throw new Error(`Rendering the video failed${stderr ? `: ${stderr.slice(-800)}` : "."}`)
  }

  return { output, seconds: totalSeconds(timeline) }
}
