"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  PlusIcon,
  RefreshCwIcon,
  SparkleIcon,
  Trash2Icon,
} from "lucide-react"

import { RunWatch } from "@/components/shorts/run-watch"
import { ProductionFields } from "@/components/shorts/production-fields"
import { VideoPlayer } from "@/components/studio/video-player"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { useCredits } from "@/lib/credits-store"
import { creditCost, type Production } from "@/lib/generation"
import {
  ApiError,
  deleteShort,
  saveShort,
  startRender,
  startScript,
  useShort,
} from "@/lib/shorts/client"
import {
  SCRIPT_LIMITS,
  estimateSeconds,
  narrationChars,
  scriptSchema,
  type Script,
} from "@/lib/shorts/script"
import { STATUS_LABELS, renderOutputs, type ShortView } from "@/lib/shorts/view"
import { cn } from "@/lib/utils"

/** The editor's working copy, compared against the server's to know what is unsaved. */
type Draft = { script: Script; production: Production }

function sameDraft(a: Draft, b: Draft) {
  return JSON.stringify(a) === JSON.stringify(b)
}

export function ShortEditor({ id }: { id: string }) {
  const short = useShort(id)

  if (short.signedOut) {
    return <Notice>Sign in to open this short.</Notice>
  }
  if (short.error) {
    return <Notice>{short.error.status === 404 ? "This short does not exist." : short.error.message}</Notice>
  }
  if (!short.data) {
    return (
      <div className="flex flex-1 items-center justify-center py-20">
        <Spinner />
      </div>
    )
  }
  return <Editor short={short.data} reload={short.reload} replace={short.setData} />
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 py-20 text-sm text-muted-foreground">
      <p>{children}</p>
      <Link href="/" className="font-semibold text-primary">
        Back to create
      </Link>
    </div>
  )
}

