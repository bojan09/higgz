import { eq } from "drizzle-orm"

import { InsufficientCreditsError, charge, refund } from "@/lib/credits"
import { getDb, schema } from "@/lib/db"
import type { GenerationRow } from "@/lib/db/schema"
import {
  creditCost,
  describeGeneration,
  type GenerationSettings,
  type Job,
} from "@/lib/generation"
import { dispatch, saveRunId, toJob } from "@/lib/generations"

type Db = ReturnType<typeof getDb>
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0]

/** A refusal with a status and a message the member can read. */
export class RequestError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string
  ) {
    super(message)
  }
}

export function errorResponse(error: unknown, fallback: string) {
  if (error instanceof RequestError) {
    return Response.json(
      { error: error.message, code: error.code },
      { status: error.status }
    )
  }
  console.error(fallback, error)
  return Response.json({ error: fallback }, { status: 500 })
}

/**
 * Charges the organization, records a generation and hands it to its task.
 *
 * In one transaction: `prepare` decides what to generate (and may refuse with
 * a RequestError), the generation is recorded and charged, and `attach` links
 * it to what it belongs to. If any step fails, nothing is charged. If the
 * handover to Trigger.dev fails, the charge is refunded, the generation
 * removed and `undo` runs, together.
 */
export async function startGeneration({
  orgId,
  userId,
  prepare,
  attach,
  undo,
}: {
  orgId: string
  userId: string
  prepare: (tx: Tx) => Promise<GenerationSettings>
  attach: (tx: Tx, row: GenerationRow) => Promise<void>
  undo?: (tx: Tx) => Promise<void>
}): Promise<Job> {
  const db = getDb()

  let created: GenerationRow
  try {
    created = await db.transaction(async (tx) => {
      const settings = await prepare(tx)
      const credits = creditCost(settings)
      const [row] = await tx
        .insert(schema.generations)
        .values({ orgId, userId, kind: settings.kind, settings, credits })
        .returning()
      await attach(tx, row)
      await charge(tx, {
        orgId,
        userId,
        generationId: row.id,
        credits,
        description: describeGeneration(settings),
      })
      return row
    })
  } catch (error) {
    if (error instanceof InsufficientCreditsError) {
      throw new RequestError(402, error.message, "insufficient_credits")
    }
    throw error
  }

  let runId
  try {
    runId = await dispatch(created)
  } catch (error) {
    console.error("Failed to start generation", error)
    // Nothing is running for this row. If the handover did go through after
    // all, its run finds no row and stops.
    await db
      .transaction(async (tx) => {
        await refund(created, tx)
        await tx
          .delete(schema.generations)
          .where(eq(schema.generations.id, created.id))
        await undo?.(tx)
      })
      .catch((error) => console.error("Failed to undo generation", error))
    throw new RequestError(
      502,
      "Could not start the generation. You were not charged."
    )
  }

  // The run exists from here on: the task settles the generation when it ends.
  await saveRunId(created.id, runId)
  return toJob({ ...created, runId }).catch((error) => {
    console.error("Failed to create a run token", error)
    return toJob(created)
  })
}
