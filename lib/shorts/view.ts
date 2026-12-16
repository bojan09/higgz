import type { Job, Production } from "@/lib/generation"
import type { Script } from "@/lib/shorts/script"

export type ShortStatus = "writing" | "draft" | "rendering" | "ready" | "failed"

/** A short as the browser sees it. */
export type ShortView = {
  id: string
  topic: string
  angle: string
  seconds: number
  production: Production
  script: Script | null
  status: ShortStatus
  scriptJob?: Job
  renderJob?: Job
  createdAt: number
  updatedAt: number
}

export function shortStatus(
  script: Script | null,
  scriptJob: Job | undefined,
  renderJob: Job | undefined
): ShortStatus {
  if (scriptJob?.status === "pending") return "writing"
  if (renderJob?.status === "pending") return "rendering"
  if (!script) return "failed"
  if (renderJob?.status === "completed") return "ready"
  return "draft"
}

/** The rendered video and its thumbnail, once a render has completed. */
export function renderOutputs(short: Pick<ShortView, "renderJob">) {
  const job = short.renderJob
  if (job?.status !== "completed") return null
  const video = job.outputs.find((output) => output.contentType.startsWith("video/"))
  const thumbnail = job.outputs.find((output) => output.contentType.startsWith("image/"))
  return video ? { video: video.url, thumbnail: thumbnail?.url } : null
}

export const STATUS_LABELS: Record<ShortStatus, string> = {
  writing: "Writing script",
  draft: "Draft",
  rendering: "Rendering",
  ready: "Ready",
  failed: "Script failed",
}
