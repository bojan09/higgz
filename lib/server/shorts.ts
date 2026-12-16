import { and, eq, inArray } from "drizzle-orm"

import { getDb, schema } from "@/lib/db"
import type { ShortRow } from "@/lib/db/schema"
import { loadJobs } from "@/lib/generations"
import type { Production } from "@/lib/generation"
import { RequestError, type Tx } from "@/lib/server/start-generation"
import { shortStatus, type ShortView } from "@/lib/shorts/view"

export function productionOf(row: Production): Production {
  return {
    voice: row.voice,
    speechModel: row.speechModel,
    imageModel: row.imageModel,
    artStyle: row.artStyle,
    captionStyle: row.captionStyle,
  }
}

/** Shapes shorts for the browser, settling any run that has ended. */
export async function toShortViews(orgId: string, rows: readonly ShortRow[]) {
  const jobs = await loadJobs(
    orgId,
    rows.flatMap((row) => [row.scriptGenerationId, row.renderGenerationId])
  )
  return rows.map((row): ShortView => {
    const scriptJob = row.scriptGenerationId ? jobs.get(row.scriptGenerationId) : undefined
    const renderJob = row.renderGenerationId ? jobs.get(row.renderGenerationId) : undefined
    return {
      id: row.id,
      topic: row.topic,
      angle: row.angle,
      seconds: row.seconds,
      production: productionOf(row),
      script: row.script,
      status: shortStatus(row.script, scriptJob, renderJob),
      scriptJob,
      renderJob,
      createdAt: row.createdAt.getTime(),
      updatedAt: row.updatedAt.getTime(),
    }
  })
}

/** One of the organization's shorts, or undefined. */
export async function findShort(orgId: string, id: string) {
  const [row] = await getDb()
    .select()
    .from(schema.shorts)
    .where(and(eq(schema.shorts.id, id), eq(schema.shorts.orgId, orgId)))
    // An id that is not a uuid matches nothing.
    .catch(() => [])
  return row as ShortRow | undefined
}

/**
 * Locks one of the organization's shorts for the rest of `tx` and refuses
 * while a script or render run for it is pending. The lock comes first, so
 * the check sees any run another request committed while this one waited.
 */
export async function lockIdleShort(tx: Tx, orgId: string, id: string) {
  const [row] = await tx
    .select()
    .from(schema.shorts)
    .where(and(eq(schema.shorts.id, id), eq(schema.shorts.orgId, orgId)))
    .for("update")
    .catch(() => [])
  if (!row) throw new RequestError(404, "Short not found.")

  const runs = [row.scriptGenerationId, row.renderGenerationId].filter(
    (runId): runId is string => Boolean(runId)
  )
  if (runs.length > 0) {
    const pending = await tx
      .select({ id: schema.generations.id })
      .from(schema.generations)
      .where(
        and(
          inArray(schema.generations.id, runs),
          eq(schema.generations.status, "pending")
        )
      )
    if (pending.length > 0) {
      throw new RequestError(409, "Wait for the current run to finish.")
    }
  }
  return row
}
