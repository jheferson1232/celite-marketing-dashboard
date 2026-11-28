"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useCallback, useMemo, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { RiArrowLeftLine, RiSaveLine } from "@remixicon/react"
import { Button } from "@/components/ui/button"
import { runServerAction } from "@/lib/server-action"
import type {
  ABODynamicFieldErrors,
  ABOStrategyConfig,
  CBODynamicFieldErrors,
  CBOStrategyConfig,
} from "@/lib/config/tiktok-strategies"
import type { TikTokStrategyId } from "@/lib/config/tiktok-strategies"
import type { CampaignStatus } from "@/lib/campaigns/status"
import {
  CAMPAIGN_COUNTRIES,
  CAMPAIGN_COUNTRY_LABELS,
  type CampaignCountryValue,
} from "@/lib/services/campaign-country.shared"
import {
  buildEmptyABOStrategyConfig,
  buildEmptyCBOStrategyConfig,
} from "@/lib/services/campaign-strategy-builder"
import {
  createCampaignAction,
  listTikTokStrategiesAction,
} from "../_actions/campaigns"
import { CampaignGeneralSection } from "./campaign-general-section"
import {
  AboStrategyForm,
  type AboStrategyFormPayload,
} from "./strategies/abo-strategy-form"
import {
  CboStrategyForm,
  type CboStrategyFormPayload,
} from "./strategies/cbo-strategy-form"

