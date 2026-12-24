"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useMemo, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  RiArrowLeftLine,
  RiDeleteBinLine,
  RiRocketLine,
  RiSaveLine,
} from "@remixicon/react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { runServerAction } from "@/lib/server-action"
import type {
  ABODynamicFieldErrors,
  ABOStrategyConfig,
  CBODynamicFieldErrors,
  CBOStrategyConfig,
} from "@/lib/config/tiktok-strategies"
import type { TikTokStrategyId } from "@/lib/config/tiktok-strategies"
import { canDeleteCampaign, type CampaignStatus } from "@/lib/campaigns/status"
import {
  deleteCampaignAction,
  getCampaignByIdAction,
  listTikTokStrategiesAction,
  updateCampaignDetailAction,
  updateCampaignStrategyAction,
} from "../_actions/campaigns"
import {
  CAMPAIGN_COUNTRY_LABELS,
  type CampaignCountryValue,
} from "@/lib/services/campaign-country.shared"
import { CampaignCountrySelect } from "./campaign-country-select"
import { CampaignDeleteDialog } from "./campaign-delete-dialog"
import { CampaignGeneralSection } from "./campaign-general-section"
import { CampaignLaunchDialog } from "./campaign-launch-dialog"
import {
  AboStrategyForm,
  type AboStrategyFormPayload,
} from "./strategies/abo-strategy-form"
import {
  CboStrategyForm,
  type CboStrategyFormPayload,
} from "./strategies/cbo-strategy-form"

interface CampaignDetailContentProps {
  campaignId: string
}

