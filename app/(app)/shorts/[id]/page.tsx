import { Suspense } from "react"
import type { Metadata } from "next"

import { ShortEditor } from "@/components/shorts/short-editor"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Spinner } from "@/components/ui/spinner"

export const metadata: Metadata = { title: "Short" }

export default function ShortPage({ params }: PageProps<"/shorts/[id]">) {
  return (
    <ScrollArea className="min-h-0 flex-1">
      {/* The id is only known per request. */}
      <Suspense fallback={<div className="flex justify-center py-20"><Spinner /></div>}>
        {params.then(({ id }) => (
          <ShortEditor id={id} />
        ))}
      </Suspense>
    </ScrollArea>
  )
}
