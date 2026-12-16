import type { Metadata } from "next"
import Link from "next/link"
import { ChevronRightIcon } from "lucide-react"

import { CreateShort } from "@/components/shorts/create-short"
import { ShortGrid } from "@/components/shorts/short-grid"
import { ScrollArea } from "@/components/ui/scroll-area"

export const metadata: Metadata = { title: "Create" }

export default function CreatePage() {
  return (
    <ScrollArea className="min-h-0 flex-1">
      <div className="mx-auto flex w-full max-w-page flex-col gap-10 px-4 pt-4 pb-10">
        <section className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_34rem] lg:items-start">
          <div className="flex flex-col gap-4 lg:pt-8">
            <h1 className="font-heading text-[34px]/9.5 font-bold tracking-[-0.02em] uppercase sm:text-[48px]/12.5">
              Topic in.
              <br />
              <span className="text-primary">Short out.</span>
            </h1>
            <p className="max-w-110 text-[15px]/6 text-soft">
              Explainer shorts for faceless channels: a hook-first script you can edit, AI
              visuals in one consistent style, a natural voiceover and bold captions, as a
              ready-to-post 9:16 video.
            </p>
            <ol className="flex flex-col gap-2 text-sm text-muted-foreground">
              <li><span className="font-semibold text-foreground">1.</span> Write the script for 1 credit and edit it freely.</li>
              <li><span className="font-semibold text-foreground">2.</span> Render when it reads right. You see the price first.</li>
              <li><span className="font-semibold text-foreground">3.</span> Download the MP4 and copy the post text.</li>
            </ol>
          </div>
          <CreateShort />
        </section>

        <section className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-xl/6 font-bold uppercase">Recent shorts</h2>
            <Link href="/shorts" className="flex items-center gap-1 text-[13px] font-semibold text-soft">
              All shorts
              <ChevronRightIcon className="size-4" />
            </Link>
          </div>
          <ShortGrid limit={12} />
        </section>
      </div>
    </ScrollArea>
  )
}
