"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useAuth, useClerk } from "@clerk/nextjs"
import { SparkleIcon } from "lucide-react"

import { ProductionFields } from "@/components/shorts/production-fields"
import { OptionSelect } from "@/components/studio/option-select"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import {
  DEFAULT_IMAGE_MODEL,
  DEFAULT_SPEECH_MODEL,
  DEFAULT_VOICE,
} from "@/lib/catalog"
import type { Production } from "@/lib/generation"
import { ApiError, createShort, useStyles } from "@/lib/shorts/client"
import {
  DEFAULT_ART_STYLE,
  DEFAULT_CAPTION_STYLE,
  SHORT_LENGTHS,
  type ShortLength,
} from "@/lib/shorts/styles"
import { cn } from "@/lib/utils"

export const DEFAULT_PRODUCTION: Production = {
  voice: DEFAULT_VOICE,
  speechModel: DEFAULT_SPEECH_MODEL,
  imageModel: DEFAULT_IMAGE_MODEL,
  artStyle: DEFAULT_ART_STYLE,
  captionStyle: DEFAULT_CAPTION_STYLE,
}

const EXAMPLES = [
  "Why octopuses have three hearts",
  "How the Romans made concrete that lasts 2,000 years",
  "The 37-second rule that saves drowning swimmers",
]

/** Topic in, script out: the first, cheap step of every short. */
export function CreateShort() {
  const router = useRouter()
  const clerk = useClerk()
  const { isLoaded, isSignedIn } = useAuth()
  const styles = useStyles()

  const [topic, setTopic] = useState("")
  const [angle, setAngle] = useState("")
  const [seconds, setSeconds] = useState<ShortLength>(45)
  const [production, setProduction] = useState<Production>(DEFAULT_PRODUCTION)
  const [styleId, setStyleId] = useState("custom")
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<ApiError | null>(null)

  const styleOptions = [
    { value: "custom", label: "Custom" },
    ...(styles.data ?? []).map((style) => ({ value: style.id, label: style.name })),
  ]

  function pickStyle(id: string) {
    setStyleId(id)
    const style = styles.data?.find((candidate) => candidate.id === id)
    if (style) setProduction(style.production)
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!isSignedIn) {
      clerk.openSignIn()
      return
    }
    setStarting(true)
    setError(null)
    try {
      const id = await createShort({ topic, angle, seconds, ...production })
      router.push(`/shorts/${id}`)
    } catch (cause) {
      setError(cause instanceof ApiError ? cause : new ApiError("Could not start.", 0))
      setStarting(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5 rounded-[18px] border bg-panel p-5 sm:p-6">
      <div className="flex flex-col gap-2">
        <Label htmlFor="topic" className="text-[13px] font-semibold">
          What is the short about?
        </Label>
        <Textarea
          id="topic"
          required
          minLength={3}
          maxLength={200}
          value={topic}
          onChange={(event) => setTopic(event.target.value)}
          placeholder="e.g. Why octopuses have three hearts"
          className="min-h-20 resize-none text-[15px]"
        />
        <div className="flex flex-wrap gap-1.5">
          {EXAMPLES.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => setTopic(example)}
              className="rounded-full border px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              {example}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="angle" className="text-[13px] font-semibold">
          Angle <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <Input
          id="angle"
          maxLength={300}
          value={angle}
          onChange={(event) => setAngle(event.target.value)}
          placeholder="Audience, tone or twist, e.g. for kids, with a surprising ending"
        />
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-[13px] font-semibold">Length</span>
        <div role="radiogroup" aria-label="Length" className="grid grid-cols-3 gap-2">
          {SHORT_LENGTHS.map((length) => (
            <button
              key={length}
              type="button"
              role="radio"
              aria-checked={seconds === length}
              onClick={() => setSeconds(length)}
              className={cn(
                "h-10 rounded-[12px] border text-[13px] font-semibold transition-colors",
                seconds === length
                  ? "border-primary bg-primary/10 text-foreground"
                  : "text-muted-foreground hover:bg-muted"
              )}
            >
              {length} s
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        <div className="flex items-end justify-between gap-3">
          <span className="text-[13px] font-semibold">Look and voice</span>
          <Link href="/styles" className="text-xs font-semibold text-primary">
            Manage styles
          </Link>
        </div>
        {(styles.data?.length ?? 0) > 0 && (
          <OptionSelect label="Channel style" value={styleId} options={styleOptions} onValueChange={pickStyle} stacked />
        )}
        <ProductionFields
          value={production}
          onChange={(next) => {
            setProduction(next)
            setStyleId("custom")
          }}
        />
      </div>

      <div className="flex flex-col gap-2">
        <Button
          type="submit"
          disabled={!isLoaded || starting || topic.trim().length < 3}
          className="h-12 gap-2.5 rounded-[12px] text-[15px] font-semibold shadow-[0_3px_0_var(--color-primary-shadow)]"
        >
          {starting ? <Spinner data-icon="inline-start" /> : null}
          {starting ? "Starting" : "Write script"}
          <span className="flex items-center gap-1">
            <SparkleIcon data-icon="inline-start" className="fill-current" />1
          </span>
        </Button>
        {error?.code === "insufficient_credits" ? (
          <p role="alert" className="text-xs text-muted-foreground">
            Not enough credits.{" "}
            <Link href="/pricing" className="font-semibold text-primary">
              Add credits
            </Link>
          </p>
        ) : error ? (
          <p role="alert" className="text-xs text-destructive">
            {error.message}
          </p>
        ) : (
          <p className="text-center text-xs text-muted-foreground">
            You review and edit the script before paying for the render.
          </p>
        )}
      </div>
    </form>
  )
}
