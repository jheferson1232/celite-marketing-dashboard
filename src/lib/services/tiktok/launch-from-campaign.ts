import { DASHBOARD_TIMEZONE } from "@/lib/date"
import {
  validateABODynamicFields,
  validateCBODynamicFields,
  type ABOStrategyConfig,
  type CBOStrategyConfig,
} from "@/lib/config/tiktok-strategies"
import {
  getCampaignById,
  updateCampaignStatus,
  type CampaignRecord,
} from "@/lib/services/campaign"
import {
  getABOCampaignContext,
  getCBODynamicCampaignContext,
  toLaunchConfig,
} from "@/lib/services/campaign-strategy-builder"
import { launchTikTokCampaign } from "./launch-campaign"
import type {
  TikTokLaunchCampaignConfig,
  TikTokLaunchResult,
} from "./launch-campaign-types"
import { LaunchMetrics, logLaunchMetrics } from "./launch-metrics"
import {
  clearLaunchProgress,
  launchProgressMessage,
  setLaunchProgress,
} from "./launch-progress"
import type { LaunchCheckItem } from "./launch-preflight"
import { markTikTokCampaignLaunchedFromDashboard } from "./campaign-launch-source"
import { setTikTokCampaignCountry } from "./campaign-country"
import {
  CAMPAIGN_COUNTRY_LABELS,
  TIKTOK_LOCATION_ID_BY_COUNTRY,
  type CampaignCountryValue,
} from "@/lib/services/campaign-country.shared"
import { listTikTokAvailableCountryLocationIds } from "./available-countries"
import { stageCampaignAdgroupVideosFromBlob } from "./stage-campaign-videos"
import { hasTikTokCredentialsConfigured } from "./tiktok-credentials.server"
import { listTikTokAdAccounts } from "./ad-accounts"
import {
  resolveTikTokAccountCurrency,
  tikTokAccountCurrencyLabel,
} from "./account-currency"
import type { CurrencyCode } from "@/lib/format"

export type CampaignLaunchPreflightResult = {
  ready: boolean
  campaignId: string
  campaignName: string
  strategy: string
  dailyBudget: number
  currency: CurrencyCode
  accountName: string | null
  adGroupCount: number
  videoCount: number
  landingPageUrl: string
  adText: string
  adgroups: Array<{
    name: string
    videoLabel: string | null
    url: string
  }>
  checks: LaunchCheckItem[]
}

export type LaunchFromCampaignSummary = {
  campaignId: string
  campaignName: string
  adGroupCount: number
  videosStagedFromBlob: boolean
  result: TikTokLaunchResult
  metrics?: ReturnType<LaunchMetrics["finish"]>
}

const LAUNCHABLE_STATUSES = new Set(["draft", "ready", "running"])

function countryUnavailableMessage(
  country: CampaignCountryValue,
  accountName: string | null
): string {
  const account = accountName ? `la cuenta «${accountName}»` : "esta cuenta"
  return `TikTok no permite anunciar en ${CAMPAIGN_COUNTRY_LABELS[country]} con ${account}. Elegí otro país o conectá una cuenta de ese país.`
}

async function checkCampaignCountry(
  campaign: CampaignRecord,
  accountName: string | null
): Promise<LaunchCheckItem> {
  if (!campaign.country) {
    return {
      ok: false,
      label: "País",
      detail: "Elegí el país de la campaña antes de lanzar",
    }
  }
  const label = CAMPAIGN_COUNTRY_LABELS[campaign.country]
  try {
    const available = await listTikTokAvailableCountryLocationIds(
      campaign.config.campaign.objective
    )
    if (
      available.size > 0 &&
      !available.has(TIKTOK_LOCATION_ID_BY_COUNTRY[campaign.country])
    ) {
      return {
        ok: false,
        label: "País",
        detail: countryUnavailableMessage(campaign.country, accountName),
      }
    }
  } catch (error) {
    console.error("[launch] no se pudo consultar países disponibles", error)
  }
  return { ok: true, label: "País", detail: label }
}

/** TikTok responde en inglés cuando la cuenta no puede anunciar en el país. */
function isLocationUnavailableError(error: unknown): boolean {
  return (
    error instanceof Error &&
    /location isn't available|location is not available/i.test(error.message)
  )
}