function Editor({
  short,
  reload,
  replace,
}: {
  short: ShortView
  reload: () => Promise<void>
  replace: (short: ShortView) => void
}) {
  const router = useRouter()
  const balance = useCredits()
  const saved = useMemo<Draft | null>(
    () => (short.script ? { script: short.script, production: short.production } : null),
    [short.script, short.production]
  )
  const [draft, setDraft] = useState<Draft | null>(saved)
  const [busy, setBusy] = useState<"save" | "render" | "script" | "delete" | null>(null)
  const [error, setError] = useState<ApiError | null>(null)

  // What the server has now (a script written, rewritten or saved) replaces
  // the working copy. Edits are locked while a run could change it.
  const [seen, setSeen] = useState(saved)
  if (saved !== seen) {
    setSeen(saved)
    setDraft(saved)
  }

  const locked = short.status === "writing" || short.status === "rendering"
  const dirty = Boolean(draft && saved && !sameDraft(draft, saved))
  const valid = draft ? scriptSchema.safeParse(draft.script) : null
  const renderCost = draft
    ? creditCost({
        kind: "render",
        shortId: short.id,
        title: draft.script.title,
        scenes: draft.script.scenes,
        ...draft.production,
      })
    : undefined

  async function act(kind: NonNullable<typeof busy>, work: () => Promise<void>) {
    setBusy(kind)
    setError(null)
    try {
      await work()
    } catch (cause) {
      setError(cause instanceof ApiError ? cause : new ApiError("Something went wrong.", 0))
    } finally {
      setBusy(null)
    }
  }

  const save = async () => {
    if (!draft) return
    replace(await saveShort(short.id, { script: draft.script, ...draft.production }))
  }

  const render = () =>
    act("render", async () => {
      if (dirty) await save()
      await startRender(short.id)
      await reload()
    })

  const rewrite = () => {
    if (!window.confirm("Write a new script from the topic? Your edits to this one are replaced. Costs 1 credit.")) return
    void act("script", async () => {
      await startScript(short.id)
      await reload()
    })
  }

  const remove = () => {
    if (!window.confirm("Delete this short and its video?")) return
    void act("delete", async () => {
      await deleteShort(short.id)
      router.push("/shorts")
    })
  }

  const setScript = (script: Script) => draft && setDraft({ ...draft, script })

  return (
    <div className="mx-auto grid w-full max-w-page gap-6 px-4 pt-2 pb-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="flex min-w-0 flex-col gap-5">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <Badge variant="secondary">{STATUS_LABELS[short.status]}</Badge>
              <span className="text-xs text-muted-foreground">
                {short.seconds} s target
                {draft && ` · about ${estimateSeconds(draft.script.scenes)} s as written`}
              </span>
            </div>
            <h1 className="font-heading text-[24px]/7.5 font-bold tracking-[-0.01em]">{short.topic}</h1>
            {short.angle && <p className="text-sm text-muted-foreground">{short.angle}</p>}
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={rewrite} disabled={locked || busy !== null}>
              <RefreshCwIcon data-icon="inline-start" />
              Rewrite script
            </Button>
            <Button variant="ghost" onClick={remove} disabled={locked || busy !== null} aria-label="Delete short">
              <Trash2Icon />
            </Button>
          </div>
        </header>

        {short.status === "writing" && short.scriptJob && (
          <RunWatch job={short.scriptJob} onSettled={reload}>
            {(step) => (
              <div className="flex items-center gap-3 rounded-[14px] border bg-panel p-5 text-sm">
                <Spinner />
                {step ?? "Waiting for a worker"}…
              </div>
            )}
          </RunWatch>
        )}

        {!short.script && short.status === "failed" && (
          <div className="flex flex-col items-start gap-3 rounded-[14px] border border-destructive/40 bg-panel p-5 text-sm">
            <p>
              The script could not be written
              {short.scriptJob?.error ? `: ${short.scriptJob.error}` : "."} Your credit was refunded.
            </p>
            <Button onClick={() => act("script", async () => { await startScript(short.id); await reload() })} disabled={busy !== null}>
              Try again
            </Button>
          </div>
        )}

        {draft && (
          <ScriptForm script={draft.script} onChange={setScript} disabled={locked} />
        )}
      </div>

      <aside className="flex flex-col gap-4 lg:sticky lg:top-2 lg:self-start">
        <RenderPanel short={short} reload={reload} />

        {draft && (
          <section className="flex flex-col gap-3 rounded-[16px] border bg-panel p-4">
            <h2 className="text-[13px] font-semibold">Look and voice</h2>
            <ProductionFields
              value={draft.production}
              onChange={(production) => setDraft({ ...draft, production })}
              disabled={locked}
              className="sm:grid-cols-1"
            />
            <div className="flex flex-col gap-2 pt-1">
              <Button
                onClick={render}
                disabled={locked || busy !== null || !valid?.success}
                className="h-12 gap-2.5 rounded-[12px] text-[15px] font-semibold shadow-[0_3px_0_var(--color-primary-shadow)]"
              >
                {busy === "render" && <Spinner data-icon="inline-start" />}
                {short.renderJob?.status === "completed" ? "Render again" : "Render video"}
                {renderCost !== undefined && (
                  <span className="flex items-center gap-1">
                    <SparkleIcon data-icon="inline-start" className="fill-current" />
                    {renderCost}
                  </span>
                )}
              </Button>
              <Button
                variant="secondary"
                onClick={() => act("save", save)}
                disabled={!dirty || locked || busy !== null || !valid?.success}
              >
                {busy === "save" ? <Spinner data-icon="inline-start" /> : dirty ? null : <CheckIcon data-icon="inline-start" />}
                {dirty ? "Save changes" : "Saved"}
              </Button>
              {valid && !valid.success && (
                <p role="alert" className="text-xs text-destructive">
                  {valid.error.issues[0]?.message ?? "Check the script."}
                </p>
              )}
              {error?.code === "insufficient_credits" || (balance !== null && renderCost !== undefined && balance < renderCost) ? (
                <p className="text-xs text-muted-foreground">
                  Not enough credits.{" "}
                  <Link href="/pricing" className="font-semibold text-primary">Add credits</Link>
                </p>
              ) : error ? (
                <p role="alert" className="text-xs text-destructive">{error.message}</p>
              ) : (
                balance !== null && (
                  <p className="text-center text-xs text-muted-foreground">{balance.toLocaleString()} credits left</p>
                )
              )}
            </div>
          </section>
        )}
      </aside>
    </div>
  )
}

