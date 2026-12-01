/** Países de venta etiquetables en campañas. */
export const CAMPAIGN_COUNTRIES = ["pe", "co"] as const

export type CampaignCountryValue = (typeof CAMPAIGN_COUNTRIES)[number]

export type CampaignCountryRow = {
  campaignId: string
  country: CampaignCountryValue
}

export const CAMPAIGN_COUNTRY_LABELS: Record<CampaignCountryValue, string> = {
  pe: "Perú",
  co: "Colombia",
}

/** location_ids de TikTok Ads (GeoNames) por país. */
export const TIKTOK_LOCATION_ID_BY_COUNTRY: Record<CampaignCountryValue, string> =
  {
    pe: "3932488",
    co: "3686110",
  }

export function parseCampaignCountry(raw: string): CampaignCountryValue | null {
  return CAMPAIGN_COUNTRIES.includes(raw as CampaignCountryValue)
    ? (raw as CampaignCountryValue)
    : null
}
