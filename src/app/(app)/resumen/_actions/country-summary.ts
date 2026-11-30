"use server"

import { createServerAction } from "@/lib/create-server-action"
import {
  getCountrySummary,
  type CountrySummary,
} from "@/lib/services/summary/country-summary"
import type { CampaignCountryValue } from "@/lib/services/campaign-country.shared"
import type { DateRange } from "@/lib/services/meta/types"

export const getCountrySummaryAction = createServerAction(
  async (input: {
    dateRange: DateRange
    country: CampaignCountryValue
  }): Promise<CountrySummary> =>
    getCountrySummary(input.dateRange, input.country)
)
