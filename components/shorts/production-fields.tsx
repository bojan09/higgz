"use client"

import { OptionSelect } from "@/components/studio/option-select"
import { IMAGE_MODELS, SPEECH_MODELS, VOICES } from "@/lib/catalog"
import type { Production } from "@/lib/generation"
import { ART_STYLES, CAPTION_STYLES } from "@/lib/shorts/styles"
import { cn } from "@/lib/utils"

const voiceOptions = VOICES.map((voice) => ({
  value: voice.id,
  label: voice.name,
  description: `${voice.gender} · ${voice.tone}`,
}))
const artOptions = ART_STYLES.map((style) => ({ value: style.id, label: style.name }))
const captionOptions = CAPTION_STYLES.map((style) => ({ value: style.id, label: style.name }))
const imageOptions = IMAGE_MODELS.map((model) => ({
  value: model.id,
  label: model.name,
  description: model.description,
}))
const speechOptions = SPEECH_MODELS.map((model) => ({
  value: model.id,
  label: model.name,
  description: model.description,
}))

/** The look and voice of a short: used when creating, editing and saving styles. */
export function ProductionFields({
  value,
  onChange,
  disabled,
  className,
}: {
  value: Production
  onChange: (next: Production) => void
  disabled?: boolean
  className?: string
}) {
  const set = <K extends keyof Production>(key: K) => (next: Production[K]) =>
    onChange({ ...value, [key]: next })

  return (
    <fieldset
      disabled={disabled}
      className={cn("grid gap-2.5 sm:grid-cols-2 disabled:opacity-60", className)}
    >
      <OptionSelect stacked label="Art style" value={value.artStyle} options={artOptions} onValueChange={set("artStyle")} />
      <OptionSelect stacked label="Voice" value={value.voice} options={voiceOptions} onValueChange={set("voice")} />
      <OptionSelect stacked label="Captions" value={value.captionStyle} options={captionOptions} onValueChange={set("captionStyle")} />
      <OptionSelect stacked label="Image model" value={value.imageModel} options={imageOptions} onValueChange={set("imageModel")} />
      <OptionSelect
        stacked
        label="Voice model"
        value={value.speechModel}
        options={speechOptions}
        onValueChange={set("speechModel")}
        className="sm:col-span-2"
      />
    </fieldset>
  )
}
