import { describe, expect, it } from "vitest"

import {
  SCRIPT_LIMITS,
  estimateSeconds,
  normalizeScript,
  scriptSchema,
  scriptTarget,
  type Script,
} from "@/lib/shorts/script"

const scene = (narration: string) => ({ narration, visual: "A red fox in snow" })

const valid: Script = {
  title: "Why octopuses have three hearts",
  description: "Two pump blood to the gills, one to the body.",
  hashtags: ["science", "octopus"],
  scenes: [scene("Octopuses have three hearts."), scene("Two serve the gills."), scene("One serves the body.")],
}

describe("scriptSchema", () => {
  it("accepts a valid script", () => {
    expect(scriptSchema.safeParse(valid).success).toBe(true)
  })

  it("rejects too few or too many scenes", () => {
    expect(scriptSchema.safeParse({ ...valid, scenes: valid.scenes.slice(0, 2) }).success).toBe(false)
    const many = Array.from({ length: SCRIPT_LIMITS.maxScenes + 1 }, () => scene("Hi."))
    expect(scriptSchema.safeParse({ ...valid, scenes: many }).success).toBe(false)
  })

  it("rejects empty narration after trimming", () => {
    expect(scriptSchema.safeParse({ ...valid, scenes: [scene("   "), ...valid.scenes] }).success).toBe(false)
  })

  it("caps total narration so a render's cost is bounded", () => {
    const long = "word ".repeat(60).trim() // 299 chars
    const scenes = Array.from({ length: 6 }, () => scene(long))
    expect(scriptSchema.safeParse({ ...valid, scenes }).success).toBe(false)
  })
})

describe("normalizeScript", () => {
  it("strips # and spaces and removes duplicate hashtags", () => {
    const result = normalizeScript({ ...valid, hashtags: ["#science", "deep sea", "science", "##"] })
    expect(result.hashtags).toEqual(["science", "deepsea"])
  })
})

describe("scriptTarget", () => {
  it("scales words and scenes with length", () => {
    expect(scriptTarget(30)).toEqual({ words: 78, scenes: 5 })
    expect(scriptTarget(60)).toEqual({ words: 156, scenes: 10 })
  })

  it("keeps scene count inside the limits", () => {
    expect(scriptTarget(5).scenes).toBe(SCRIPT_LIMITS.minScenes)
    expect(scriptTarget(600).scenes).toBe(SCRIPT_LIMITS.maxScenes)
  })
})

describe("estimateSeconds", () => {
  it("reads narration at the configured pace", () => {
    const words = Array.from({ length: 26 }, () => "word").join(" ")
    expect(estimateSeconds([{ narration: words }])).toBe(10)
  })
})

describe("structured output", () => {
  it("converts to the JSON schema the model is given", async () => {
    const { asSchema } = await import("ai")
    const json = (await asSchema(scriptSchema).jsonSchema) as {
      properties: Record<string, unknown>
      required: string[]
    }
    expect(Object.keys(json.properties)).toEqual(["title", "description", "hashtags", "scenes"])
    expect(json.required).toContain("scenes")
  })
})
