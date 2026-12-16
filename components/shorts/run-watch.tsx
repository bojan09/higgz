"use client"

import { useEffect, useRef } from "react"
import { useRealtimeRun } from "@trigger.dev/react-hooks"

import { refreshCredits } from "@/lib/credits-store"
import type { Job } from "@/lib/generation"

/** How often to reload while the live connection is unavailable. */
const FALLBACK_POLL_MS = 8000

/**
 * Follows a pending job's Trigger.dev run live and shows the step it reports.
 * The server records how the run ends, so once it is over (or if the live
 * connection is unavailable, every few seconds) `onSettled` reloads.
 */
export function RunWatch({
  job,
  onSettled,
  children,
}: {
  job: Job
  onSettled: () => void
  children: (step: string | undefined) => React.ReactNode
}) {
  const live = Boolean(job.runId && job.publicAccessToken)
  const { run, error } = useRealtimeRun(job.runId, {
    accessToken: job.publicAccessToken,
    enabled: live,
    skipColumns: ["payload"],
  })
  const finished = Boolean(run?.finishedAt)
  const settle = useRef(onSettled)
  useEffect(() => {
    settle.current = onSettled
  }, [onSettled])

  useEffect(() => {
    if (!finished) return
    settle.current()
    void refreshCredits()
  }, [finished])

  useEffect(() => {
    if (live && !error) return
    const timer = setInterval(() => settle.current(), FALLBACK_POLL_MS)
    return () => clearInterval(timer)
  }, [live, error])

  const step = run?.metadata?.step
  return children(typeof step === "string" ? step : undefined)
}
