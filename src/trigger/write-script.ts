import { Output, generateText } from "ai"
import { AbortTaskRunError, task } from "@trigger.dev/sdk"
import { and, eq } from "drizzle-orm"

import { SCRIPT_MODEL } from "@/lib/catalog"
import { getDb, schema } from "@/lib/db"
import {
  normalizeScript,
  scriptInstructions,
  scriptPrompt,
  scriptSchema,
} from "@/lib/shorts/script"
import {
  completeGeneration,
  loadGeneration,
  reportStep,
  settleFailure,
  type GenerationPayload,
} from "@/src/trigger/shared"
import { log } from "./log"

/**
 * Writes a short's script: hook-first scenes, each with its narration and the
 * image to show, plus a title, description and hashtags for posting.
 */
export const writeScriptTask = task({
  id: "write-script",
  // A retry would bill the model twice for one paid script.
  retry: { maxAttempts: 1 },
  maxDuration: 300,
  onFailure: settleFailure,
  run: async ({ generationId }: GenerationPayload) => {
    const row = await loadGeneration(generationId)
    const settings = row.settings
    if (settings.kind !== "script") {
      throw new AbortTaskRunError("Not a script.")
    }

    reportStep("Writing the script")
    const { output } = await generateText({
      model: SCRIPT_MODEL,
      instructions: scriptInstructions(settings.seconds),
      prompt: scriptPrompt(settings.topic, settings.angle),
      output: Output.object({ schema: scriptSchema, name: "short_script" }),
    })
    const script = normalizeScript(output)
    log.info("Script written", { scenes: script.scenes.length })

    // Only the short this run was started for, and only while it is still
    // this short's latest script run, takes the result.
    const updated = await getDb()
      .update(schema.shorts)
      .set({ script, updatedAt: new Date() })
      .where(
        and(
          eq(schema.shorts.id, settings.shortId),
          eq(schema.shorts.orgId, row.orgId),
          eq(schema.shorts.scriptGenerationId, row.id)
        )
      )
      .returning({ id: schema.shorts.id })
    if (updated.length === 0) {
      throw new AbortTaskRunError("The short was deleted.")
    }

    return completeGeneration(row, [])
  },
})
