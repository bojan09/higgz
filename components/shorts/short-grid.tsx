"use client"

import { useEffect } from "react"
import Link from "next/link"
import { FilmIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Spinner } from "@/components/ui/spinner"
import { formatTimestamp } from "@/lib/format"
import { useShorts } from "@/lib/shorts/client"
import { STATUS_LABELS, renderOutputs, type ShortView } from "@/lib/shorts/view"
import { cn } from "@/lib/utils"

function ShortCard({ short }: { short: ShortView }) {
  const outputs = renderOutputs(short)
  const busy = short.status === "writing" || short.status === "rendering"

  return (
    <Link
      href={`/shorts/${short.id}`}
      className="group flex flex-col gap-2.5 rounded-[14px] outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <div className="relative aspect-9/16 overflow-hidden rounded-[14px] border bg-card">
        {outputs?.thumbnail ? (
          // eslint-disable-next-line @next/next/no-img-element -- a signed redirect, not a static asset
          <img
            src={outputs.thumbnail}
            alt=""
            loading="lazy"
            className="size-full object-cover transition-transform group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex size-full items-center justify-center text-muted-foreground">
            {busy ? <Spinner /> : <FilmIcon aria-hidden="true" className="size-6" />}
          </div>
        )}
        <Badge
          variant="secondary"
          className={cn(
            "absolute top-2 left-2",
            short.status === "ready" && "bg-primary text-primary-foreground",
            short.status === "failed" && "bg-destructive text-white"
          )}
        >
          {STATUS_LABELS[short.status]}
        </Badge>
      </div>
      <div className="flex flex-col gap-0.5 px-0.5">
        <h3 className="line-clamp-2 text-[13px]/4.5 font-semibold">
          {short.script?.title ?? short.topic}
        </h3>
        <p className="text-xs text-faint">{formatTimestamp(short.createdAt)}</p>
      </div>
    </Link>
  )
}

/** The organization's shorts, newest first. */
export function ShortGrid({ limit }: { limit?: number }) {
  const shorts = useShorts()
  const busy = shorts.data?.some(
    (short) => short.status === "writing" || short.status === "rendering"
  )
  const { reload } = shorts

  // Cards in progress update themselves without a live connection per card.
  useEffect(() => {
    if (!busy) return
    const timer = setInterval(() => void reload(), 10_000)
    return () => clearInterval(timer)
  }, [busy, reload])

  if (shorts.signedOut) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyTitle>Sign in to see your shorts</EmptyTitle>
        </EmptyHeader>
      </Empty>
    )
  }
  if (shorts.error) {
    return <p role="alert" className="text-sm text-destructive">{shorts.error.message}</p>
  }
  if (shorts.loading || !shorts.data) {
    return (
      <div className="flex justify-center py-10">
        <Spinner />
      </div>
    )
  }
  if (shorts.data.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyTitle>No shorts yet</EmptyTitle>
          <EmptyDescription>Write your first script above. It costs one credit.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }

  return (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
      {shorts.data.slice(0, limit).map((short) => (
        <li key={short.id}>
          <ShortCard short={short} />
        </li>
      ))}
    </ul>
  )
}