async function checkTikTokEnv(): Promise<LaunchCheckItem> {
  const ok = await hasTikTokCredentialsConfigured()
  return {
    ok,
    label: "Credenciales TikTok",
    detail: ok
      ? "Cuenta TikTok Ads conectada (BD o .env)"
      : "Conectá una cuenta en Cuentas TikTok Ads o configurá .env",
  }
}

export async function getCampaignForTikTokLaunch(
  campaignId: string
): Promise<CampaignRecord> {
  const campaign = await getCampaignById(campaignId)
  if (!campaign) {
    throw new Error("Campaña no encontrada")
  }
  if (!LAUNCHABLE_STATUSES.has(campaign.status)) {
    throw new Error(
      `La campaña debe estar en Borrador, Listo o En curso para lanzar (estado actual: ${campaign.status}).`
    )
  }
  if (campaign.strategy !== "ABO" && campaign.strategy !== "CBO") {
    throw new Error(
      `Estrategia no soportada para lanzamiento: ${campaign.strategy}`
    )
  }
  return campaign
}

function buildLaunchConfigFromCampaign(
  campaign: CampaignRecord
): TikTokLaunchCampaignConfig {
  const launchConfig = toLaunchConfig(campaign.config)
  return {
    ...launchConfig,
    campaign: {
      ...launchConfig.campaign,
      name: campaign.name.trim() || launchConfig.campaign.name,
      // El país elegido en /campaigns define la ubicación del conjunto.
      ...(campaign.country
        ? { location_ids: [TIKTOK_LOCATION_ID_BY_COUNTRY[campaign.country]] }
        : {}),
    },
  }
}

