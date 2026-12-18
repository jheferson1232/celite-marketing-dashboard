"use server"

import { createServerAction } from "@/lib/create-server-action"
import {
  applyMetaCampaignProducts,
  suggestMetaCampaignProducts,
} from "@/lib/services/meta-campaign-product-auto"

export const suggestMetaCampaignProductsAction = createServerAction(
  async (campaigns: Array<{ id: string; name: string }>) =>
    suggestMetaCampaignProducts(campaigns)
)

export const applyMetaCampaignProductsAction = createServerAction(
  async (
    items: Array<{ campaignId: string; campaignName: string; productId: string }>
  ) => applyMetaCampaignProducts(items)
)