export function CampaignDetailContent({ campaignId }: CampaignDetailContentProps) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [pendingName, setPendingName] = useState("")
  const [pendingStatus, setPendingStatus] = useState<CampaignStatus>("draft")
  const [pendingCountry, setPendingCountry] = useState<CampaignCountryValue | "">("")
  const [pendingVariantId, setPendingVariantId] = useState("")
  const [pendingVariantName, setPendingVariantName] = useState("")
  const [pendingPixelId, setPendingPixelId] = useState("")
  const [pendingAuthCode, setPendingAuthCode] = useState("")
  const [pendingTikTokVideoIds, setPendingTikTokVideoIds] = useState<string[]>([])
  const [pendingAbo, setPendingAbo] = useState<AboStrategyFormPayload | null>(null)
  const [pendingCbo, setPendingCbo] = useState<CboStrategyFormPayload | null>(null)
  const [isStrategyValid, setIsStrategyValid] = useState(true)
  const [strategyErrors, setStrategyErrors] = useState<
    ABODynamicFieldErrors | CBODynamicFieldErrors
  >({})
  const [saveNotice, setSaveNotice] = useState<string | null>(null)
  const [launchDialogOpen, setLaunchDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [landingSlotEl, setLandingSlotEl] = useState<HTMLDivElement | null>(
    null
  )

  const {
    data: campaign,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["campaign", campaignId],
    queryFn: async () => {
      const result = await runServerAction(getCampaignByIdAction(campaignId))
      if (!result) throw new Error("Campaña no encontrada")
      return result
    },
    staleTime: 30 * 1000,
  })

  const { data: strategies = [] } = useQuery({
    queryKey: ["tiktok-strategies"],
    queryFn: () => runServerAction(listTikTokStrategiesAction()),
    staleTime: 60 * 60 * 1000,
  })

  useEffect(() => {
    if (!campaign) return

    setPendingName(campaign.name)
    setPendingStatus(campaign.status)
    setPendingCountry(campaign.country ?? "")

    if (campaign.strategy === "ABO") {
      const config = campaign.config as ABOStrategyConfig
      setPendingAbo({
        dynamic: config.dynamic,
        landingPages: config.landingPages,
        creatives: config.creatives,
      })
      setPendingCbo(null)
      setPendingVariantId(config.dynamic.variantId)
      setPendingVariantName(config.dynamic.variantName)
      setPendingPixelId(config.campaign.pixel_id)
      setPendingAuthCode(config.campaign.auth_code ?? "")
      setPendingTikTokVideoIds(config.dynamic.selectedTikTokVideoIds ?? [])
      return
    }

    if (campaign.strategy === "CBO") {
      const config = campaign.config as CBOStrategyConfig
      setPendingCbo({
        dynamic: config.dynamic,
        landingPages: config.landingPages,
        creatives: config.creatives,
      })
      setPendingAbo(null)
      setPendingVariantId(config.dynamic.variantId)
      setPendingVariantName(config.dynamic.variantName)
      setPendingPixelId(config.campaign.pixel_id)
      setPendingAuthCode(config.campaign.auth_code ?? "")
      setPendingTikTokVideoIds(config.dynamic.selectedTikTokVideoIds ?? [])
    }
  }, [campaign])

  const isDirty = useMemo(() => {
    if (!campaign) return false

    const generalDirty =
      pendingName.trim() !== campaign.name ||
      pendingStatus !== campaign.status ||
      pendingCountry !== (campaign.country ?? "")

    if (campaign.strategy === "ABO" && pendingAbo) {
      const config = campaign.config as ABOStrategyConfig
      const dynamic = config.dynamic

      const pixelDirty = pendingPixelId !== config.campaign.pixel_id
      const authDirty =
        pendingAuthCode.trim() !== (config.campaign.auth_code ?? "").trim()
      const tikTokVideosDirty =
        pendingTikTokVideoIds.join(",") !==
        (config.dynamic.selectedTikTokVideoIds ?? []).join(",")

      const strategyDirty =
        pendingVariantId !== dynamic.variantId ||
        pendingVariantName !== dynamic.variantName ||
        pendingAbo.dynamic.budgetPerAdgroup !== dynamic.budgetPerAdgroup ||
        pendingAbo.dynamic.autoCreateAdgroupsFromCreatives !==
          dynamic.autoCreateAdgroupsFromCreatives ||
        pendingAbo.dynamic.landingPageId !== dynamic.landingPageId ||
        pendingAbo.dynamic.landingPageUrl !== dynamic.landingPageUrl ||
        pendingAbo.dynamic.adText !== dynamic.adText ||
        pendingAbo.dynamic.selectedCreativeIds.join(",") !==
          dynamic.selectedCreativeIds.join(",") ||
        pendingAbo.landingPages.map((p) => p.url).join("|") !==
          config.landingPages.map((p) => p.url).join("|")

      return generalDirty || pixelDirty || authDirty || tikTokVideosDirty || strategyDirty
    }

    if (campaign.strategy === "CBO" && pendingCbo) {
      const config = campaign.config as CBOStrategyConfig
      const dynamic = config.dynamic

      const pixelDirty = pendingPixelId !== config.campaign.pixel_id
      const authDirty =
        pendingAuthCode.trim() !== (config.campaign.auth_code ?? "").trim()
      const tikTokVideoDirty =
        pendingTikTokVideoIds.join(",") !==
        (config.dynamic.selectedTikTokVideoIds ?? []).join(",")

      const strategyDirty =
        pendingVariantId !== dynamic.variantId ||
        pendingVariantName !== dynamic.variantName ||
        pendingCbo.dynamic.campaignBudget !== dynamic.campaignBudget ||
        pendingCbo.dynamic.selectedPresetIds.join(",") !==
          dynamic.selectedPresetIds.join(",") ||
        pendingCbo.dynamic.selectedCreativeIds.join(",") !==
          dynamic.selectedCreativeIds.join(",") ||
        pendingCbo.dynamic.landingPageId !== dynamic.landingPageId ||
        pendingCbo.dynamic.landingPageUrl !== dynamic.landingPageUrl ||
        pendingCbo.dynamic.adText !== dynamic.adText ||
        pendingCbo.landingPages.map((p) => p.url).join("|") !==
          config.landingPages.map((p) => p.url).join("|")

      return generalDirty || pixelDirty || authDirty || tikTokVideoDirty || strategyDirty
    }

    return generalDirty
  }, [
    campaign,
    pendingAbo,
    pendingCbo,
    pendingAuthCode,
    pendingCountry,
    pendingName,
    pendingPixelId,
    pendingStatus,
    pendingTikTokVideoIds,
    pendingVariantId,
    pendingVariantName,
  ])

  const handleAboChange = useCallback((payload: AboStrategyFormPayload) => {
    setPendingAbo(payload)
    setSaveNotice(null)
  }, [])

  const handleCboChange = useCallback((payload: CboStrategyFormPayload) => {
    setPendingCbo(payload)
    setSaveNotice(null)
  }, [])

  const handleAboValidationChange = useCallback(
    (valid: boolean, errors: ABODynamicFieldErrors) => {
      setIsStrategyValid(valid)
      setStrategyErrors(errors)
    },
    []
  )

  const handleCboValidationChange = useCallback(
    (valid: boolean, errors: CBODynamicFieldErrors) => {
      setIsStrategyValid(valid)
      setStrategyErrors(errors)
    },
    []
  )

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!campaign) throw new Error("Campaña no encontrada")

      return runServerAction(
        updateCampaignDetailAction({
          campaignId,
          name: pendingName.trim(),
          status: pendingStatus,
          pixelId: pendingPixelId,
          authCode: pendingAuthCode.trim(),
          country: pendingCountry || null,
          ...(campaign.strategy === "ABO" && pendingAbo
            ? {
                aboDynamic: {
                  ...pendingAbo.dynamic,
                  variantId: pendingVariantId,
                  variantName: pendingVariantName,
                  selectedTikTokVideoIds: pendingTikTokVideoIds,
                },
                aboLandingPages: pendingAbo.landingPages,
                aboCreatives: pendingAbo.creatives,
              }
            : {}),
          ...(campaign.strategy === "CBO" && pendingCbo
            ? {
                cboDynamic: {
                  ...pendingCbo.dynamic,
                  variantId: pendingVariantId,
                  variantName: pendingVariantName,
                  selectedTikTokVideoIds: pendingTikTokVideoIds,
                },
                cboLandingPages: pendingCbo.landingPages,
                cboCreatives: pendingCbo.creatives,
              }
            : {}),
        })
      )
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(["campaign", campaignId], updated)
      void queryClient.invalidateQueries({ queryKey: ["campaigns"] })
      setSaveNotice("Cambios guardados")
    },
  })

  const strategyMutation = useMutation({
    mutationFn: async (strategy: TikTokStrategyId) =>
      runServerAction(
        updateCampaignStrategyAction({
          campaignId,
          strategy,
        })
      ),
    onSuccess: (updated) => {
      queryClient.setQueryData(["campaign", campaignId], updated)
      void queryClient.invalidateQueries({ queryKey: ["campaigns"] })
      setSaveNotice("Estrategia actualizada")
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async () => runServerAction(deleteCampaignAction(campaignId)),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["campaigns"] })
      void queryClient.invalidateQueries({ queryKey: ["campaigns-kanban"] })
      queryClient.removeQueries({ queryKey: ["campaign", campaignId] })
      router.push("/campaigns")
    },
  })

  const handleLaunchSuccess = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ["campaign", campaignId] })
    void queryClient.invalidateQueries({ queryKey: ["campaigns"] })
    setSaveNotice("Campaña publicada en TikTok")
  }, [campaignId, queryClient])

  if (isLoading) {
    return (
      <div className="flex w-full flex-col gap-6 p-6 lg:p-8">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-10 w-full max-w-xl" />
        <Skeleton className="h-64 w-full max-w-3xl" />
      </div>
    )
  }

  if (isError || !campaign) {
    return (
      <div className="flex w-full flex-col gap-4 p-6 lg:p-8">
        <Button variant="ghost" size="sm" className="w-fit" asChild>
          <Link href="/campaigns">
            <RiArrowLeftLine className="size-4" />
            Volver al kanban
          </Link>
        </Button>
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error instanceof Error ? error.message : "Campaña no encontrada"}
        </div>
      </div>
    )
  }

  const aboConfig =
    campaign.strategy === "ABO" ? (campaign.config as ABOStrategyConfig) : null
  const cboConfig =
    campaign.strategy === "CBO" ? (campaign.config as CBOStrategyConfig) : null

  const hasValidStrategyConfig =
    campaign.strategy === "ABO"
      ? pendingAbo !== null && isStrategyValid
      : campaign.strategy === "CBO"
        ? pendingCbo !== null && isStrategyValid
        : false

  const canSave =
    isDirty &&
    pendingName.trim().length > 0 &&
    pendingPixelId.trim().length > 0 &&
    hasValidStrategyConfig &&
    !saveMutation.isPending &&
    !strategyMutation.isPending

  const canLaunchByStatus =
    campaign.status === "draft" ||
    campaign.status === "ready" ||
    campaign.status === "running"

  const canLaunch =
    !isDirty &&
    Boolean(campaign.country) &&
    (campaign.strategy === "ABO" || campaign.strategy === "CBO") &&
    canLaunchByStatus &&
    hasValidStrategyConfig &&
    !saveMutation.isPending &&
    !strategyMutation.isPending

  const launchBlockedReason = (() => {
    if (canLaunch) return null
    if (saveMutation.isPending || strategyMutation.isPending) {
      return "Esperá a que terminen los cambios…"
    }
    if (isDirty) return "Guardá los cambios antes de lanzar"
    if (!campaign.country) return "Elegí el país antes de lanzar"
    if (campaign.strategy !== "ABO" && campaign.strategy !== "CBO") {
      return "Solo se puede lanzar con estrategia ABO o CBO"
    }
    if (!canLaunchByStatus) {
      return "Solo se puede lanzar en Borrador, Listo o En curso"
    }
    if (!isStrategyValid) {
      return (
        Object.values(strategyErrors)[0] ??
        `Revisá la configuración ${campaign.strategy}`
      )
    }
    return null
  })()

  const showDelete = canDeleteCampaign(campaign.status)

  return (
    <div className="flex w-full flex-col gap-6 p-6 lg:p-8">
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,48rem)_minmax(16rem,1fr)_minmax(20rem,28rem)]">
        <div className="flex min-w-0 flex-col gap-6 lg:col-start-1 lg:row-start-1">
          <div className="space-y-2">
            <Button variant="ghost" size="sm" className="h-8 px-2" asChild>
              <Link href="/campaigns">
                <RiArrowLeftLine className="size-4" />
                Campaigns
              </Link>
            </Button>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                {pendingName.trim() || campaign.name}
              </h1>
              <p className="text-sm text-muted-foreground">
                Estrategia: {campaign.strategy}
                {" · "}País:{" "}
                {campaign.country
                  ? CAMPAIGN_COUNTRY_LABELS[campaign.country]
                  : "sin elegir"}
              </p>
            </div>
          </div>

          {saveNotice ? (
            <p className="text-sm text-emerald-600 dark:text-emerald-400">
              {saveNotice}
            </p>
          ) : null}

          {saveMutation.isError ? (
            <p className="text-sm text-destructive">
              {saveMutation.error instanceof Error
                ? saveMutation.error.message
                : "No se pudo guardar"}
            </p>
          ) : null}

          {deleteMutation.isError ? (
            <p className="text-sm text-destructive">
              {deleteMutation.error instanceof Error
                ? deleteMutation.error.message
                : "No se pudo eliminar"}
            </p>
          ) : null}
        </div>

        <div className="min-w-0 max-lg:order-2 lg:col-start-1 lg:row-start-2">
          <CampaignGeneralSection
            name={pendingName}
            status={pendingStatus}
            pixelId={pendingPixelId}
            selectedTikTokVideoIds={pendingTikTokVideoIds}
            disabled={saveMutation.isPending || strategyMutation.isPending}
            onNameChange={(name) => {
              setPendingName(name)
              setSaveNotice(null)
            }}
            onStatusChange={(status) => {
              setPendingStatus(status)
              setSaveNotice(null)
            }}
            onPixelIdChange={(pixelId) => {
              setPendingPixelId(pixelId)
              setSaveNotice(null)
            }}
            onSelectedTikTokVideoIdsChange={(ids) => {
              setPendingTikTokVideoIds(ids)
              setSaveNotice(null)
            }}
          />
        </div>

        <section className="flex min-w-0 w-full flex-col gap-4 rounded-xl border bg-muted/10 p-4 max-lg:order-3 lg:col-start-2 lg:row-start-2">
            <div>
              <h2 className="text-sm font-semibold">Estrategia</h2>
              <p className="text-xs text-muted-foreground">
                Configuración específica según la estrategia seleccionada.
              </p>
            </div>

            <div className="space-y-2">
              <label htmlFor="campaign-strategy" className="text-sm font-medium">
                Tipo de estrategia
              </label>
              <select
                id="campaign-strategy"
                className="border-input bg-background flex h-9 w-full rounded-md border px-3 text-sm shadow-xs focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] focus-visible:outline-none"
                value={campaign.strategy}
                disabled={strategyMutation.isPending || saveMutation.isPending}
                onChange={(event) => {
                  const nextStrategy = event.target.value as TikTokStrategyId
                  if (nextStrategy === campaign.strategy) return
                  strategyMutation.mutate(nextStrategy)
                }}
              >
                {strategies.map((strategy) => (
                  <option key={strategy.id} value={strategy.id}>
                    {strategy.label}
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground">
                {
                  strategies.find((entry) => entry.id === campaign.strategy)
                    ?.description
                }
              </p>
            </div>

            <CampaignCountrySelect
              id="campaign-detail-country"
              value={pendingCountry}
              disabled={saveMutation.isPending || strategyMutation.isPending}
              onChange={(country) => {
                setPendingCountry(country)
                setSaveNotice(null)
              }}
            />

            {campaign.strategy === "ABO" && aboConfig && pendingAbo ? (
              <>
                <AboStrategyForm
                  key={`${campaign.id}-${campaign.updatedAt.toISOString()}`}
                  config={aboConfig}
                  variantId={pendingVariantId}
                  variantName={pendingVariantName}
                  selectedTikTokVideoIds={pendingTikTokVideoIds}
                  disabled={saveMutation.isPending || strategyMutation.isPending}
                  landingPortalTarget={landingSlotEl}
                  onChange={handleAboChange}
                  onValidationChange={handleAboValidationChange}
                />
                {!isStrategyValid ? (
                  <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                    {Object.values(strategyErrors)[0] ??
                      "Revisa la configuración ABO"}
                  </div>
                ) : null}
              </>
            ) : null}

            {campaign.strategy === "CBO" && cboConfig && pendingCbo ? (
              <>
                <CboStrategyForm
                  key={`${campaign.id}-${campaign.updatedAt.toISOString()}`}
                  config={cboConfig}
                  variantId={pendingVariantId}
                  variantName={pendingVariantName}
                  selectedTikTokVideoIds={pendingTikTokVideoIds}
                  disabled={saveMutation.isPending || strategyMutation.isPending}
                  landingPortalTarget={landingSlotEl}
                  onChange={handleCboChange}
                  onValidationChange={handleCboValidationChange}
                />
                {!isStrategyValid ? (
                  <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                    {Object.values(strategyErrors)[0] ??
                      "Revisa la configuración CBO"}
                  </div>
                ) : null}
              </>
            ) : null}
        </section>

        <div className="flex flex-col items-stretch gap-1 max-lg:order-4 sm:items-end lg:col-start-3 lg:row-start-1">
            <div className="flex flex-wrap gap-2 sm:justify-end">
              {showDelete ? (
                <Button
                  type="button"
                  variant="outline"
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                  disabled={
                    saveMutation.isPending ||
                    strategyMutation.isPending ||
                    deleteMutation.isPending
                  }
                  onClick={() => setDeleteDialogOpen(true)}
                >
                  <RiDeleteBinLine className="size-4" />
                  Eliminar
                </Button>
              ) : null}
              <Button
                type="button"
                variant="outline"
                disabled={!canLaunch}
                onClick={() => setLaunchDialogOpen(true)}
              >
                <RiRocketLine className="size-4" />
                Lanzar en TikTok
              </Button>
              <Button
                type="button"
                disabled={!canSave}
                onClick={() => saveMutation.mutate()}
              >
                <RiSaveLine className="size-4" />
                Guardar
              </Button>
            </div>
            {launchBlockedReason ? (
              <p className="text-muted-foreground text-xs sm:text-right">
                {launchBlockedReason}
              </p>
            ) : null}
        </div>
        <div
          ref={setLandingSlotEl}
          className="min-w-0 max-lg:order-5 lg:sticky lg:top-4 lg:col-start-3 lg:row-start-2"
        />
      </div>

      <CampaignLaunchDialog
        campaignId={campaignId}
        open={launchDialogOpen}
        onOpenChange={setLaunchDialogOpen}
        onLaunchSuccess={handleLaunchSuccess}
      />

      {showDelete ? (
        <CampaignDeleteDialog
          open={deleteDialogOpen}
          onOpenChange={setDeleteDialogOpen}
          campaignName={pendingName.trim() || campaign.name}
          isPending={deleteMutation.isPending}
          onConfirm={() => deleteMutation.mutate()}
        />
      ) : null}
    </div>
  )
}
