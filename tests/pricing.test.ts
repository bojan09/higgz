import { describe, expect, it } from "vitest"

import { DEFAULT_IMAGE_MODEL, DEFAULT_SPEECH_MODEL, RENDER_USD, getImageModel, getSpeechModel, toCredits } from "@/lib/catalog"
import { creditCost, renderUsd } from "@/lib/generation"

const scenes = Array.from({ length: 10 }, () => ({ narration: "x".repeat(90), visual: "v" }))

describe("pricing", () => {
  it("charges a script one credit", () => {
    expect(creditCost({ kind: "script", shortId: "s", topic: "t", angle: "", seconds: 60 })).toBe(1)
  })

  it("prices a render from speech characters, images and compute", () => {
    const usd = renderUsd({ scenes, speechModel: DEFAULT_SPEECH_MODEL, imageModel: DEFAULT_IMAGE_MODEL })
    const expected =
      900 * getSpeechModel(DEFAULT_SPEECH_MODEL)!.usdPerChar +
      10 * getImageModel(DEFAULT_IMAGE_MODEL)!.usdPerImage +
      RENDER_USD
    expect(usd).toBeCloseTo(expected, 6)
    // A typical 60 s short stays well under a dollar in credits.
    expect(toCredits(usd)).toBeLessThan(100)
  })

  it("refuses unknown models instead of pricing them at zero", () => {
    expect(() => renderUsd({ scenes, speechModel: "nope", imageModel: DEFAULT_IMAGE_MODEL })).toThrow()
  })
})
