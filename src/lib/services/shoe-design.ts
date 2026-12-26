import { generateImage } from "ai"
import { openai } from "@ai-sdk/openai"
import axios from "axios"
import prisma from "@/lib/prisma"
import { ServerActionError } from "@/lib/server-action"
import { assertR2Configured } from "@/lib/services/r2/client"
import { deleteR2Object, putR2Object } from "@/lib/services/r2/server"
import {
  buildShoeDesignPrompt,
  DEFAULT_SHOE_DESIGN_PARAMS,
  SHOE_BACKGROUNDS,
  SHOE_INSTRUCTIONS_MAX,
  SHOE_MATERIALS,
  SHOE_SOLES,
  SHOE_TOES,
  SHOE_TYPES,
  SHOE_VIEWS,
  type ShoeDesignParams,
  type ShoeDesignRecord,
} from "./shoe-design.shared"

const IMAGE_MODEL = "gpt-image-2"
const MAX_REFERENCE_BYTES = 15 * 1024 * 1024
const REFERENCE_TYPES = new Set(["image/png", "image/jpeg", "image/webp"])

function pick(
  options: { value: string }[],
  value: unknown,
  fallback: string
): string {
  return typeof value === "string" && options.some((o) => o.value === value)
    ? value
    : fallback
}

function normalizeParams(raw: Partial<ShoeDesignParams>): ShoeDesignParams {
  const d = DEFAULT_SHOE_DESIGN_PARAMS
  return {
    type: pick(SHOE_TYPES, raw.type, d.type),
    material: pick(SHOE_MATERIALS, raw.material, d.material),
    colors: String(raw.colors ?? "").trim().slice(0, 120),
    sole: pick(SHOE_SOLES, raw.sole, d.sole),
    toe: pick(SHOE_TOES, raw.toe, d.toe),
    view: pick(SHOE_VIEWS, raw.view, d.view),
    background: pick(SHOE_BACKGROUNDS, raw.background, d.background),
    instructions: String(raw.instructions ?? "")
      .trim()
      .slice(0, SHOE_INSTRUCTIONS_MAX),
  }
}

function mapRecord(row: {
  id: string
  name: string | null
  params: unknown
  imageUrl: string
  sketchUrl: string | null
  createdAt: Date
}): ShoeDesignRecord {
  return {
    id: row.id,
    name: row.name,
    params: normalizeParams((row.params ?? {}) as Partial<ShoeDesignParams>),
    imageUrl: row.imageUrl,
    sketchUrl: row.sketchUrl,
    createdAt: row.createdAt,
  }
}

function extensionFor(mediaType: string): string {
  if (mediaType === "image/jpeg") return "jpg"
  if (mediaType === "image/webp") return "webp"
  return "png"
}

/** data:image/...;base64,... → bytes. */
function decodeDataUrl(dataUrl: string): { bytes: Uint8Array; mediaType: string } {
  const match = /^data:(image\/[a-z+]+);base64,(.+)$/i.exec(dataUrl.trim())
  if (!match) throw new ServerActionError("El boceto debe ser una imagen")
  const mediaType = match[1].toLowerCase()
  if (!REFERENCE_TYPES.has(mediaType)) {
    throw new ServerActionError("El boceto debe ser PNG, JPG o WEBP")
  }
  const bytes = new Uint8Array(Buffer.from(match[2], "base64"))
  if (bytes.byteLength > MAX_REFERENCE_BYTES) {
    throw new ServerActionError("El boceto pesa más de 15 MB")
  }
  return { bytes, mediaType }
}

async function downloadImage(url: string): Promise<Uint8Array> {
  const { data } = await axios.get<ArrayBuffer>(url, {
    responseType: "arraybuffer",
    timeout: 30_000,
  })
  return new Uint8Array(data)
}

export async function listShoeDesigns(): Promise<ShoeDesignRecord[]> {
  const rows = await prisma.shoeDesign.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
  })
  return rows.map(mapRecord)
}

