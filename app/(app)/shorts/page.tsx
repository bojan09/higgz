import type { Metadata } from "next"

import { ShortGrid } from "@/components/shorts/short-grid"
import { ScrollArea } from "@/components/ui/scroll-area"

export const metadata: Metadata = { title: "Shorts" }

export default function ShortsPage() {
  return (
    <ScrollArea className="min-h-0 flex-1">
      <div className="mx-auto flex w-full max-w-page flex-col gap-5 px-4 pt-6 pb-10">
        <h1 className="font-heading text-[26px]/7.5 font-bold uppercase">Shorts</h1>
        <ShortGrid />
      </div>
    </ScrollArea>
  )
}
