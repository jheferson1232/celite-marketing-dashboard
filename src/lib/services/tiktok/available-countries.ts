import "server-only"

import { getTikTokRequestContext } from "./tiktok-api.server"
import { pacedTikTokRequest } from "./tiktok-request-pacing"

type RegionInfo = {
  location_id?: string | number
  region_code?: string
  level?: string
}

const CACHE_TTL_MS = 60 * 60 * 1000
const cache = new Map<string, { at: number; ids: Set<string> }>()

/**
 * location_ids de país donde la cuenta TikTok activa puede anunciar
 * (cada cuenta tiene países permitidos según su registro).
 */
export async function listTikTokAvailableCountryLocationIds(
  objectiveType = "WEB_CONVERSIONS"
): Promise<Set<string>> {
  const { client, advertiserId } = await getTikTokRequestContext()
  const key = `${advertiserId}:${objectiveType}`
  const cached = cache.get(key)
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.ids

  const regions = await pacedTikTokRequest(async () => {
    const { data } = await client.get<{
      data?: { region_info?: RegionInfo[] }
    }>("/tool/region/", {
      params: {
        advertiser_id: advertiserId,
        placements: JSON.stringify(["PLACEMENT_TIKTOK"]),
        objective_type: objectiveType,
        level_range: "TO_COUNTRY",
      },
    })
    return data.data?.region_info ?? []
  })

  const ids = new Set(
    regions
      .filter((r) => r.location_id != null)
      .map((r) => String(r.location_id))
  )
  cache.set(key, { at: Date.now(), ids })
  return ids
}
