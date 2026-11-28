import prisma from "@/lib/prisma"
import { ServerActionError } from "@/lib/server-action"
import {
  CAMPAIGN_COUNTRIES,
  parseCampaignCountry,
  type CampaignCountryRow,
  type CampaignCountryValue,
} from "@/lib/services/campaign-country.shared"

function assertModel() {
  if (!prisma.tikTokCampaignCountry) {
    throw new ServerActionError(
      "Cliente Prisma desactualizado. Redeploy o reiniciá tras prisma generate."
    )
  }
}

export async function listTikTokCampaignCountries(): Promise<
  CampaignCountryRow[]
> {
  assertModel()
  const rows = await prisma.tikTokCampaignCountry.findMany()
  return rows.flatMap((row) => {
    const country = parseCampaignCountry(row.country)
    if (!country) return []
    return [{ campaignId: row.campaignId, country }]
  })
}

export async function setTikTokCampaignCountry(input: {
  campaignId: string
  country: CampaignCountryValue | null
}): Promise<CampaignCountryRow | null> {
  assertModel()
  const campaignId = input.campaignId.trim()
  if (!campaignId) {
    throw new ServerActionError("Falta el id de la campaña.")
  }

  if (input.country == null) {
    await prisma.tikTokCampaignCountry.deleteMany({ where: { campaignId } })
    return null
  }

  if (!CAMPAIGN_COUNTRIES.includes(input.country)) {
    throw new ServerActionError("País inválido.")
  }

  const row = await prisma.tikTokCampaignCountry.upsert({
    where: { campaignId },
    create: { campaignId, country: input.country },
    update: { country: input.country },
  })

  return { campaignId: row.campaignId, country: input.country }
}