function ScriptForm({
  script,
  onChange,
  disabled,
}: {
  script: Script
  onChange: (script: Script) => void
  disabled: boolean
}) {
  const scenes = script.scenes
  const setScene = (index: number, scene: Script["scenes"][number]) =>
    onChange({ ...script, scenes: scenes.map((current, i) => (i === index ? scene : current)) })
  const move = (index: number, by: number) => {
    const next = [...scenes]
    const [scene] = next.splice(index, 1)
    next.splice(index + by, 0, scene)
    onChange({ ...script, scenes: next })
  }
  const chars = narrationChars(scenes)

  return (
    <fieldset disabled={disabled} className="flex flex-col gap-5 disabled:opacity-60">
      <section className="flex flex-col gap-3 rounded-[16px] border bg-panel p-4">
        <h2 className="text-[13px] font-semibold">Post details</h2>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="title" className="text-xs text-muted-foreground">Title</Label>
          <Input id="title" maxLength={SCRIPT_LIMITS.titleChars} value={script.title} onChange={(event) => onChange({ ...script, title: event.target.value })} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="description" className="text-xs text-muted-foreground">Description</Label>
          <Textarea id="description" maxLength={SCRIPT_LIMITS.descriptionChars} value={script.description} onChange={(event) => onChange({ ...script, description: event.target.value })} className="min-h-16 resize-none" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="hashtags" className="text-xs text-muted-foreground">Hashtags (space separated)</Label>
          <Input
            id="hashtags"
            value={script.hashtags.map((tag) => `#${tag}`).join(" ")}
            onChange={(event) =>
              onChange({
                ...script,
                hashtags: event.target.value
                  .split(/\s+/)
                  .map((tag) => tag.replace(/^#+/, ""))
                  .filter(Boolean)
                  .slice(0, SCRIPT_LIMITS.hashtags),
              })
            }
          />
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-[13px] font-semibold">Scenes</h2>
          <span className={cn("text-xs", chars > SCRIPT_LIMITS.totalNarrationChars ? "text-destructive" : "text-muted-foreground")}>
            {chars.toLocaleString()} / {SCRIPT_LIMITS.totalNarrationChars.toLocaleString()} characters
          </span>
        </div>
        <ol className="flex flex-col gap-3">
          {scenes.map((scene, index) => (
            <li key={index} className="flex flex-col gap-2.5 rounded-[16px] border bg-panel p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-muted-foreground">
                  {index === 0 ? "Scene 1 · Hook" : `Scene ${index + 1}`}
                </span>
                <div className="flex gap-1">
                  <Button size="icon-sm" variant="ghost" aria-label="Move up" disabled={index === 0} onClick={() => move(index, -1)}>
                    <ArrowUpIcon />
                  </Button>
                  <Button size="icon-sm" variant="ghost" aria-label="Move down" disabled={index === scenes.length - 1} onClick={() => move(index, 1)}>
                    <ArrowDownIcon />
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label="Remove scene"
                    disabled={scenes.length <= SCRIPT_LIMITS.minScenes}
                    onClick={() => onChange({ ...script, scenes: scenes.filter((_, i) => i !== index) })}
                  >
                    <Trash2Icon />
                  </Button>
                </div>
              </div>
              <Textarea
                aria-label={`Scene ${index + 1} narration`}
                maxLength={SCRIPT_LIMITS.narrationChars}
                value={scene.narration}
                onChange={(event) => setScene(index, { ...scene, narration: event.target.value })}
                className="min-h-16 resize-none text-[15px]"
              />
              <Textarea
                aria-label={`Scene ${index + 1} image`}
                maxLength={SCRIPT_LIMITS.visualChars}
                value={scene.visual}
                onChange={(event) => setScene(index, { ...scene, visual: event.target.value })}
                className="min-h-14 resize-none text-[13px] text-muted-foreground"
              />
            </li>
          ))}
        </ol>
        <Button
          variant="secondary"
          disabled={scenes.length >= SCRIPT_LIMITS.maxScenes}
          onClick={() => onChange({ ...script, scenes: [...scenes, { narration: "", visual: "" }] })}
          className="self-start"
        >
          <PlusIcon data-icon="inline-start" />
          Add scene
        </Button>
      </section>
    </fieldset>
  )
}

function RenderPanel({ short, reload }: { short: ShortView; reload: () => Promise<void> }) {
  const outputs = renderOutputs(short)
  const job = short.renderJob

  if (job?.status === "pending") {
    return (
      <RunWatch job={job} onSettled={reload}>
        {(step) => (
          <section className="flex aspect-9/16 max-h-120 flex-col items-center justify-center gap-3 rounded-[16px] border bg-panel p-6 text-center text-sm">
            <Spinner />
            <p className="font-semibold">{step ?? "Waiting for a worker"}…</p>
            <p className="text-xs text-muted-foreground">Usually one to three minutes. You can leave this page.</p>
          </section>
        )}
      </RunWatch>
    )
  }

  if (outputs) {
    return (
      <section className="flex flex-col gap-3">
        <VideoPlayer src={outputs.video} label={short.script?.title ?? short.topic} className="aspect-9/16 max-h-120 rounded-[16px]" />
        <div className="flex gap-2">
          <a href={`${outputs.video}&download`} className={cn(buttonVariants(), "flex-1")}>
            <DownloadIcon data-icon="inline-start" />
            Download MP4
          </a>
          {short.script && <CopyPost script={short.script} />}
        </div>
      </section>
    )
  }

  if (job?.status === "error") {
    return (
      <section className="rounded-[16px] border border-destructive/40 bg-panel p-4 text-sm">
        The last render failed{job.error ? `: ${job.error}` : "."} Your credits were refunded.
      </section>
    )
  }

  return null
}

function CopyPost({ script }: { script: Script }) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 1500)
    return () => clearTimeout(timer)
  }, [copied])

  const text = [
    script.title,
    script.description,
    script.hashtags.map((tag) => `#${tag}`).join(" "),
  ]
    .filter(Boolean)
    .join("\n\n")

  return (
    <Button
      variant="secondary"
      onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(true))}
    >
      {copied ? <CheckIcon data-icon="inline-start" /> : <CopyIcon data-icon="inline-start" />}
      {copied ? "Copied" : "Copy post"}
    </Button>
  )
}