export function CampaignCreateContent() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [pendingName, setPendingName] = useState("")
  const [pendingStatus, setPendingStatus] = useState<CampaignStatus>("draft")
  const [strategy, setStrategy] = useState<TikTokStrategyId>("ABO")
  const [country, setCountry] = useState<CampaignCountryValue>("pe")
  const [strategyFormKey, setStrategyFormKey] = useState(0)
  const [pendingVariantId, setPendingVariantId] = useState("")
  const [pendingVariantName, setPendingVariantName] = useState("")
  const [pendingAbo, setPendingAbo] = useState<AboStrategyFormPayload | null>(null)
  const [pendingCbo, setPendingCbo] = useState<CboStrategyFormPayload | null>(null)
  const [isStrategyValid, setIsStrategyValid] = useState(true)
  const [strategyErrors, setStrategyErrors] = useState<
    ABODynamicFieldErrors | CBODynamicFieldErrors
  >({})
  const [pendingPixelId, setPendingPixelId] = useState(
    () => buildEmptyABOStrategyConfig("").campaign.pixel_id
  )
  const [pendingAuthCode, setPendingAuthCode] = useState("")
  const [pendingTikTokVideoIds, setPendingTikTokVideoIds] = useState<string[]>([])
  const [landingSlotEl, setLandingSlotEl] = useState<HTMLDivElement | null>(
    null
  )

  const { data: strategies = [] } = useQuery({
    queryKey: ["tiktok-strategies"],
    queryFn: () => runServerAction(listTikTokStrategiesAction()),
    staleTime: 60 * 60 * 1000,
  })

  const aboConfig = useMemo(
    () => buildEmptyABOStrategyConfig(""),
    [strategyFormKey]
  )

  const cboConfig = useMemo(
    () => buildEmptyCBOStrategyConfig(""),
    [strategyFormKey]
  )

  const handleAboChange = useCallback((payload: AboStrategyFormPayload) => {
    setPendingAbo(payload)
  }, [])

  const handleCboChange = useCallback((payload: CboStrategyFormPayload) => {
    setPendingCbo(payload)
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

  const createMutation = useMutation({
    mutationFn: async () => {
      if (strategy === "ABO") {
        if (!pendingAbo) {
          throw new Error("Completa la configuración de la estrategia")
        }

        return runServerAction(
          createCampaignAction({
            name: pendingName.trim(),
            status: pendingStatus,
            strategy,
            pixelId: pendingPixelId,
            authCode: pendingAuthCode.trim() || undefined,
            country,
            aboDynamic: {
              ...pendingAbo.dynamic,
              variantId: pendingVariantId,
              variantName: pendingVariantName,
              selectedTikTokVideoIds: pendingTikTokVideoIds,
            },
            aboLandingPages: pendingAbo.landingPages,
            aboCreatives: pendingAbo.creatives,
          })
        )
      }

      if (strategy === "CBO") {
        if (!pendingCbo) {
          throw new Error("Completa la configuración de la estrategia")
        }

        return runServerAction(
          createCampaignAction({
            name: pendingName.trim(),
            status: pendingStatus,
            strategy,
            pixelId: pendingPixelId,
            authCode: pendingAuthCode.trim() || undefined,
            country,
            cboDynamic: {
              ...pendingCbo.dynamic,
              variantId: pendingVariantId,
              variantName: pendingVariantName,
              selectedTikTokVideoIds: pendingTikTokVideoIds,
            },
            cboLandingPages: pendingCbo.landingPages,
            cboCreatives: pendingCbo.creatives,
          })
        )
      }

      throw new Error("Estrategia no soportada")
    },
    onSuccess: (campaign) => {
      if (!campaign) return
      void queryClient.invalidateQueries({ queryKey: ["campaigns"] })
      router.push(`/campaigns/${campaign.id}`)
    },
  })

  const hasStrategyPayload =
    strategy === "ABO"
      ? pendingAbo !== null
      : strategy === "CBO"
        ? pendingCbo !== null
        : false

  const canSave =
    pendingName.trim().length > 0 &&
    pendingPixelId.trim().length > 0 &&
    (strategy === "ABO" || strategy === "CBO") &&
    hasStrategyPayload &&
    isStrategyValid &&
    !createMutation.isPending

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
                {pendingName.trim() || "Nueva campaña"}
              </h1>
              <p className="text-sm text-muted-foreground">
                Configura la campaña antes de guardarla.
              </p>
            </div>
          </div>

          {createMutation.isError ? (
            <p className="text-sm text-destructive">
              {createMutation.error instanceof Error
                ? createMutation.error.message
                : "No se pudo crear la campaña"}
            </p>
          ) : null}
        </div>

        <div className="min-w-0 max-lg:order-2 lg:col-start-1 lg:row-start-2">
          <CampaignGeneralSection
            name={pendingName}
            status={pendingStatus}
            pixelId={pendingPixelId}
            selectedTikTokVideoIds={pendingTikTokVideoIds}
            disabled={createMutation.isPending}
            onNameChange={setPendingName}
            onStatusChange={setPendingStatus}
            onPixelIdChange={setPendingPixelId}
            onSelectedTikTokVideoIdsChange={setPendingTikTokVideoIds}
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
              <label
                htmlFor="campaign-create-strategy"
                className="text-sm font-medium"
              >
                Tipo de estrategia
              </label>
              <select
                id="campaign-create-strategy"
                className="border-input bg-background flex h-9 w-full rounded-md border px-3 text-sm shadow-xs focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                value={strategy}
                disabled={createMutation.isPending}
                onChange={(event) => {
                  const nextStrategy = event.target.value as TikTokStrategyId
                  if (nextStrategy === strategy) return
                  setStrategy(nextStrategy)
                  setPendingAbo(null)
                  setPendingCbo(null)
                  setPendingVariantId("")
                  setPendingVariantName("")
                  setPendingTikTokVideoIds([])
                  setIsStrategyValid(true)
                  setStrategyErrors({})
                  setStrategyFormKey((key) => key + 1)
                }}
              >
                {strategies.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.label}
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground">
                {strategies.find((entry) => entry.id === strategy)?.description}
              </p>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="campaign-create-country"
                className="text-sm font-medium"
              >
                País
              </label>
              <select
                id="campaign-create-country"
                className="border-input bg-background flex h-9 w-full rounded-md border px-3 text-sm shadow-xs focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                value={country}
                disabled={createMutation.isPending}
                onChange={(event) =>
                  setCountry(event.target.value as CampaignCountryValue)
                }
              >
                {CAMPAIGN_COUNTRIES.map((value) => (
                  <option key={value} value={value}>
                    {CAMPAIGN_COUNTRY_LABELS[value]}
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground">
                Al lanzar, la campaña de TikTok queda etiquetada con este país.
              </p>
            </div>

            {strategy === "ABO" ? (
              <>
                <AboStrategyForm
                  key={strategyFormKey}
                  config={aboConfig as ABOStrategyConfig}
                  variantId={pendingVariantId}
                  variantName={pendingVariantName}
                  selectedTikTokVideoIds={pendingTikTokVideoIds}
                  disabled={createMutation.isPending}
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

            {strategy === "CBO" ? (
              <>
                <CboStrategyForm
                  key={strategyFormKey}
                  config={cboConfig as CBOStrategyConfig}
                  variantId={pendingVariantId}
                  variantName={pendingVariantName}
                  selectedTikTokVideoIds={pendingTikTokVideoIds}
                  disabled={createMutation.isPending}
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

        <div className="flex justify-end max-lg:order-4 lg:col-start-3 lg:row-start-1">
          <Button
            type="button"
            disabled={!canSave}
            onClick={() => createMutation.mutate()}
          >
            <RiSaveLine className="size-4" />
            {createMutation.isPending ? "Guardando…" : "Guardar"}
          </Button>
        </div>
        <div
          ref={setLandingSlotEl}
          className="min-w-0 max-lg:order-5 lg:sticky lg:top-4 lg:col-start-3 lg:row-start-2"
        />
      </div>
    </div>
  )
}
