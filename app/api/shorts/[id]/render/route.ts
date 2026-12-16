import { eq } from "drizzle-orm"

import { schema } from "@/lib/db"
import { requireMember } from "@/lib/server/session"
import { lockIdleShort, productionOf } from "@/lib/server/shorts"
import { RequestError, errorResponse, startGeneration } from "@/lib/server/start-generation"

/** Renders the short from its script as it stands now. */
export async function POST(_request: Request, { params }: RouteContext<"/api/shorts/[id]/render">) {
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
        if (!short.script) throw new RequestError(409, "Write the script first.")
        return {
          kind: "render",
          shortId: short.id,
          title: short.script.title,
          scenes: short.script.scenes,
          ...productionOf(short),
        }
      },
      attach: async (tx, row) => {
        await tx
          .update(schema.shorts)
          .set({ renderGenerationId: row.id, updatedAt: new Date() })
          .where(eq(schema.shorts.id, id))
      },
    })
    return Response.json({ job })
  } catch (error) {
    return errorResponse(error, "Could not start the render.")
  }
}
