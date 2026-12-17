"use client"

import type { ColumnDef } from "@tanstack/react-table"
import { RiArchiveLine, RiInformationLine, RiStackLine } from "@remixicon/react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { CampaignRow } from "@/lib/services/meta/types"
import { SortableHeader } from "./sortable-header"
import type { CampaignColumnMeta } from "./types"
import {
  formatCurrency,
  META_DASHBOARD_CURRENCY,
  type CurrencyCode,
} from "@/lib/format"
import {
  formatNumber,
  formatPercent,
  getCostPerResultCellClassName,
} from "./utils"
import { getTikTokCampaignManageColumns } from "@/app/(app)/tiktok/_components/tiktok-campaign-manage-columns"
import { TikTokCampaignBudgetCell } from "@/app/(app)/tiktok/_components/tiktok-campaign-budget-cell"
import { MetaCampaignLandingUrlsButton } from "./meta-campaign-landing-urls-button"
import { CampaignProductLinkControl } from "./meta-campaign-product-link"
import { TikTokCampaignLandingUrlsButton } from "@/app/(app)/tiktok/_components/tiktok-campaign-landing-urls-button"
import type { CampaignOriginPlatform } from "@/lib/services/campaign-origin.shared"
import { TikTokCampaignLaunchSourceLabel } from "@/app/(app)/tiktok/_components/tiktok-campaign-launch-source-label"
import { TikTokCampaignOriginLabel } from "@/app/(app)/tiktok/_components/tiktok-campaign-origin-label"
import { TikTokCampaignCountryLabel } from "@/app/(app)/tiktok/_components/tiktok-campaign-country-label"
import { MetaCampaignOriginLabel } from "./meta-campaign-origin-label"

function columnMeta(
  label: string,
  align: CampaignColumnMeta["align"] = "right"
): CampaignColumnMeta {
  return { label, align }
}

interface GetCampaignColumnsOptions {
  expandedCampaignIds: Set<string>
  onToggleAdSets: (campaignId: string) => void
  onOpenDetails: (campaign: CampaignRow) => void
  currency?: CurrencyCode
  /** Gasto y CPA (puede diferir de `currency`, p. ej. PEN presupuesto/CPC y COP gasto). */
  metricsCurrency?: CurrencyCode
  enableTikTokManage?: boolean
  enableMetaExtendedMetrics?: boolean
  metaLandingUrlsLoading?: boolean
  extendedMetricsLoading?: boolean
  /** Etiqueta IA / Reutilizado (Meta o TikTok). */
  originPlatform?: CampaignOriginPlatform
  /** Archivar / sacar de una lista contextual (p. ej. Pausados recuperables). */
  onArchiveCampaign?: (campaign: CampaignRow) => void
}

