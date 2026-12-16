"use client"

import { useState } from "react"
import { Trash2Icon } from "lucide-react"

import { DEFAULT_PRODUCTION } from "@/components/shorts/create-short"
import { ProductionFields } from "@/components/shorts/production-fields"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"
import { getImageModel, getVoice } from "@/lib/catalog"
import type { Production } from "@/lib/generation"
import { ApiError, createStyle, deleteStyle, useStyles } from "@/lib/shorts/client"
import { getArtStyle, getCaptionStyle } from "@/lib/shorts/styles"

function summary(production: Production) {
  return [
    getArtStyle(production.artStyle)?.name,
    getVoice(production.voice)?.name,
    getCaptionStyle(production.captionStyle)?.name,
    getImageModel(production.imageModel)?.name,
  ]
    .filter(Boolean)
    .join(" · ")
}

/** Saved looks a channel reuses, so every short it posts looks and sounds the same. */
export function StylesManager() {
  const styles = useStyles()
  const [name, setName] = useState("")
  const [production, setProduction] = useState<Production>(DEFAULT_PRODUCTION)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const style = await createStyle({ name, ...production })
      styles.setData([style, ...(styles.data ?? [])])
      setName("")
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not save the style.")
    } finally {
      setSaving(false)
    }
  }

  async function remove(id: string) {
    styles.setData((styles.data ?? []).filter((style) => style.id !== id))
    await deleteStyle(id).catch(() => styles.reload())
  }

  if (styles.signedOut) {
    return <p className="text-sm text-muted-foreground">Sign in to manage your channel styles.</p>
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <section className="flex flex-col gap-3">
        {styles.loading ? (
          <Spinner />
        ) : (styles.data ?? []).length === 0 ? (
          <p className="rounded-[14px] border border-dashed p-6 text-center text-sm text-muted-foreground">
            No styles yet. Save one to reuse a look and voice across a channel.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {styles.data!.map((style) => (
              <li key={style.id} className="flex items-center justify-between gap-3 rounded-[14px] border bg-panel px-4 py-3">
                <div className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-semibold">{style.name}</span>
                  <span className="truncate text-xs text-muted-foreground">{summary(style.production)}</span>
                </div>
                <Button variant="ghost" size="icon-sm" aria-label={`Delete ${style.name}`} onClick={() => remove(style.id)}>
                  <Trash2Icon />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <form onSubmit={save} className="flex flex-col gap-3 rounded-[16px] border bg-panel p-4">
        <h2 className="text-[13px] font-semibold">New style</h2>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="style-name" className="text-xs text-muted-foreground">Name</Label>
          <Input id="style-name" required maxLength={60} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Deep Sea Facts" />
        </div>
        <ProductionFields value={production} onChange={setProduction} className="sm:grid-cols-1" />
        <Button type="submit" disabled={saving || !name.trim()}>
          {saving && <Spinner data-icon="inline-start" />}
          Save style
        </Button>
        {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
      </form>
    </div>
  )
}