/** Nombre único en TikTok para no chocar con una campaña ya publicada. */
function buildRelanzarTikTokCampaignName(baseName: string): string {
  const stamp = new Intl.DateTimeFormat("es-CO", {
    timeZone: DASHBOARD_TIMEZONE,
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(new Date())
    .replace(/\//g, "-")
    .replace(/,/g, "")
    .replace(/\s+/g, " ")
    .trim()

  const base = baseName.trim() || "campaña"
  return `${base} ${stamp}`
}

function withUniqueAdgroupNames(
  adgroups: TikTokLaunchCampaignConfig["adgroups"],
  suffix: string
): TikTokLaunchCampaignConfig["adgroups"] {
  const short = suffix.replace(/\s+/g, "-").toLowerCase()
  return adgroups.map((ag, index) => ({
    ...ag,
    name: `${ag.name} ${short}`.slice(0, 100) || `conjunto ${index + 1} ${short}`,
  }))
}

async function buildCampaignLaunchPreflight(
  campaign: CampaignRecord
): Promise<CampaignLaunchPreflightResult> {
  const checks: LaunchCheckItem[] = []
  const launchCfg = buildLaunchConfigFromCampaign(campaign)
  const isCbo = campaign.strategy === "CBO"

  checks.push({
    ok: Boolean(campaign.name.trim()),
    label: "Nombre de campaña",
    detail: campaign.name.trim() || "Sin nombre",
  })

  checks.push({
    ok: campaign.strategy === "ABO" || campaign.strategy === "CBO",
    label: "Estrategia",
    detail: campaign.strategy,
  })

  if (campaign.strategy === "ABO") {
    const aboConfig = campaign.config as ABOStrategyConfig
    const context = getABOCampaignContext(aboConfig)
    const validation = validateABODynamicFields(aboConfig.dynamic, context)
    if (!validation.valid) {
      for (const [field, message] of Object.entries(validation.errors)) {
        if (!message) continue
        checks.push({
          ok: false,
          label: `Config ABO (${field})`,
          detail: message,
        })
      }
    } else {
      checks.push({
        ok: true,
        label: "Configuración ABO",
        detail: "Válida",
      })
    }
  }

  if (campaign.strategy === "CBO") {
    const cboConfig = campaign.config as CBOStrategyConfig
    const context = getCBODynamicCampaignContext(cboConfig)
    const validation = validateCBODynamicFields(cboConfig.dynamic, context)
    if (!validation.valid) {
      for (const [field, message] of Object.entries(validation.errors)) {
        if (!message) continue
        checks.push({
          ok: false,
          label: `Config CBO (${field})`,
          detail: message,
        })
      }
    } else {
      checks.push({
        ok: true,
        label: "Configuración CBO",
        detail: "Válida",
      })
    }
  }

  const budget = launchCfg.campaign.daily_budget ?? 0
  const accounts = await listTikTokAdAccounts().catch(() => [])
  const testAccount =
    accounts.find((account) => account.isDefaultForTests) ??
    accounts.find((account) => account.isDefault) ??
    accounts[0] ??
    null
  const currency = resolveTikTokAccountCurrency(testAccount?.currency)
  const currencyLabel = tikTokAccountCurrencyLabel(currency)
  checks.push({
    ok: budget > 0,
    label: "Presupuesto diario",
    detail: budget > 0
      ? isCbo
        ? `${budget} ${currencyLabel}/campaña`
        : `${budget} ${currencyLabel}/conjunto`
      : "Debe ser mayor a 0",
  })

  const landingUrl =
    launchCfg.campaign.default_url ??
    launchCfg.adgroups[0]?.url ??
    (campaign.strategy === "ABO"
      ? (campaign.config as ABOStrategyConfig).dynamic.landingPageUrl
      : campaign.strategy === "CBO"
        ? (campaign.config as CBOStrategyConfig).dynamic.landingPageUrl
        :     "") ??
    ""

  checks.push({
    ok: Boolean(landingUrl.trim()),
    label: "Landing page",
    detail: landingUrl.trim() || "Falta URL de destino",
  })

  const adText =
    launchCfg.campaign.ad_text ??
    (campaign.strategy === "ABO"
      ? (campaign.config as ABOStrategyConfig).dynamic.adText
      : (campaign.config as CBOStrategyConfig).dynamic.adText) ??
    ""
  checks.push({
    ok: Boolean(adText.trim()),
    label: "Texto del anuncio",
    detail: adText.trim() ? "Configurado" : "Falta texto",
  })

  const baulVideoAdgroups = launchCfg.adgroups.filter((ag) =>
    Boolean(ag.video?.trim())
  )
  const tiktokVideoAdgroups = launchCfg.adgroups.filter((ag) =>
    Boolean(ag.video_id)
  )
  const videoAdgroupCount =
    baulVideoAdgroups.length + tiktokVideoAdgroups.length
  checks.push({
    ok: videoAdgroupCount > 0,
    label: "Videos de creativos",
    detail:
      videoAdgroupCount === 0
        ? "Se requiere al menos un video asociado"
        : isCbo
          ? `${videoAdgroupCount} conjunto(s) · ${
              new Set(
                launchCfg.adgroups.map(
                  (ag) => ag.tiktok_item_id ?? ag.video_id ?? ag.video ?? ""
                )
              ).size
            } video(s)`
          : [
              baulVideoAdgroups.length > 0
                ? `${baulVideoAdgroups.length} del Baúl`
                : null,
              tiktokVideoAdgroups.length > 0
                ? `${tiktokVideoAdgroups.length} de la biblioteca TikTok`
                : null,
            ]
              .filter(Boolean)
              .join(" · "),
  })

  checks.push(await checkCampaignCountry(campaign, testAccount?.name ?? null))
  checks.push(await checkTikTokEnv())

  const blocking = checks.filter((c) => !c.ok)
  const ready = blocking.length === 0 && launchCfg.adgroups.length > 0

  const defaultUrl = launchCfg.campaign.default_url ?? landingUrl

  return {
    ready,
    campaignId: campaign.id,
    campaignName: campaign.name,
    strategy: campaign.strategy,
    dailyBudget: budget,
    currency,
    accountName: testAccount?.name ?? null,
    adGroupCount: launchCfg.adgroups.length,
    videoCount: (() => {
      if (!isCbo) return videoAdgroupCount
      const uniqueVideos = new Set(
        launchCfg.adgroups.map(
          (ag) => ag.tiktok_item_id ?? ag.video_id ?? ag.video ?? ""
        )
      )
      uniqueVideos.delete("")
      return uniqueVideos.size
    })(),
    landingPageUrl: landingUrl,
    adText,
    adgroups: launchCfg.adgroups.map((ag) => ({
      name: ag.name,
      videoLabel: ag.video?.split("/").pop() ?? ag.video_id ?? null,
      url: ag.url ?? defaultUrl,
    })),
    checks,
  }
}

export async function previewLaunchFromCampaign(
  campaignId: string
): Promise<CampaignLaunchPreflightResult> {
  const campaign = await getCampaignForTikTokLaunch(campaignId)
  return await buildCampaignLaunchPreflight(campaign)
}

export function formatLaunchFromCampaignMessage(
  summary: LaunchFromCampaignSummary
): string {
  const { result } = summary
  const header = result.reusedExistingCampaign
    ? result.active
      ? "Reutilizada y activa en TikTok"
      : "Reutilizada en TikTok (en pausa)"
    : result.active
      ? "Nueva campaña creada y activa en TikTok"
      : "Nueva campaña creada en TikTok (en pausa)"

  return [
    header,
    `Campaña TikTok: ${result.campaignName}`,
    `Conjuntos: ${summary.adGroupCount}`,
    summary.videosStagedFromBlob
      ? "Videos: descargados desde creativos (Blob)"
      : "",
  ]
    .filter(Boolean)
    .join("\n")
}

export async function launchTikTokCampaignFromCampaign(
  campaignId: string
): Promise<{ message: string; summary: LaunchFromCampaignSummary }> {
  const metrics = new LaunchMetrics()
  let stagedCleanup: (() => void) | null = null
  let launchCountry: CampaignCountryValue | null = null

  setLaunchProgress(campaignId, {
    stage: "staging",
    current: 0,
    total: 0,
    message: launchProgressMessage("staging", 0, 0),
  })

  try {
    const campaign = await getCampaignForTikTokLaunch(campaignId)
    launchCountry = campaign.country
    const preflight = await buildCampaignLaunchPreflight(campaign)

    if (!preflight.ready) {
      const missing = preflight.checks
        .filter((c) => !c.ok)
        .map((c) => `• ${c.label}: ${c.detail ?? "—"}`)
        .join("\n")
      throw new Error(`No se puede lanzar todavía:\n${missing}`)
    }

    let launchCfg = buildLaunchConfigFromCampaign(campaign)
    const relanzar = campaign.status === "running"
    if (relanzar) {
      const tiktokCampaignName = buildRelanzarTikTokCampaignName(campaign.name)
      const nameStamp = tiktokCampaignName.slice(campaign.name.trim().length).trim()
      launchCfg = {
        ...launchCfg,
        campaign: {
          ...launchCfg.campaign,
          name: tiktokCampaignName,
          // No reutilizar la campaña TikTok anterior ni su campaign_id guardado.
          campaign_id: undefined,
        },
        adgroups: withUniqueAdgroupNames(
          launchCfg.adgroups,
          nameStamp || "relanzar"
        ),
      }
    }

    const { staged, adgroups } = await stageCampaignAdgroupVideosFromBlob(
      launchCfg.adgroups,
      { campaignId, metrics }
    )
    stagedCleanup = staged.cleanup
    launchCfg = { ...launchCfg, adgroups }

    const result = await launchTikTokCampaign(launchCfg, {
      progressCampaignId: campaignId,
      metrics,
      forceNewCampaign: relanzar,
    })

    await metrics.time("update_status", async () => {
      await updateCampaignStatus(campaignId, "running")
    })

    await markTikTokCampaignLaunchedFromDashboard(
      result.campaignId,
      campaign.createdAt
    )

    if (campaign.country) {
      try {
        await setTikTokCampaignCountry({
          campaignId: result.campaignId,
          country: campaign.country,
        })
      } catch (error) {
        console.error("[launch] no se pudo guardar el país", error)
      }
    }

    const metricsSnapshot = metrics.finish()
    logLaunchMetrics(campaignId, metricsSnapshot)

    const summary: LaunchFromCampaignSummary = {
      campaignId: campaign.id,
      campaignName: campaign.name,
      adGroupCount: result.adGroupCount,
      videosStagedFromBlob: staged.staged,
      result,
      metrics: metricsSnapshot,
    }

    return {
      message: formatLaunchFromCampaignMessage(summary),
      summary,
    }
  } catch (rawError) {
    const error =
      isLocationUnavailableError(rawError) && launchCountry
        ? new Error(countryUnavailableMessage(launchCountry, null))
        : rawError
    setLaunchProgress(campaignId, {
      stage: "error",
      current: 0,
      total: metrics.counters.adgroupsTotal,
      message:
        error instanceof Error
          ? error.message
          : launchProgressMessage("error", 0, metrics.counters.adgroupsTotal),
    })
    throw error
  } finally {
    stagedCleanup?.()
    setTimeout(() => clearLaunchProgress(campaignId), 60_000)
  }
}
