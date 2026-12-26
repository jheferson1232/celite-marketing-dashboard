/** Opciones del diseñador de calzado (compartidas cliente/servidor). */

type Option = { value: string; label: string; prompt: string }

export const SHOE_TYPES: Option[] = [
  { value: "urban", label: "Zapatilla urbana", prompt: "urban lifestyle sneaker" },
  { value: "running", label: "Zapatilla deportiva", prompt: "performance running sneaker" },
  { value: "skate", label: "Zapatilla skate", prompt: "skate shoe with padded tongue and collar" },
  { value: "basketball", label: "Zapatilla bota (high-top)", prompt: "high-top basketball sneaker" },
  { value: "boot", label: "Bota", prompt: "lace-up boot" },
  { value: "chelsea", label: "Botín Chelsea", prompt: "chelsea ankle boot with elastic side panels" },
  { value: "loafer", label: "Mocasín", prompt: "loafer" },
  { value: "formal", label: "Zapato formal", prompt: "formal dress shoe" },
  { value: "sandal", label: "Sandalia", prompt: "sandal" },
  { value: "slide", label: "Sandalia slide", prompt: "slide sandal" },
  { value: "heel", label: "Tacón", prompt: "high-heel pump" },
]

export const SHOE_MATERIALS: Option[] = [
  { value: "leather", label: "Cuero liso", prompt: "smooth full-grain leather" },
  { value: "suede", label: "Gamuza", prompt: "suede" },
  { value: "nubuck", label: "Nobuck", prompt: "nubuck leather" },
  { value: "patent", label: "Charol", prompt: "glossy patent leather" },
  { value: "mesh", label: "Malla (mesh)", prompt: "breathable technical mesh" },
  { value: "knit", label: "Tejido knit", prompt: "engineered knit upper" },
  { value: "canvas", label: "Lona", prompt: "canvas" },
  { value: "synthetic", label: "Sintético", prompt: "synthetic leather" },
  { value: "mixed", label: "Combinado (cuero + gamuza + malla)", prompt: "mixed panels of leather, suede and mesh" },
]

export const SHOE_SOLES: Option[] = [
  { value: "", label: "Sin preferencia", prompt: "" },
  { value: "flat", label: "Plana (vulcanizada)", prompt: "flat vulcanized rubber sole" },
  { value: "chunky", label: "Chunky / plataforma", prompt: "chunky platform sole" },
  { value: "cushioned", label: "Deportiva acolchada", prompt: "cushioned sculpted midsole" },
  { value: "air", label: "Con cámara de aire", prompt: "midsole with visible air unit" },
  { value: "lug", label: "Dentada (track)", prompt: "lug track sole with deep tread" },
  { value: "heel", label: "Con tacón", prompt: "sole with a heel" },
]

export const SHOE_TOES: Option[] = [
  { value: "", label: "Sin preferencia", prompt: "" },
  { value: "round", label: "Redonda", prompt: "round toe" },
  { value: "square", label: "Cuadrada", prompt: "square toe" },
  { value: "pointed", label: "Puntiaguda", prompt: "pointed toe" },
  { value: "almond", label: "Almendrada", prompt: "almond toe" },
]

export const SHOE_VIEWS: Option[] = [
  { value: "side", label: "Lateral", prompt: "clean side profile view" },
  { value: "three-quarter", label: "3/4", prompt: "three-quarter front view" },
  { value: "front", label: "Frontal", prompt: "front view" },
  { value: "top", label: "Superior", prompt: "top-down view" },
  { value: "pair", label: "Par completo", prompt: "pair of shoes, one in side view and one in three-quarter view" },
]

export const SHOE_BACKGROUNDS: Option[] = [
  { value: "studio", label: "Estudio blanco", prompt: "seamless white studio background, soft shadow" },
  { value: "lifestyle", label: "Calle (lifestyle)", prompt: "urban street lifestyle setting, natural light" },
  { value: "sketch", label: "Boceto a lápiz", prompt: "rendered as a detailed pencil design sketch on paper" },
]

export const SHOE_INSTRUCTIONS_MAX = 400

export type ShoeDesignParams = {
  type: string
  material: string
  colors: string
  sole: string
  toe: string
  view: string
  background: string
  instructions: string
}

export const DEFAULT_SHOE_DESIGN_PARAMS: ShoeDesignParams = {
  type: "urban",
  material: "leather",
  colors: "",
  sole: "",
  toe: "",
  view: "three-quarter",
  background: "studio",
  instructions: "",
}

export type ShoeDesignRecord = {
  id: string
  name: string | null
  params: ShoeDesignParams
  imageUrl: string
  sketchUrl: string | null
  createdAt: Date
}

export function optionLabel(options: Option[], value: string): string {
  return options.find((o) => o.value === value)?.label ?? value
}

function optionPrompt(options: Option[], value: string): string {
  return options.find((o) => o.value === value)?.prompt ?? ""
}

/** Prompt en inglés (mejores resultados del modelo de imagen). */
export function buildShoeDesignPrompt(
  params: ShoeDesignParams,
  hasReference: boolean
): string {
  const parts = [
    hasReference
      ? "Turn the reference image (a sketch or previous design) into a finished, photorealistic footwear product design. Keep its silhouette and main lines."
      : "Photorealistic footwear product design render.",
    `Shoe type: ${optionPrompt(SHOE_TYPES, params.type)}.`,
    `Upper material: ${optionPrompt(SHOE_MATERIALS, params.material)}.`,
    params.colors.trim() ? `Colorway: ${params.colors.trim()}.` : "",
    optionPrompt(SHOE_SOLES, params.sole)
      ? `Sole: ${optionPrompt(SHOE_SOLES, params.sole)}.`
      : "",
    optionPrompt(SHOE_TOES, params.toe)
      ? `Toe shape: ${optionPrompt(SHOE_TOES, params.toe)}.`
      : "",
    `Camera: ${optionPrompt(SHOE_VIEWS, params.view)}.`,
    `Background: ${optionPrompt(SHOE_BACKGROUNDS, params.background)}.`,
    params.instructions.trim()
      ? `Additional details (from the designer, in Spanish): ${params.instructions.trim()}`
      : "",
    "Original design: no brand logos, no trademarks, no text. High detail on stitching, materials and textures, professional product photography lighting.",
  ]
  return parts.filter(Boolean).join(" ")
}
