import { desc, eq } from "drizzle-orm"

import { getDb, schema } from "@/lib/db"
import { requireMember } from "@/lib/server/session"
import { productionOf } from "@/lib/server/shorts"
import { channelStyleSchema, firstIssue } from "@/lib/shorts/input"

/** An organization keeps a handful of looks, not a library. */
const MAX_STYLES = 30

export async function GET() {
  const member = await requireMember()
  if (member.error) return member.error

  const rows = await getDb()
    .select()
    .from(schema.channelStyles)
    .where(eq(schema.channelStyles.orgId, member.orgId))
    .orderBy(desc(schema.channelStyles.createdAt))

  return Response.json({
    styles: rows.map((row) => ({ id: row.id, name: row.name, production: productionOf(row) })),
  })
}

export async function POST(request: Request) {
  const member = await requireMember()
  if (member.error) return member.error

  const parsed = channelStyleSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return Response.json({ error: firstIssue(parsed.error) }, { status: 400 })
  }

  const db = getDb()
  const existing = await db.$count(schema.channelStyles, eq(schema.channelStyles.orgId, member.orgId))
  if (existing >= MAX_STYLES) {
    return Response.json({ error: `You can keep up to ${MAX_STYLES} styles.` }, { status: 409 })
  }

  const [row] = await db
    .insert(schema.channelStyles)
    .values({ orgId: member.orgId, ...parsed.data })
    .returning()
  return Response.json(
    { style: { id: row.id, name: row.name, production: productionOf(row) } },
    { status: 201 }
  )
}
