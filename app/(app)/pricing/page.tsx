import { Suspense } from "react"
import type { Metadata } from "next"
import { PricingTable } from "@clerk/nextjs"

import { ScrollArea } from "@/components/ui/scroll-area"
import {
  CREDIT_USD,
  DEFAULT_IMAGE_MODEL,
  DEFAULT_SPEECH_MODEL,
  IMAGE_MODELS,
  MARGIN,
  formatCredits,
} from "@/lib/catalog"
import { creditCost } from "@/lib/generation"

export const metadata: Metadata = { title: "Plans" }

/** A script of about `seconds`, as the writer would make it, to price a render. */
function typicalScenes(seconds: number) {
  const scenes = Math.round(seconds / 6)
  const chars = Math.round(seconds * 2.6 * 6)
  return Array.from({ length: scenes }, () => ({
    narration: "x".repeat(Math.round(chars / scenes)),
    visual: "",
  }))
}

function renderCredits(seconds: number, imageModel = DEFAULT_IMAGE_MODEL) {
  return creditCost({
    kind: "render",
    shortId: "",
    title: "",
    scenes: typicalScenes(seconds),
    voice: "",
    speechModel: DEFAULT_SPEECH_MODEL,
    imageModel,
    artStyle: "",
    captionStyle: "",
  })
}

const priciest = IMAGE_MODELS.at(-1)!

/** What typical shorts cost, worked out from the same prices we charge. */
const examples = [
  { label: "Script (any length)", credits: 1 },
  { label: "30 s short · render", credits: renderCredits(30) },
  { label: "60 s short · render", credits: renderCredits(60) },
  {
    label: `60 s short · ${priciest.name} images`,
    credits: renderCredits(60, priciest.id),
  },
]

export default function PricingPage() {
  return (
    <ScrollArea className="min-h-0 flex-1">
      <div className="flex flex-col items-center gap-8 px-4 pt-10 pb-12">
        <div className="flex flex-col items-center gap-2.5 text-center">
          <h1 className="font-heading text-[28px]/8 font-bold sm:text-[40px]/11 tracking-[-0.02em] uppercase">
            Plans for teams
          </h1>
          <p className="text-sm/5 text-muted-foreground">
            One shared pool of credits for your channel team. Scripts cost a
            credit; you pay for a render only when the script is right.
          </p>
        </div>

        <div className="w-full max-w-270">
          {/* The table reads the session, so it streams in. */}
          <Suspense>
            <PricingTable for="organization" newSubscriptionRedirectUrl="/credits" />
          </Suspense>
        </div>

        <section className="flex w-full max-w-270 flex-col gap-3.5 rounded-[16px] border bg-panel px-6 py-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-heading text-base font-bold uppercase">
              What a credit buys
            </h2>
            <p className="text-[13px] text-muted-foreground">
              1 credit is ${CREDIT_USD.toFixed(2)}. Generations cost the
              model&apos;s price plus {Math.round((MARGIN - 1) * 100)}%.
            </p>
          </div>
          <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {examples.map((example) => (
              <li
                key={example.label}
                className="flex flex-col gap-1 rounded-[12px] bg-card p-3.5"
              >
                <span className="text-[13px] text-muted-foreground">
                  {example.label}
                </span>
                <span className="text-[15px] font-semibold">
                  {formatCredits(example.credits)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </ScrollArea>
  )
}
