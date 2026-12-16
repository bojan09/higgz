import { describe, expect, it } from "vitest"

import { chunkWords, escapeAssText, formatAssTime, timeCaptions, toAss } from "@/lib/shorts/captions"
import { getCaptionStyle } from "@/lib/shorts/styles"

describe("chunkWords", () => {
  it("groups at most three words", () => {
    expect(chunkWords("one two three four five")).toEqual(["one two three", "four five"])
  })

  it("breaks after phrase punctuation", () => {
    expect(chunkWords("Wait, octopuses have three hearts.")).toEqual(["Wait,", "octopuses have", "three hearts."])
  })

  it("keeps chunks short even with long words", () => {
    const chunks = chunkWords("extraordinarily unbelievable phenomena exist")
    expect(chunks.every((chunk) => chunk.length <= 18 || !chunk.includes(" "))).toBe(true)
  })

  it("returns nothing for blank text", () => {
    expect(chunkWords("   ")).toEqual([])
  })
})

describe("timeCaptions", () => {
  it("covers each scene's speech exactly, in order, without overlap", () => {
    const cues = timeCaptions([
      { narration: "one two three four five six", start: 0, speech: 3 },
      { narration: "seven eight", start: 3.5, speech: 1 },
    ])
    expect(cues[0].start).toBe(0)
    expect(cues.filter((cue) => cue.start < 3.5).at(-1)!.end).toBe(3)
    expect(cues.at(-1)).toEqual({ start: 3.5, end: 4.5, text: "seven eight" })
    for (let i = 1; i < cues.length; i++) {
      expect(cues[i].start).toBeGreaterThanOrEqual(cues[i - 1].end)
    }
  })

  it("skips scenes with no speech", () => {
    expect(timeCaptions([{ narration: "hello", start: 0, speech: 0 }])).toEqual([])
  })
})

describe("ASS output", () => {
  it("formats timestamps", () => {
    expect(formatAssTime(0)).toBe("0:00:00.00")
    expect(formatAssTime(61.257)).toBe("0:01:01.26")
    expect(formatAssTime(3600)).toBe("1:00:00.00")
  })

  it("neutralises override tags and line breaks", () => {
    expect(escapeAssText("a {\\b1}b\nc")).toBe("a \\\\b1b c")
  })

  it("writes a style and one dialogue per cue, uppercased when the style says so", () => {
    const style = getCaptionStyle("bold")!
    const ass = toAss([{ start: 0, end: 1.5, text: "three hearts" }], style, { width: 1080, height: 1920 })
    expect(ass).toContain("PlayResY: 1920")
    expect(ass).toContain("Style: Caption,Anton,120,")
    expect(ass).toContain("Dialogue: 0,0:00:00.00,0:00:01.50,Caption,,0,0,0,,THREE HEARTS")
  })
})
