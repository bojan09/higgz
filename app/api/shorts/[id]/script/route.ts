import { eq } from "drizzle-orm"

import { schema } from "@/lib/db"
import { requireMember } from "@/lib/server/session"
import { lockIdleShort } from "@/lib/server/shorts"
import { errorResponse, startGeneration } from "@/lib/server/start-generation"

/** Writes the script again from the topic, replacing the current one. */
export async function POST(_request: Request, { params }: RouteContext<"/api/shorts/[id]/script">) {
  const member = await requireMember()
  if (member.error) return member.error
  const { orgId, userId } = member
  const { id } = await params

  try {
    const job = await startGeneration({
      orgId,
      userId,
      prepare: async (tx) => {
        const short = await lockIdleShort(tx, orgId, id)
        return {
          kind: "script",
          shortId: short.id,
          topic: short.topic,
          angle: short.angle,
          seconds: short.seconds,
        }
      },
      attach: async (tx, row) => {
        await tx
          .update(schema.shorts)
          .set({ scriptGenerationId: row.id, updatedAt: new Date() })
          .where(eq(schema.shorts.id, id))
      },
    })
    return Response.json({ job })
  } catch (error) {
    return errorResponse(error, "Could not start writing the script.")
  }
}
