"use server"

import { createServerAction } from "@/lib/create-server-action"
import {
  listTikTokCampaignCountries,
  setTikTokCampaignCountry,
} from "@/lib/services/tiktok/campaign-country"
import type { CampaignCountryValue } from "@/lib/services/campaign-country.shared"

export const listTikTokCampaignCountriesAction = createServerAction(
  async () => listTikTokCampaignCountries()
)

export const setTikTokCampaignCountryAction = createServerAction(
  async (input: {
    campaignId: string
    country: CampaignCountryValue | null
  }) => setTikTokCampaignCountry(input)
)
