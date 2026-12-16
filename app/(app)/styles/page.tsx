import type { Metadata } from "next"

import { StylesManager } from "@/components/shorts/styles-manager"
import { ScrollArea } from "@/components/ui/scroll-area"

export const metadata: Metadata = { title: "Channel styles" }

export default function StylesPage() {
  return (
    <ScrollArea className="min-h-0 flex-1">
      <div className="mx-auto flex w-full max-w-page flex-col gap-5 px-4 pt-6 pb-10">
        <div className="flex flex-col gap-1.5">
          <h1 className="font-heading text-[26px]/7.5 font-bold uppercase">Channel styles</h1>
          <p className="text-sm text-muted-foreground">
            A saved look, voice and caption style. Pick one when you create a short to keep a channel consistent.
          </p>
        </div>
        <StylesManager />
      </div>
    </ScrollArea>
  )
}
