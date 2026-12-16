import { and, eq, ne, sql } from "drizzle-orm"

import { getDb, schema } from "@/lib/db"
import { deleteOutputs } from "@/lib/generations"
import { requireMember } from "@/lib/server/session"
import { findShort, lockIdleShort, toShortViews } from "@/lib/server/shorts"
import { errorResponse } from "@/lib/server/start-generation"
import { firstIssue, updateShortSchema } from "@/lib/shorts/input"
import { normalizeScript } from "@/lib/shorts/script"

export async function GET(_request: Request, { params }: RouteContext<"/api/shorts/[id]">) {
  const member = await requireMember()
  if (member.error) return member.error

  const row = await findShort(member.orgId, (await params).id)
  if (!row) return Response.json({ error: "Short not found." }, { status: 404 })

  const [short] = await toShortViews(member.orgId, [row])
  return Response.json({ short })
}

/** Saves edits to the script or the production settings. */
export async function PATCH(request: Request, { params }: RouteContext<"/api/shorts/[id]">) {
  const member = await requireMember()
  if (member.error) return member.error
  const { id } = await params

  const parsed = updateShortSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return Response.json({ error: firstIssue(parsed.error) }, { status: 400 })
  }
  const { script, ...production } = parsed.data

  try {
    await getDb().transaction(async (tx) => {
      // A pending run is working from the current state; edits wait for it.
      const row = await lockIdleShort(tx, member.orgId, id)
      await tx
        .update(schema.shorts)
        .set({
          ...production,
          ...(script ? { script: normalizeScript(script) } : {}),
          updatedAt: new Date(),
        })
        .where(eq(schema.shorts.id, row.id))
    })
  } catch (error) {
    return errorResponse(error, "Could not save the short.")
  }

  const row = await findShort(member.orgId, id)
  const [short] = await toShortViews(member.orgId, [row!])
  return Response.json({ short })
}

/** Deletes a short, its finished runs and their files. Refused while a run is pending. */
export async function DELETE(_request: Request, { params }: RouteContext<"/api/shorts/[id]">) {
  const member = await requireMember()
  if (member.error) return member.error
  const { id } = await params

  try {
    const removed = await getDb().transaction(async (tx) => {
      const row = await lockIdleShort(tx, member.orgId, id)
      await tx.delete(schema.shorts).where(eq(schema.shorts.id, row.id))
      // Every run this short ever had, not only the latest two.
      return tx
        .delete(schema.generations)
        .where(
          and(
            eq(schema.generations.orgId, member.orgId),
            ne(schema.generations.status, "pending"),
            sql`${schema.generations.settings}->>'shortId' = ${row.id}`
          )
        )
        .returning({ outputs: schema.generations.outputs })
    })
    await Promise.all(removed.map(deleteOutputs))
  } catch (error) {
    return errorResponse(error, "Could not delete the short.")
  }

  return new Response(null, { status: 204 })
}
