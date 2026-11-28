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

export function parseCampaignCountry(raw: string): CampaignCountryValue | null {
  return CAMPAIGN_COUNTRIES.includes(raw as CampaignCountryValue)
    ? (raw as CampaignCountryValue)
    : null
}