export function getCampaignColumns({
  expandedCampaignIds,
  onToggleAdSets,
  onOpenDetails,
  currency = META_DASHBOARD_CURRENCY,
  metricsCurrency = currency,
  enableTikTokManage = false,
  enableMetaExtendedMetrics = false,
  metaLandingUrlsLoading = false,
  extendedMetricsLoading = false,
  originPlatform,
  onArchiveCampaign,
}: GetCampaignColumnsOptions): ColumnDef<CampaignRow>[] {
  const manageColumns = enableTikTokManage ? getTikTokCampaignManageColumns() : []
  const showLifetimeMetrics = enableTikTokManage || enableMetaExtendedMetrics
  const showLandingUrls = enableTikTokManage || enableMetaExtendedMetrics
  const usePurchaseLabels = enableTikTokManage || enableMetaExtendedMetrics
  const showAddToCart =
    !enableTikTokManage && !enableMetaExtendedMetrics && currency === META_DASHBOARD_CURRENCY

  const dataColumns: ColumnDef<CampaignRow>[] = [
    {
      id: "name",
      accessorKey: "name",
      meta: columnMeta("Campaña", "left"),
      header: (context) => (
        <SortableHeader
          context={context}
          label="Campaña"
          align="left"
          className="pl-3"
        />
      ),
      cell: ({ row }) => {
        const isActive = row.original.status === "ACTIVE"
        return (
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 py-0.5 pl-3 font-medium">
            <div className="flex min-w-0 items-start gap-2">
            <div
              className={cn(
                "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                isActive ? "bg-blue-500" : "bg-gray-400"
              )}
              title={
                !enableTikTokManage
                  ? isActive
                    ? "Campaña activa"
                    : "Campaña desactivada"
                  : undefined
              }
            />
            <span className="whitespace-normal break-words leading-snug">
              {row.original.name}
            </span>
            </div>
            {originPlatform === "tiktok" && row.original.id ? (
              <TikTokCampaignLaunchSourceLabel campaignId={row.original.id} />
            ) : null}
            {originPlatform === "tiktok" && row.original.id ? (
              <TikTokCampaignOriginLabel campaignId={row.original.id} />
            ) : null}
            {originPlatform === "tiktok" && row.original.id ? (
              <TikTokCampaignCountryLabel campaignId={row.original.id} />
            ) : null}
            {originPlatform === "meta" && row.original.id ? (
              <MetaCampaignOriginLabel campaignId={row.original.id} />
            ) : null}
            {row.original.id ? (
              <CampaignProductLinkControl
                campaignId={row.original.id}
                campaignName={row.original.name}
                platform={enableTikTokManage ? "tiktok" : "meta"}
              />
            ) : null}
          </div>
        )
      },
    },
    {
      id: "spend",
      accessorKey: "spend",
      meta: columnMeta("Gasto"),
      header: (context) => <SortableHeader context={context} label="Gasto" />,
      cell: ({ row }) => (
        <div className="text-right">
          {formatCurrency(row.original.spend, metricsCurrency)}
        </div>
      ),
    },
    {
      id: "impressions",
      accessorKey: "impressions",
      meta: columnMeta("Impresiones"),
      header: (context) => (
        <SortableHeader context={context} label="Impresiones" />
      ),
      cell: ({ row }) => (
        <div className="text-right">
          {formatNumber(row.original.impressions)}
        </div>
      ),
    },
    ...(enableTikTokManage
      ? [
          {
            id: "budget",
            enableSorting: false,
            enableHiding: false,
            meta: columnMeta("Presupuesto"),
            header: (context) => (
              <SortableHeader context={context} label="Presupuesto" />
            ),
            cell: ({ row }) => {
              if (!row.original.id) return null
              return <TikTokCampaignBudgetCell campaign={row.original} />
            },
          } satisfies ColumnDef<CampaignRow>,
        ]
      : []),
    {
      id: "adSetsCount",
      accessorKey: "adSetsCount",
      meta: columnMeta("Conjuntos"),
      header: (context) => (
        <SortableHeader context={context} label="Conjuntos" />
      ),
      cell: ({ row }) => (
        <div className="text-right">{row.original.adSetsCount}</div>
      ),
    },
    {
      id: "activeAdsCount",
      accessorKey: "activeAdsCount",
      meta: columnMeta("Conj. activos"),
      header: (context) => (
        <SortableHeader context={context} label="Conj. activos" />
      ),
      cell: ({ row }) => (
        <div className="text-right">
          <span
            className={cn(
              row.original.activeAdsCount > 0 && "font-medium text-orange-500"
            )}
          >
            {row.original.activeAdsCount}
          </span>
        </div>
      ),
    },
    {
      id: "ctr",
      accessorKey: "ctr",
      meta: columnMeta("CTR"),
      header: (context) => <SortableHeader context={context} label="CTR" />,
      cell: ({ row }) => (
        <div className="text-right text-red-500">
          {formatPercent(row.original.ctr)}
        </div>
      ),
    },
    {
      id: "cpc",
      accessorKey: "cpc",
      meta: columnMeta("CPC"),
      header: (context) => <SortableHeader context={context} label="CPC" />,
      cell: ({ row }) => (
        <div className="text-right">
          {formatCurrency(row.original.cpc, currency)}
        </div>
      ),
    },
    {
      id: "results",
      accessorKey: "results",
      meta: columnMeta(usePurchaseLabels ? "Compras" : "Resultados"),
      header: (context) => (
        <SortableHeader
          context={context}
          label={usePurchaseLabels ? "Compras" : "Resultados"}
        />
      ),
      cell: ({ row }) => (
        <div className="text-right">
          {row.original.results > 0 ? formatNumber(row.original.results) : "-"}
        </div>
      ),
    },
    {
      id: "costPerResult",
      accessorKey: "costPerResult",
      meta: columnMeta(usePurchaseLabels ? "CPA" : "Costo/Res"),
      header: (context) => (
        <SortableHeader
          context={context}
          label={usePurchaseLabels ? "CPA" : "Costo/Res"}
        />
      ),
      cell: ({ row }) => {
        const { costPerResult } = row.original
        const highlight = getCostPerResultCellClassName(
          costPerResult,
          metricsCurrency
        )

        return (
          <div className={cn("-m-2 p-2 text-right", highlight)}>
            {costPerResult > 0
              ? formatCurrency(costPerResult, metricsCurrency)
              : "-"}
          </div>
        )
      },
    },
    ...(!enableTikTokManage
      ? [
          {
            id: "leads",
            accessorKey: "leads",
            meta: columnMeta("Clientes potenciales"),
            header: (context) => (
              <span title="Leads / clientes potenciales en el periodo">
                <SortableHeader
                  context={context}
                  label="Clientes potenciales"
                />
              </span>
            ),
            cell: ({ row }) => (
              <div className="text-right">
                {(row.original.leads ?? 0) > 0
                  ? formatNumber(row.original.leads ?? 0)
                  : "-"}
              </div>
            ),
          } satisfies ColumnDef<CampaignRow>,
          {
            id: "costPerLead",
            accessorKey: "costPerLead",
            meta: columnMeta("CPL"),
            header: (context) => (
              <span title="Costo por cliente potencial (lead)">
                <SortableHeader context={context} label="CPL" />
              </span>
            ),
            cell: ({ row }) => {
              const cpl = row.original.costPerLead ?? 0
              const highlight = getCostPerResultCellClassName(cpl, currency)
              return (
                <div className={cn("-m-2 p-2 text-right", highlight)}>
                  {cpl > 0 ? formatCurrency(cpl, currency) : "-"}
                </div>
              )
            },
          } satisfies ColumnDef<CampaignRow>,
        ]
      : []),
    ...(showLifetimeMetrics
      ? [
          {
            id: "purchases7d",
            accessorKey: "purchases7d",
            meta: columnMeta("Ventas 7d"),
            header: (context) => (
              <span title="Compras en los últimos 7 días">
                <SortableHeader context={context} label="Ventas 7d" />
              </span>
            ),
            cell: ({ row }) => (
              <div className="text-right">
                {extendedMetricsLoading &&
                row.original.purchases7d === undefined ? (
                  <span className="text-muted-foreground">…</span>
                ) : (row.original.purchases7d ?? 0) > 0 ? (
                  formatNumber(row.original.purchases7d ?? 0)
                ) : (
                  "-"
                )}
              </div>
            ),
          } satisfies ColumnDef<CampaignRow>,
          {
            id: "cpa7d",
            accessorKey: "cpa7d",
            meta: columnMeta("CPA 7d"),
            header: (context) => (
              <span title="CPA en los últimos 7 días (sin columna de gasto)">
                <SortableHeader context={context} label="CPA 7d" />
              </span>
            ),
            cell: ({ row }) => {
              const cpa7d = row.original.cpa7d ?? 0
              const highlight = getCostPerResultCellClassName(
                cpa7d,
                metricsCurrency
              )
              return (
                <div className={cn("-m-2 p-2 text-right", highlight)}>
                  {extendedMetricsLoading &&
                  row.original.cpa7d === undefined ? (
                    <span className="text-muted-foreground">…</span>
                  ) : cpa7d > 0 ? (
                    formatCurrency(cpa7d, metricsCurrency)
                  ) : (
                    "-"
                  )}
                </div>
              )
            },
          } satisfies ColumnDef<CampaignRow>,
          {
            id: "totalPurchases",
            accessorKey: "totalPurchases",
            meta: {
              ...columnMeta("Total ventas"),
              description: "Compras acumuladas (~365 días)",
            },
            header: (context) => (
              <span title="Compras acumuladas en los últimos ~365 días">
                <SortableHeader context={context} label="Total ventas" />
              </span>
            ),
            cell: ({ row }) => (
              <div className="text-right font-medium">
                {extendedMetricsLoading &&
                row.original.totalPurchases === undefined ? (
                  <span className="text-muted-foreground">…</span>
                ) : (row.original.totalPurchases ?? 0) > 0 ? (
                  formatNumber(row.original.totalPurchases ?? 0)
                ) : (
                  "-"
                )}
              </div>
            ),
          } satisfies ColumnDef<CampaignRow>,
          {
            id: "totalSpend",
            accessorKey: "totalSpend",
            meta: {
              ...columnMeta("Gasto total"),
              description: "Gasto acumulado (~365 días)",
            },
            header: (context) => (
              <span title="Gasto acumulado en los últimos ~365 días">
                <SortableHeader context={context} label="Gasto total" />
              </span>
            ),
            cell: ({ row }) => (
              <div className="text-right">
                {(row.original.totalSpend ?? 0) > 0
                  ? formatCurrency(
                      row.original.totalSpend ?? 0,
                      metricsCurrency
                    )
                  : "-"}
              </div>
            ),
          } satisfies ColumnDef<CampaignRow>,
          {
            id: "totalCpa",
            accessorKey: "totalCpa",
            meta: {
              ...columnMeta("CPA total"),
              description: "CPA sobre totales (~365 días)",
            },
            header: (context) => (
              <span title="Gasto total ÷ total ventas (~365 días)">
                <SortableHeader context={context} label="CPA total" />
              </span>
            ),
            cell: ({ row }) => {
              const totalCpa = row.original.totalCpa ?? 0
              const highlight = getCostPerResultCellClassName(
                totalCpa,
                metricsCurrency
              )
              return (
                <div className={cn("-m-2 p-2 text-right", highlight)}>
                  {totalCpa > 0
                    ? formatCurrency(totalCpa, metricsCurrency)
                    : "-"}
                </div>
              )
            },
          } satisfies ColumnDef<CampaignRow>,
        ]
      : []),
    {
      id: "roas",
      accessorFn: (row) => (row.addToCart ?? 0),
      meta: columnMeta(showAddToCart ? "Agreg. carrito" : "ROAS"),
      header: (context) => (
        <SortableHeader
          context={context}
          label={showAddToCart ? "Agreg. carrito" : "ROAS"}
        />
      ),
      cell: ({ row }) => (
        <div className="text-right">
          {showAddToCart ? (
            (row.original.addToCart ?? 0) > 0 ? (
              formatNumber(row.original.addToCart ?? 0)
            ) : (
              "-"
            )
          ) : row.original.roas > 0 ? (
            `${row.original.roas.toFixed(2)}x`
          ) : (
            "-"
          )}
        </div>
      ),
    },
    {
      id: "actions",
      enableSorting: false,
      enableHiding: false,
      meta: columnMeta("Acciones"),
      header: () => <span className="sr-only">Acciones</span>,
      cell: ({ row }) => {
        const campaignId = row.original.id
        const isExpanded = expandedCampaignIds.has(campaignId)
        const hasValidId = Boolean(campaignId)

        return (
          <div className="flex items-center justify-end gap-1 pr-3">
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => onToggleAdSets(campaignId)}
              disabled={!hasValidId}
              aria-expanded={isExpanded}
              aria-label={
                isExpanded
                  ? "Ocultar conjuntos de la campaña"
                  : "Ver conjuntos de la campaña"
              }
              title={
                hasValidId
                  ? isExpanded
                    ? "Ocultar conjuntos"
                    : "Ver conjuntos"
                  : "Campaña sin identificador"
              }
            >
              <RiStackLine data-icon="inline-start" />
            </Button>
            {showLandingUrls && enableMetaExtendedMetrics && row.original.id ? (
              <MetaCampaignLandingUrlsButton
                urls={row.original.landingUrls ?? []}
                campaignId={row.original.id}
                campaignName={row.original.name}
                globalUrlsLoading={metaLandingUrlsLoading}
              />
            ) : null}
            {showLandingUrls && enableTikTokManage ? (
              <TikTokCampaignLandingUrlsButton
                urls={row.original.landingUrls ?? []}
                campaignName={row.original.name}
              />
            ) : null}
            {onArchiveCampaign ? (
              <Button
                variant="outline"
                size="icon-sm"
                onClick={() => onArchiveCampaign(row.original)}
                aria-label="Sacar de esta lista"
                title="Sacar de esta lista (p. ej. sin stock)"
              >
                <RiArchiveLine data-icon="inline-start" />
              </Button>
            ) : null}
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => onOpenDetails(row.original)}
              aria-label="Ver detalles de la campaña"
              title="Ver detalles"
            >
              <RiInformationLine data-icon="inline-start" />
            </Button>
          </div>
        )
      },
    },
  ]

  const columns = [...manageColumns, ...dataColumns]
  if (enableTikTokManage || enableMetaExtendedMetrics) {
    return columns.filter((column) => column.id !== "roas")
  }
  return columns
}