export async function generateShoeDesign(input: {
  params: Partial<ShoeDesignParams>
  name?: string
  /** Boceto subido (data URL). */
  sketchDataUrl?: string
  /** Diseño guardado que se usa como base para variar. */
  baseDesignId?: string
}): Promise<ShoeDesignRecord> {
  assertR2Configured()
  const params = normalizeParams(input.params)

  let reference: Uint8Array | null = null
  let sketchUrl: string | null = null
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

  if (input.sketchDataUrl) {
    const { bytes, mediaType } = decodeDataUrl(input.sketchDataUrl)
    reference = bytes
    sketchUrl = await putR2Object(
      `shoe-designs/sketches/${stamp}.${extensionFor(mediaType)}`,
      Buffer.from(bytes),
      { contentType: mediaType }
    )
  } else if (input.baseDesignId) {
    const base = await prisma.shoeDesign.findUnique({
      where: { id: input.baseDesignId },
      select: { imageUrl: true },
    })
    if (!base) throw new ServerActionError("El diseño base ya no existe")
    reference = await downloadImage(base.imageUrl)
    sketchUrl = base.imageUrl
  }

  const prompt = buildShoeDesignPrompt(params, reference !== null)

  let image: { uint8Array: Uint8Array; mediaType: string }
  try {
    const result = await generateImage({
      model: openai.image(IMAGE_MODEL),
      prompt: reference ? { text: prompt, images: [reference] } : prompt,
      size: "1536x1024",
      providerOptions: { openai: { quality: "medium" } },
    })
    image = result.image
  } catch (error) {
    console.error("[shoe-design] error al generar", error)
    const message = error instanceof Error ? error.message : ""
    if (/safety|moderation|rejected/i.test(message)) {
      throw new ServerActionError(
        "OpenAI rechazó la imagen. Cambiá el boceto o las instrucciones."
      )
    }
    throw new ServerActionError(
      "No se pudo generar el diseño. Probá de nuevo en un momento."
    )
  }

  const mediaType = image.mediaType || "image/png"
  const imageUrl = await putR2Object(
    `shoe-designs/${stamp}.${extensionFor(mediaType)}`,
    Buffer.from(image.uint8Array),
    { contentType: mediaType, cacheControl: "public, max-age=31536000, immutable" }
  )

  try {
    const row = await prisma.shoeDesign.create({
      data: {
        name: input.name?.trim().slice(0, 80) || null,
        params,
        prompt,
        imageUrl,
        sketchUrl,
        model: IMAGE_MODEL,
      },
    })
    return mapRecord(row)
  } catch (error) {
    // No dejar archivos huérfanos en R2 si no se pudo guardar.
    const orphans = [imageUrl]
    if (input.sketchDataUrl && sketchUrl) orphans.push(sketchUrl)
    await Promise.all(orphans.map((url) => deleteR2Object(url).catch(() => {})))
    throw error
  }
}

export async function deleteShoeDesign(id: string): Promise<void> {
  const row = await prisma.shoeDesign.findUnique({ where: { id } })
  if (!row) return
  await prisma.shoeDesign.delete({ where: { id } })

  // El boceto puede ser la imagen de otro diseño (variación): no borrarlo si se usa.
  const urls = [row.imageUrl]
  if (row.sketchUrl?.includes("/shoe-designs/sketches/")) urls.push(row.sketchUrl)
  const stillUsed = await prisma.shoeDesign.findMany({
    where: { OR: [{ imageUrl: { in: urls } }, { sketchUrl: { in: urls } }] },
    select: { imageUrl: true, sketchUrl: true },
  })
  const used = new Set(stillUsed.flatMap((r) => [r.imageUrl, r.sketchUrl]))
  await Promise.all(
    urls
      .filter((url) => !used.has(url))
      .map((url) =>
        deleteR2Object(url).catch((error) =>
          console.error("[shoe-design] no se pudo borrar", url, error)
        )
      )
  )
}
