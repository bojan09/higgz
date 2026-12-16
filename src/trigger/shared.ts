import { AbortTaskRunError, metadata } from "@trigger.dev/sdk"
import { log } from "./log"
import { and, eq, isNull } from "drizzle-orm"

import { getDb, schema } from "@/lib/db"
import type { GenerationRow, StoredOutput } from "@/lib/db/schema"
import { failGeneration } from "@/lib/generations"
import { deleteObject, outputKey, putObject } from "@/lib/storage"

/** Every generation task is triggered with just the row to work on. */
export type GenerationPayload = { generationId: string }

export async function loadGeneration(id: string) {
  const [row] = await getDb()
    .select()
    .from(schema.generations)
    .where(eq(schema.generations.id, id))

  // The member removed it before the run started. Stopping here fails the
  // run, which refunds a row that was kept and does nothing for one that was not.
  if (!row || row.removedAt) {
    throw new AbortTaskRunError("The generation was removed.")
  }
  return row
}

/** Tells the browser, through run metadata, which step the run is on. */
export function reportStep(step: string) {
  metadata.set("step", step)
}

/** Shared `onFailure`: record the error and give the credits back. */
export async function settleFailure({
  payload,
  error,
}: {
  payload: GenerationPayload
  error: unknown
}) {
  await failGeneration(
    payload.generationId,
    error instanceof Error ? error.message : "The generation failed."
  )
}

export type GeneratedFile = { body: Uint8Array; contentType: string }

/**
 * Copies the results into the bucket and marks the generation completed. The
 * generation is already paid for by now, so each upload tries a few times.
 */
export async function completeGeneration(row: GenerationRow, files: GeneratedFile[]) {
  const outputs: StoredOutput[] = files.map((file, index) => ({
    key: outputKey(row.orgId, row.id, index, file.contentType),
    contentType: file.contentType,
  }))
  // Nothing points at the files until the row does, so they are removed here
  // whenever the row will not: a failed batch, or a removed generation.
  const discard = () =>
    Promise.all(
      outputs.map((output) =>
        deleteObject(output.key).catch((error) =>
          log.error("Failed to delete a stored result", { key: output.key, error })
        )
      )
    )

  try {
    for (const [index, file] of files.entries()) {
      for (let attempt = 1; ; attempt++) {
        try {
          await putObject(outputs[index].key, file.body, file.contentType)
          break
        } catch (error) {
          if (attempt === 3) throw error
          log.warn("Storing a result failed, retrying", { error, attempt })
          await new Promise((resolve) => setTimeout(resolve, attempt * 2000))
        }
      }
    }
  } catch (error) {
    await discard()
    throw error
  }

  const db = getDb()
  const updated = await db
    .update(schema.generations)
    .set({ status: "completed", outputs, completedAt: new Date() })
    .where(
      and(eq(schema.generations.id, row.id), isNull(schema.generations.removedAt))
    )
    .returning({ id: schema.generations.id })

  // The member removed the generation while it was running: drop the result
  // and the row that was kept for the run.
  if (updated.length === 0) {
    await discard()
    await db.delete(schema.generations).where(eq(schema.generations.id, row.id))
  }

  return { generationId: row.id, outputs: outputs.length }
}

/** Runs `fn` over `items`, at most `limit` at a time, keeping their order. */
export async function mapLimit<T, R>(
  items: readonly T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>
) {
  const results = new Array<R>(items.length)
  let next = 0
  const worker = async () => {
    while (next < items.length) {
      const index = next++
      results[index] = await fn(items[index], index)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return results
}

/**
 * Tries a provider call twice. Used for one image or one line of speech: a
 * single flaky call should not fail, and refund, the whole short.
 */
export async function twice<T>(what: string, fn: () => Promise<T>) {
  try {
    return await fn()
  } catch (error) {
    log.warn(`${what} failed, retrying once`, { error })
    await new Promise((resolve) => setTimeout(resolve, 1500))
    return fn()
  }
}
