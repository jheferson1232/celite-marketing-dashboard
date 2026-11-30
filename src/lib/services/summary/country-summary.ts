import prisma from "@/lib/prisma"
import { getPenToCopRate } from "@/lib/format/pen-to-cop"
import type { DateRange } from "@/lib/services/meta/types"
import type { CampaignCountryValue } from "@/lib/services/campaign-country.shared"
import { listTikTokAdAccounts } from "@/lib/services/tiktok/ad-accounts"
import { fetchAllPages } from "@/lib/services/tiktok/fetch-all-pages"
import {
  fetchCachedCampaignMetricsByDateRange,
  getPurchaseSpendAndCpa,
} from "@/lib/services/tiktok/report"
import { withTikTokDashboardAccount } from "@/lib/services/tiktok/tiktok-dashboard-account.server"
import { pacedTikTokRequest } from "@/lib/services/tiktok/tiktok-request-pacing"
import type { TikTokCampaign } from "@/lib/services/tiktok/types"
import { getPreviousDateRange, percentChange } from "./date-range"
import { safeNum } from "./safe-number"

const ID_CHUNK = 100

export type CountrySummaryCampaignRow = {
  campaignId: string
  name: string
  accountName: string
  active: boolean
  /** Gasto en PEN (cuentas COP convertidas con PEN_TO_COP_RATE). */
  spendPen: number
  purchases: number
  cpaPen: number
}

export type CountrySummary = {
  country: CampaignCountryValue
  dateRange: DateRange
  taggedCampaigns: number
  spendPen: number
  spendChangePct: number | null
  purchases: number
  purchasesChangePct: number | null
  cpaPen: number
  cpaChangePct: number | null
  campaigns: CountrySummaryCampaignRow[]
}

type Metrics = { spendPen: number; purchases: number }

function toPen(amount: number, currency: string | null | undefined): number {
  const code = (currency ?? "PEN").trim().toUpperCase()
  return code === "COP" ? amount / getPenToCopRate() : amount
}

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size)
    out.push(items.slice(i, i + size))
  return out
}

function metricsForIds(
  report: Map<string, Record<string, string>>,
  ids: Set<string>,
  currency: string | null | undefined
): Map<string, Metrics> {
  const out = new Map<string, Metrics>()
  for (const [campaignId, row] of report) {
    if (!ids.has(campaignId)) continue
    const { spend, purchases } = getPurchaseSpendAndCpa(row)
    out.set(campaignId, {
      spendPen: toPen(safeNum(spend), currency),
      purchases: safeNum(purchases),
    })
  }
  return out
}

async function fetchCampaignInfo(ids: string[]) {
  const campaigns: TikTokCampaign[] = []
  for (const idsChunk of chunk(ids, ID_CHUNK)) {
    const page = await pacedTikTokRequest(() =>
      fetchAllPages<TikTokCampaign>("campaign/get/", {
        filtering: JSON.stringify({ campaign_ids: idsChunk }),
        fields: JSON.stringify([
          "campaign_id",
          "campaign_name",
          "operation_status",
        ]),
      })
    )
    campaigns.push(...page)
  }
  return campaigns
}

function sumMetrics(map: Map<string, Metrics>): Metrics {
  let spendPen = 0
  let purchases = 0
  for (const m of map.values()) {
    spendPen += m.spendPen
    purchases += m.purchases
  }
  return { spendPen, purchases }
}

/** KPIs y campañas TikTok etiquetadas con un país, en PEN. */
export async function getCountrySummary(
  dateRange: DateRange,
  country: CampaignCountryValue
): Promise<CountrySummary> {
  const tagged = await prisma.tikTokCampaignCountry.findMany({
    where: { country },
    select: { campaignId: true },
  })
  const ids = new Set(tagged.map((row) => row.campaignId))
  const previousRange = getPreviousDateRange(dateRange)

  const current = new Map<string, Metrics>()
  const previous = new Map<string, Metrics>()
  const rows = new Map<string, CountrySummaryCampaignRow>()

  if (ids.size > 0) {
    const accounts = await listTikTokAdAccounts()
    for (const account of accounts) {
      try {
        await withTikTokDashboardAccount(account.id, async () => {
          const [reportNow, reportPrev, info] = await Promise.all([
            fetchCachedCampaignMetricsByDateRange(dateRange),
            fetchCachedCampaignMetricsByDateRange(previousRange),
            fetchCampaignInfo([...ids]).catch((error) => {
              console.warn(
                `[summary-country] No se pudieron leer nombres de campañas de ${account.name}:`,
                error
              )
              return [] as TikTokCampaign[]
            }),
          ])
          const now = metricsForIds(reportNow, ids, account.currency)
          for (const [id, m] of now) current.set(id, m)
          for (const [id, m] of metricsForIds(
            reportPrev,
            ids,
            account.currency
          )) {
            previous.set(id, m)
          }
          for (const campaign of info) {
            const m = now.get(campaign.campaign_id)
            const spendPen = m?.spendPen ?? 0
            const purchases = m?.purchases ?? 0
            rows.set(campaign.campaign_id, {
              campaignId: campaign.campaign_id,
              name: campaign.campaign_name,
              accountName: account.name,
              active: campaign.operation_status === "ENABLE",
              spendPen,
              purchases,
              cpaPen: purchases > 0 ? spendPen / purchases : 0,
            })
          }
        })
      } catch (error) {
        console.warn(
          `[summary-country] No se pudieron leer campañas TikTok de ${account.advertiserId} (${account.name}):`,
          error
        )
      }
    }
  }

  const now = sumMetrics(current)
  const prev = sumMetrics(previous)
  const cpaPen = now.purchases > 0 ? now.spendPen / now.purchases : 0
  const prevCpaPen = prev.purchases > 0 ? prev.spendPen / prev.purchases : 0

  const campaigns = [...rows.values()].sort(
    (a, b) =>
      b.purchases - a.purchases ||
      b.spendPen - a.spendPen ||
      a.name.localeCompare(b.name, "es")
  )

  return {
    country,
    dateRange,
    taggedCampaigns: ids.size,
    spendPen: now.spendPen,
    spendChangePct: percentChange(now.spendPen, prev.spendPen),
    purchases: now.purchases,
    purchasesChangePct: percentChange(now.purchases, prev.purchases),
    cpaPen,
    cpaChangePct:
      cpaPen > 0 && prevCpaPen > 0 ? percentChange(cpaPen, prevCpaPen) : null,
    campaigns,
  }
}
