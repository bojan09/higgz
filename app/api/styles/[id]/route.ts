import { and, eq } from "drizzle-orm"

import { getDb, schema } from "@/lib/db"
import { requireMember } from "@/lib/server/session"

export async function DELETE(_request: Request, { params }: RouteContext<"/api/styles/[id]">) {
  const member = await requireMember()
  if (member.error) return member.error
  const { id } = await params

  await getDb()
    .delete(schema.channelStyles)
    .where(and(eq(schema.channelStyles.id, id), eq(schema.channelStyles.orgId, member.orgId)))
    // An id that is not a uuid matches nothing.
    .catch(() => undefined)

  return new Response(null, { status: 204 })
}
