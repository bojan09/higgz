import { desc, eq } from "drizzle-orm"

import { getDb, schema } from "@/lib/db"
import { requireMember } from "@/lib/server/session"
import { toShortViews } from "@/lib/server/shorts"
import { errorResponse, startGeneration } from "@/lib/server/start-generation"
import { createShortSchema, firstIssue } from "@/lib/shorts/input"

/** The organization's shorts, newest first. */
export async function GET() {
  const member = await requireMember()
  if (member.error) return member.error

  const rows = await getDb()
    .select()
    .from(schema.shorts)
    .where(eq(schema.shorts.orgId, member.orgId))
    .orderBy(desc(schema.shorts.createdAt))
    .limit(60)

  return Response.json({ shorts: await toShortViews(member.orgId, rows) })
}

/** Creates a short and starts writing its script. */
export async function POST(request: Request) {
  const member = await requireMember()
  if (member.error) return member.error
  const { orgId, userId } = member

  const parsed = createShortSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return Response.json({ error: firstIssue(parsed.error) }, { status: 400 })
  }
  const input = parsed.data

  let shortId: string | undefined
  try {
    await startGeneration({
      orgId,
      userId,
      prepare: async (tx) => {
        const [short] = await tx
          .insert(schema.shorts)
          .values({ orgId, userId, ...input })
          .returning({ id: schema.shorts.id })
        shortId = short.id
        return {
          kind: "script",
          shortId: short.id,
          topic: input.topic,
          angle: input.angle,
          seconds: input.seconds,
        }
      },
      attach: async (tx, row) => {
        await tx
          .update(schema.shorts)
          .set({ scriptGenerationId: row.id })
          .where(eq(schema.shorts.id, shortId!))
      },
      // A short whose first script never started has nothing in it.
      undo: async (tx) => {
        await tx.delete(schema.shorts).where(eq(schema.shorts.id, shortId!))
      },
    })
  } catch (error) {
    return errorResponse(error, "Could not start writing the script.")
  }

  return Response.json({ id: shortId }, { status: 201 })
}
