import { describe, expect, it } from "vitest"

import {
  FPS,
  MIN_SCENE_SECONDS,
  SCENE_PAD_SECONDS,
  buildRenderArgs,
  filterPath,
  sceneTimeline,
  totalSeconds,
} from "@/lib/shorts/compose"

describe("sceneTimeline", () => {
  it("lays scenes end to end with a pad after each line", () => {
    const timeline = sceneTimeline([2, 3])
    expect(timeline[0]).toEqual({ start: 0, duration: 2 + SCENE_PAD_SECONDS, speech: 2 })
    expect(timeline[1].start).toBe(2 + SCENE_PAD_SECONDS)
    expect(totalSeconds(timeline)).toBe(5 + 2 * SCENE_PAD_SECONDS)
  })

  it("holds very short lines on screen for a minimum time", () => {
    expect(sceneTimeline([0.2])[0].duration).toBe(MIN_SCENE_SECONDS)
  })
})

describe("filterPath", () => {
  it("accepts plain paths and refuses ones that could break the filter graph", () => {
    expect(filterPath("/tmp/higgz-abc/captions.ass")).toBe("/tmp/higgz-abc/captions.ass")
    expect(() => filterPath("/tmp/a:b.ass")).toThrow()
    expect(() => filterPath("/tmp/it's.ass")).toThrow()
  })
})

describe("buildRenderArgs", () => {
  const input = {
    images: ["/w/0.png", "/w/1.png"],
    audios: ["/w/0.mp3", "/w/1.mp3"],
    timeline: sceneTimeline([2, 1]),
    subtitles: "/w/captions.ass",
    fontsDir: "/app/assets/fonts",
    output: "/w/out.mp4",
  }

  it("takes images then audios as inputs and maps the joined streams", () => {
    const args = buildRenderArgs(input)
    const inputs = args.flatMap((arg, i) => (arg === "-i" ? [args[i + 1]] : []))
    expect(inputs).toEqual([...input.images, ...input.audios])
    expect(args).toContain("[vout]")
    expect(args.at(-1)).toBe("/w/out.mp4")
  })

  it("renders each scene for its slot and joins them in order", () => {
    const graph = buildRenderArgs(input)[buildRenderArgs(input).indexOf("-filter_complex") + 1]
    const frames0 = Math.round(input.timeline[0].duration * FPS)
    expect(graph).toContain(`[0:v]`)
    expect(graph).toContain(`d=${frames0}:s=1080x1920`)
    expect(graph).toContain(`[2:a]`)
    expect(graph).toContain("[v0][a0][v1][a1]concat=n=2:v=1:a=1[vc][ac]")
    expect(graph).toContain("subtitles=filename=/w/captions.ass:fontsdir=/app/assets/fonts")
  })

  it("refuses mismatched scene inputs", () => {
    expect(() => buildRenderArgs({ ...input, audios: ["/w/0.mp3"] })).toThrow()
    expect(() => buildRenderArgs({ ...input, images: [], audios: [], timeline: [] })).toThrow()
  })
})
