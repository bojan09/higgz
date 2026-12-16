/** Lengths a short can be written for, in seconds. */
export const SHORT_LENGTHS = [30, 45, 60] as const
export type ShortLength = (typeof SHORT_LENGTHS)[number]

/** A look every scene of a short is drawn in. */
export type ArtStyle = {
  id: string
  name: string
  /** Appended to every scene's visual prompt. */
  prompt: string
}

export const ART_STYLES: readonly ArtStyle[] = [
  {
    id: "cinematic",
    name: "Cinematic",
    prompt:
      "Cinematic still, dramatic lighting, shallow depth of field, rich color grade, 35mm film look.",
  },
  {
    id: "documentary",
    name: "Documentary photo",
    prompt:
      "Photorealistic documentary photograph, natural light, true-to-life detail, editorial quality.",
  },
  {
    id: "3d",
    name: "3D render",
    prompt:
      "Clean stylized 3D render, soft global illumination, smooth materials, playful proportions.",
  },
  {
    id: "anime",
    name: "Anime",
    prompt:
      "Anime illustration, crisp line art, vibrant cel shading, expressive composition, detailed background.",
  },
  {
    id: "watercolor",
    name: "Watercolor",
    prompt:
      "Hand-painted watercolor illustration, soft washes, visible paper texture, gentle palette.",
  },
  {
    id: "infographic",
    name: "Flat illustration",
    prompt:
      "Flat vector illustration, bold simple shapes, limited palette, clear explanatory composition.",
  },
]

export const DEFAULT_ART_STYLE = ART_STYLES[0].id

export function getArtStyle(id: string) {
  return ART_STYLES.find((style) => style.id === id)
}

/** How the burned-in captions look. Colors are ASS `&HBBGGRR` hex. */
export type CaptionStyle = {
  id: string
  name: string
  font: string
  /** Point size on the 1920 px tall frame. */
  size: number
  color: string
  outlineColor: string
  outline: number
  uppercase: boolean
  /** Distance of the captions from the bottom edge, in pixels. */
  marginBottom: number
}

export const CAPTION_STYLES: readonly CaptionStyle[] = [
  {
    id: "bold",
    name: "Bold white",
    font: "Anton",
    size: 120,
    color: "&H00FFFFFF",
    outlineColor: "&H00000000",
    outline: 7,
    uppercase: true,
    marginBottom: 640,
  },
  {
    id: "pop",
    name: "Pop yellow",
    font: "Anton",
    size: 120,
    color: "&H0000E5FF",
    outlineColor: "&H00000000",
    outline: 7,
    uppercase: true,
    marginBottom: 640,
  },
  {
    id: "clean",
    name: "Clean",
    font: "Archivo Black",
    size: 78,
    color: "&H00FFFFFF",
    outlineColor: "&H00000000",
    outline: 5,
    uppercase: false,
    marginBottom: 420,
  },
]

export const DEFAULT_CAPTION_STYLE = CAPTION_STYLES[0].id

export function getCaptionStyle(id: string) {
  return CAPTION_STYLES.find((style) => style.id === id)
}
