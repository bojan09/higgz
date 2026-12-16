import { execFileSync } from "node:child_process"
import { copyFileSync, mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { afterAll, describe, expect, it } from "vitest"

import { composeShort, probeDuration } from "@/lib/shorts/media"
import { getCaptionStyle } from "@/lib/shorts/styles"

function hasFfmpeg() {
  try {
    execFileSync("ffmpeg", ["-version"], { stdio: "ignore" })
    return true
  } catch {
    return false
  }
}

const workDir = mkdtempSync(path.join(tmpdir(), "higgz-smoke-"))
afterAll(() => rmSync(workDir, { recursive: true, force: true }))

/** A still in the shape image models return (not 9:16), and a spoken-length tone. */
function fixture(index: number, seconds: number) {
  const image = path.join(workDir, `scene-${index}.png`)
  const audio = path.join(workDir, `scene-${index}.mp3`)
  const colors = ["teal", "orange", "purple"]
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", `color=c=${colors[index]}:s=768x1344`, "-frames:v", "1", image])
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", `sine=frequency=${300 + index * 100}:duration=${seconds}`, "-c:a", "libmp3lame", audio])
  return { image, audio }
}

describe.skipIf(!hasFfmpeg())("render smoke test", () => {
  it("renders a vertical MP4 with sound as long as the scenes", async () => {
    const lines = ["Octopuses have three hearts.", "Two pump blood to the gills,", "and one keeps the body going."]
    const scenes = lines.map((narration, index) => ({ ...fixture(index, 1.5 + index * 0.5), narration }))

    const { output, seconds } = await composeShort({
      scenes,
      captionStyle: getCaptionStyle("bold")!,
      workDir,
    })

    const probe = JSON.parse(
      execFileSync("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", output]).toString()
    )
    const video = probe.streams.find((stream: { codec_type: string }) => stream.codec_type === "video")
    const audio = probe.streams.find((stream: { codec_type: string }) => stream.codec_type === "audio")

    expect(video).toMatchObject({ codec_name: "h264", width: 1080, height: 1920 })
    expect(audio).toMatchObject({ codec_name: "aac" })
    expect(Math.abs((await probeDuration(output)) - seconds)).toBeLessThan(0.2)

    // SMOKE_OUT=/some/file.mp4 keeps the render for a look.
    if (process.env.SMOKE_OUT) copyFileSync(output, process.env.SMOKE_OUT)
  })
})
