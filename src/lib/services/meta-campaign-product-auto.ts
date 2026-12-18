import prisma from "@/lib/prisma"

/** Palabras que no identifican un producto (colores, tácticas, abreviaturas). */
const GENERIC_WORDS = new Set(
  "de la el los las y con para oferta art int img video videos cbo abo copia campana nuevo nueva cuenta cost cap blanco negro rojo gris morado marron azul verde rosa chocolate"
    .split(" ")
)

export type MetaCampaignProductSuggestion = {
  campaignId: string
  campaignName: string
  productId: string
  productName: string
}

type ProductKeywords = {
  id: string
  name: string
  phrases: string[]
  words: string[]
}

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
}

/** Distancia de edición ≤ 1 (una letra de más, de menos o cambiada). */
function withinOneEdit(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  let j = 0
  let edits = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i += 1
      j += 1
      continue
    }
    edits += 1
    if (edits > 1) return false
    if (a.length > b.length) i += 1
    else if (b.length > a.length) j += 1
    else {
      i += 1
      j += 1
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1
}

/**
 * «big» → «bing»: una letra metida en medio. Al principio o al final no
 * cuenta, porque cambia la palabra: «sta» → «star».
 */
function oneLetterAdded(word: string, token: string) {
  if (token.length !== word.length + 1) return false
  for (let i = 1; i < token.length - 1; i += 1) {
    if (token.slice(0, i) + token.slice(i + 1) === word) return true
  }
  return false
}

/**
 * Cada producto se reconoce por su nombre (y por cada parte separada con «/»)
 * o por una palabra que ningún otro producto usa: «preto» → Lokal Preto.
 */
function buildProductKeywords(
  products: Array<{ id: string; name: string }>
): ProductKeywords[] {
  const wordsByProduct = products.map(
    (product) => new Set(normalize(product.name).split(" ").filter(Boolean))
  )
  const usage = new Map<string, number>()
  for (const words of wordsByProduct) {
    for (const word of words) usage.set(word, (usage.get(word) ?? 0) + 1)
  }

  return products.map((product, index) => ({
    id: product.id,
    name: product.name,
    phrases: product.name
      .split("/")
      .map(normalize)
      .filter((phrase) => phrase.length >= 4),
    words: [...wordsByProduct[index]!].filter(
      (word) =>
        word.length >= 3 &&
        !/^\d+$/.test(word) &&
        !GENERIC_WORDS.has(word) &&
        usage.get(word) === 1
    ),
  }))
}

function productMatchesName(keywords: ProductKeywords, campaignName: string) {
  const normalized = normalize(campaignName)
  if (!normalized) return false
  const padded = ` ${normalized} `
  const compact = normalized.replace(/ /g, "")
  const tokens = normalized.split(" ")

  const phraseHit = keywords.phrases.some((phrase) => {
    if (padded.includes(` ${phrase} `)) return true
    const compactPhrase = phrase.replace(/ /g, "")
    return compactPhrase.length >= 6 && compact.includes(compactPhrase)
  })
  if (phraseHit) return true

  return keywords.words.some((word) =>
    tokens.some(
      (token) =>
        token === word ||
        oneLetterAdded(word, token) ||
        (word.length >= 5 && withinOneEdit(word, token))
    )
  )
}

/** Un solo producto reconocido; si el nombre encaja con dos, no se adivina. */
function matchProduct(keywords: ProductKeywords[], campaignName: string) {
  const hits = keywords.filter((item) => productMatchesName(item, campaignName))
  return hits.length === 1 ? hits[0]! : null
}

/** Propone producto para las campañas Meta que todavía no tienen ninguno. */
export async function suggestMetaCampaignProducts(
  campaigns: Array<{ id: string; name: string }>
): Promise<MetaCampaignProductSuggestion[]> {
  const unique = new Map(
    campaigns
      .filter((campaign) => campaign.id.trim() && campaign.name.trim())
      .map((campaign) => [campaign.id, campaign.name])
  )
  if (unique.size === 0) return []

  const [products, links] = await Promise.all([
    prisma.product.findMany({ select: { id: true, name: true } }),
    prisma.productCampaign.findMany({
      where: { platform: "meta", campaignId: { in: [...unique.keys()] } },
      select: { campaignId: true },
    }),
  ])
  const linked = new Set(links.map((link) => link.campaignId))
  const keywords = buildProductKeywords(products)

  const suggestions: MetaCampaignProductSuggestion[] = []
  for (const [campaignId, campaignName] of unique) {
    if (linked.has(campaignId)) continue
    const product = matchProduct(keywords, campaignName)
    if (!product) continue
    suggestions.push({
      campaignId,
      campaignName,
      productId: product.id,
      productName: product.name,
    })
  }
  return suggestions.sort(
    (left, right) =>
      left.productName.localeCompare(right.productName, "es") ||
      left.campaignName.localeCompare(right.campaignName, "es")
  )
}

/** Guarda las asignaciones confirmadas; las que ya existían se ignoran. */
export async function applyMetaCampaignProducts(
  items: Array<{ campaignId: string; campaignName: string; productId: string }>
): Promise<{ linked: number }> {
  if (items.length === 0) return { linked: 0 }
  const productIds = [...new Set(items.map((item) => item.productId))]
  const existing = await prisma.product.count({
    where: { id: { in: productIds } },
  })
  if (existing !== productIds.length) {
    throw new Error("Algún producto ya no existe. Vuelve a abrir la asignación automática.")
  }

  const result = await prisma.productCampaign.createMany({
    data: items.map((item) => ({
      productId: item.productId,
      campaignId: item.campaignId,
      campaignName: item.campaignName.trim() || null,
      platform: "meta",
    })),
    skipDuplicates: true,
  })
  return { linked: result.count }
}
