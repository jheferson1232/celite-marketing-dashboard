"use client"

import * as React from "react"
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type SortingState,
} from "@tanstack/react-table"
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
  TableCell,
} from "@/components/ui/table"
import { cn } from "@/lib/utils"
import { useIsMobile } from "@/hooks/use-mobile"
import {
  META_DASHBOARD_CURRENCY,
  type CurrencyCode,
} from "@/lib/format"
import type {
  CampaignAdSetRow,
  CampaignRow,
  DateRange,
} from "@/lib/services/meta/types"
import { getCampaignAdSets } from "../../_actions/campaign-adsets"
import { CampaignAdSetsExpandedRow } from "./campaign-adsets-expanded-row"
import { CampaignMobileCards } from "./campaign-mobile-cards"
import { CampaignDetailsSheet } from "./campaign-details-sheet"
import { CampaignObjectiveFilters } from "./campaign-objective-filters"
import {
  CampaignProductFilter,
  useCampaignIdsForSelectedProducts,
} from "./campaign-product-filter"
import {
  CampaignOriginFilter,
  useCampaignIdsForSelectedOrigins,
  type OriginFilterValue,
} from "./campaign-origin-filter"
import {
  CampaignCountryFilter,
  useCampaignIdsForSelectedCountries,
  type CountryFilterValue,
} from "./campaign-country-filter"
import type { CampaignOriginPlatform } from "@/lib/services/campaign-origin.shared"
import { CampaignStatusFilters } from "./campaign-status-filters"
import { getCampaignColumns } from "./columns"
import { ColumnVisibilityToggle } from "./column-visibility-toggle"
import { TableEmptyState } from "./table-empty-state"
import { TableErrorState } from "./table-error-state"
import { TableSkeleton } from "./table-skeleton"
import type {
  CampaignColumnMeta,
  CampaignObjectiveFilter,
  CampaignPerformanceFilter,
  CampaignPerformanceStatus,
} from "./types"
import { isMetaCampaignObjectiveKind } from "@/lib/services/meta/campaign-objective-kind"
import {
  META_CAMPAIGNS_COLUMN_VISIBILITY_KEY,
  META_CAMPAIGNS_CONVERSIONS_COLUMN_VISIBILITY,
  META_CAMPAIGNS_DEFAULT_COLUMN_VISIBILITY,
  META_CAMPAIGNS_MESSAGES_COLUMN_VISIBILITY,
  usePersistedColumnVisibility,
} from "./use-persisted-column-visibility"
import type { VisibilityState } from "@tanstack/react-table"
import {
  getCampaignPerformanceStatus,
  getTikTokAdSetPerformanceStatus,
  getTikTokCampaignPerformanceStatus,
  hasTikTokAdSetActivityInPeriod,
  isMetaCampaignActive,
  isTikTokCampaignActiveToday,
} from "./utils"

type FetchCampaignAdSetsAction = typeof getCampaignAdSets

interface CampaignsTableProps {
  data?: CampaignRow[]
  isLoading: boolean
  error?: Error | null
  currency?: CurrencyCode
  /** Formato de gasto y CPA. Por defecto igual a `currency`. */
  metricsCurrency?: CurrencyCode
  adSetsQueryKeyPrefix?: string
  fetchCampaignAdSets?: FetchCampaignAdSetsAction
  enableTikTokManage?: boolean
  enableMetaExtendedMetrics?: boolean
  showAllCampaignsFilter?: boolean
  /** Meta: chip «activos» (azul) y «apagadas» por interruptor de campaña. */
  showMetaActiveCampaignFilter?: boolean
  metaLandingUrlsLoading?: boolean
  extendedMetricsLoading?: boolean
  extendedMetricsError?: Error | null
  columnVisibilityStorageKey?: string
  defaultColumnVisibility?: VisibilityState
  /** TikTok: chips excelente/en curso/crítico por conjunto; activos/apagadas por campaña. */
  tikTokAdSetsByCampaignId?: Record<string, CampaignAdSetRow[]>
  /** Campañas abiertas al montar (p. ej. lista de pausados del agente). */
  defaultExpandedCampaignIds?: string[]
  /** Archivar / sacar campaña de esta vista (no pausa en TikTok). */
  onArchiveCampaign?: (campaign: CampaignRow) => void
  /** Extra a la derecha del toolbar (p. ej. botón Archivados). */
  toolbarExtra?: React.ReactNode
  /** Etiqueta + filtro IA / Reutilizado (Meta o TikTok). */
  originPlatform?: CampaignOriginPlatform
  /** Rango de métricas del periodo (Gasto, Compras, CPA). Por defecto el del dashboard. */
  metricsDateRange?: DateRange
}

const EMPTY_DATA: CampaignRow[] = []

const EMPTY_STATUS_COUNTS: Record<CampaignPerformanceStatus, number> = {
  EXCELENTE: 0,
  EN_CURSO: 0,
  CRITICO: 0,
  APAGADO: 0,
}

export function CampaignsTable({
  data,
  isLoading,
  error = null,
  currency = META_DASHBOARD_CURRENCY,
  metricsCurrency = currency,
  adSetsQueryKeyPrefix,
  fetchCampaignAdSets,
  enableTikTokManage = false,
  enableMetaExtendedMetrics = false,
  showAllCampaignsFilter = false,
  showMetaActiveCampaignFilter = false,
  metaLandingUrlsLoading = false,
  extendedMetricsLoading = false,
  extendedMetricsError = null,
  columnVisibilityStorageKey = META_CAMPAIGNS_COLUMN_VISIBILITY_KEY,
  defaultColumnVisibility = enableMetaExtendedMetrics
    ? META_CAMPAIGNS_DEFAULT_COLUMN_VISIBILITY
    : {},
  tikTokAdSetsByCampaignId,
  defaultExpandedCampaignIds,
  onArchiveCampaign,
  toolbarExtra,
  originPlatform,
  metricsDateRange,
}: CampaignsTableProps) {
  const isMobile = useIsMobile()
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [selectedPerformanceFilter, setSelectedPerformanceFilter] =
    React.useState<CampaignPerformanceFilter>("ALL")
  const [selectedObjectiveFilter, setSelectedObjectiveFilter] =
    React.useState<CampaignObjectiveFilter>("ALL")
  const [expandedCampaignIds, setExpandedCampaignIds] = React.useState<
    Set<string>
  >(() => new Set(defaultExpandedCampaignIds ?? []))
  const [detailsCampaign, setDetailsCampaign] =
    React.useState<CampaignRow | null>(null)
  const [isDetailsOpen, setIsDetailsOpen] = React.useState(false)
  const [selectedProductIds, setSelectedProductIds] = React.useState<
    Set<string>
  >(() => new Set())
  const [selectedOrigins, setSelectedOrigins] = React.useState<
    Set<OriginFilterValue>
  >(() => new Set())
  const [selectedCountries, setSelectedCountries] = React.useState<
    Set<CountryFilterValue>
  >(() => new Set())
  const showCountryFilter = originPlatform === "tiktok"
  const tableData = data ?? EMPTY_DATA
  const allCampaignIds = React.useMemo(
    () => tableData.map((row) => row.id),
    [tableData]
  )
  const productFilterPlatform = enableTikTokManage ? "tiktok" : "meta"
  const productCampaignIds = useCampaignIdsForSelectedProducts(
    productFilterPlatform,
    selectedProductIds
  )
  const originCampaignIds = useCampaignIdsForSelectedOrigins(
    originPlatform ?? "tiktok",
    selectedOrigins,
    allCampaignIds
  )
  const countryCampaignIds = useCampaignIdsForSelectedCountries(
    selectedCountries,
    allCampaignIds,
    showCountryFilter
  )
  const { columnVisibility, setColumnVisibility } =
    usePersistedColumnVisibility(
      columnVisibilityStorageKey,
      defaultColumnVisibility
    )
  const columnVisibilityBaselineRef = React.useRef<VisibilityState | null>(
    null
  )

  const handleObjectiveFilterChange = React.useCallback(
    (filter: CampaignObjectiveFilter) => {
      if (enableTikTokManage) {
        setSelectedObjectiveFilter(filter)
        return
      }

      if (filter !== "ALL" && selectedObjectiveFilter === "ALL") {
        columnVisibilityBaselineRef.current = columnVisibility
      }

      if (filter === "MESSAGES") {
        setColumnVisibility({
          ...(columnVisibilityBaselineRef.current ?? columnVisibility),
          ...META_CAMPAIGNS_MESSAGES_COLUMN_VISIBILITY,
        })
      } else if (filter === "CONVERSIONS") {
        setColumnVisibility({
          ...(columnVisibilityBaselineRef.current ?? columnVisibility),
          ...META_CAMPAIGNS_CONVERSIONS_COLUMN_VISIBILITY,
        })
      } else if (columnVisibilityBaselineRef.current) {
        setColumnVisibility(columnVisibilityBaselineRef.current)
        columnVisibilityBaselineRef.current = null
      }

      setSelectedObjectiveFilter(filter)
    },
    [
      columnVisibility,
      enableTikTokManage,
      selectedObjectiveFilter,
      setColumnVisibility,
    ]
  )

  const handleToggleAdSets = React.useCallback((campaignId: string) => {
    if (!campaignId) return

    setExpandedCampaignIds((current) => {
      const next = new Set(current)
      if (next.has(campaignId)) {
        next.delete(campaignId)
      } else {
        next.add(campaignId)
      }
      return next
    })
  }, [])

  const handleOpenDetails = React.useCallback((campaign: CampaignRow) => {
    setDetailsCampaign(campaign)
    setIsDetailsOpen(true)
  }, [])

  const performanceCountsAtAdSetLevel =
    enableTikTokManage && Boolean(tikTokAdSetsByCampaignId)

  const PERFORMANCE_ADSET_FILTERS: CampaignPerformanceStatus[] = [
    "EXCELENTE",
    "EN_CURSO",
    "CRITICO",
  ]

  const {
    statusCounts,
    activeCampaignCount,
    totalCampaignCount,
    filteredTableData,
    conversionsCount,
    messagesCount,
  } =
    React.useMemo(() => {
    const counts: Record<CampaignPerformanceStatus, number> = {
      ...EMPTY_STATUS_COUNTS,
    }

    const useOperationalFilters =
      enableTikTokManage || showMetaActiveCampaignFilter

    const rowsWithStatus = tableData.map((row) => {
      const isActiveToday = enableTikTokManage
        ? isTikTokCampaignActiveToday(row)
        : showMetaActiveCampaignFilter
          ? isMetaCampaignActive(row)
          : false
      const performanceStatus = enableTikTokManage
        ? getTikTokCampaignPerformanceStatus(row, metricsCurrency)
        : getCampaignPerformanceStatus(row, metricsCurrency)

      return {
        row,
        isActiveToday,
        performanceStatus,
      }
    })

    if (performanceCountsAtAdSetLevel && tikTokAdSetsByCampaignId) {
      for (const adSets of Object.values(tikTokAdSetsByCampaignId)) {
        for (const adSet of adSets) {
          const status = getTikTokAdSetPerformanceStatus(adSet, currency)
          if (status) {
            counts[status] += 1
          }
        }
      }
      for (const { isActiveToday } of rowsWithStatus) {
        if (!isActiveToday) {
          counts.APAGADO += 1
        }
      }
    } else if (useOperationalFilters) {
      for (const { isActiveToday, performanceStatus } of rowsWithStatus) {
        if (!isActiveToday) {
          counts.APAGADO += 1
        } else if (performanceStatus) {
          counts[performanceStatus] += 1
        }
      }
    } else {
      for (const { performanceStatus } of rowsWithStatus) {
        if (performanceStatus) {
          counts[performanceStatus] += 1
        }
      }
    }

    const activeCount = useOperationalFilters
      ? rowsWithStatus.filter(({ isActiveToday }) => isActiveToday).length
      : 0

    const campaignHasMatchingAdSet = (campaignId: string, filter: CampaignPerformanceStatus) => {
      const adSets = tikTokAdSetsByCampaignId?.[campaignId] ?? []
      return adSets.some(
        (adSet) =>
          getTikTokAdSetPerformanceStatus(adSet, currency) === filter &&
          hasTikTokAdSetActivityInPeriod(adSet)
      )
    }

    const filteredRows =
      selectedPerformanceFilter === "ALL"
        ? tableData
        : selectedPerformanceFilter === "ACTIVOS"
          ? rowsWithStatus
              .filter(({ isActiveToday }) => isActiveToday)
              .map(({ row }) => row)
          : selectedPerformanceFilter === "APAGADO" && useOperationalFilters
            ? rowsWithStatus
                .filter(({ isActiveToday }) => !isActiveToday)
                .map(({ row }) => row)
            : performanceCountsAtAdSetLevel &&
                PERFORMANCE_ADSET_FILTERS.includes(
                  selectedPerformanceFilter as CampaignPerformanceStatus
                )
              ? tableData.filter((row) =>
                  campaignHasMatchingAdSet(
                    row.id,
                    selectedPerformanceFilter as CampaignPerformanceStatus
                  )
                )
              : rowsWithStatus
                  .filter(
                    ({ performanceStatus }) =>
                      performanceStatus === selectedPerformanceFilter
                  )
                  .map(({ row }) => row)

    const objectiveFilteredRows =
      enableTikTokManage || selectedObjectiveFilter === "ALL"
        ? filteredRows
        : filteredRows.filter((row) =>
            isMetaCampaignObjectiveKind(
              row.objective,
              selectedObjectiveFilter === "CONVERSIONS"
                ? "conversions"
                : "messages",
              row.name
            )
          )

    const productFilteredRows =
      productCampaignIds == null
        ? objectiveFilteredRows
        : objectiveFilteredRows.filter((row) =>
            productCampaignIds.has(row.id)
          )

    const originFilteredRows =
      !originPlatform || originCampaignIds == null
        ? productFilteredRows
        : productFilteredRows.filter((row) => originCampaignIds.has(row.id))

    const countryFilteredRows =
      countryCampaignIds == null
        ? originFilteredRows
        : originFilteredRows.filter((row) => countryCampaignIds.has(row.id))

    let conversionsCount = 0
    let messagesCount = 0
    if (!enableTikTokManage) {
      for (const row of tableData) {
        if (
          isMetaCampaignObjectiveKind(row.objective, "conversions", row.name)
        ) {
          conversionsCount += 1
        } else if (
          isMetaCampaignObjectiveKind(row.objective, "messages", row.name)
        ) {
          messagesCount += 1
        }
      }
    }

    return {
      statusCounts: counts,
      activeCampaignCount: activeCount,
      totalCampaignCount: tableData.length,
      filteredTableData: countryFilteredRows,
      conversionsCount,
      messagesCount,
    }
  }, [
    currency,
    metricsCurrency,
    enableTikTokManage,
    originCampaignIds,
    countryCampaignIds,
    performanceCountsAtAdSetLevel,
    productCampaignIds,
    showMetaActiveCampaignFilter,
    originPlatform,
    selectedObjectiveFilter,
    selectedPerformanceFilter,
    tableData,
    tikTokAdSetsByCampaignId,
  ])

  const visibleCampaignIds = React.useMemo(
    () => new Set(filteredTableData.map((row) => row.id)),
    [filteredTableData]
  )

  React.useEffect(() => {
    setExpandedCampaignIds((current) => {
      const next = new Set(
        [...current].filter((id) => visibleCampaignIds.has(id))
      )
      return next.size === current.size ? current : next
    })
  }, [visibleCampaignIds])

  React.useEffect(() => {
    if (
      !performanceCountsAtAdSetLevel ||
      !PERFORMANCE_ADSET_FILTERS.includes(
        selectedPerformanceFilter as CampaignPerformanceStatus
      )
    ) {
      return
    }

    setExpandedCampaignIds((current) => {
      const next = new Set(current)
      for (const row of filteredTableData) {
        if (row.id) {
          next.add(row.id)
        }
      }
      return next
    })
  }, [
    filteredTableData,
    performanceCountsAtAdSetLevel,
    selectedPerformanceFilter,
  ])

  const columns = React.useMemo(
    () =>
      getCampaignColumns({
        expandedCampaignIds,
        onToggleAdSets: handleToggleAdSets,
        onOpenDetails: handleOpenDetails,
        currency,
        metricsCurrency,
        enableTikTokManage,
        enableMetaExtendedMetrics,
        metaLandingUrlsLoading,
        extendedMetricsLoading,
        originPlatform,
        onArchiveCampaign,
      }),
    [
      currency,
      metricsCurrency,
      enableTikTokManage,
      enableMetaExtendedMetrics,
      metaLandingUrlsLoading,
      extendedMetricsLoading,
      originPlatform,
      expandedCampaignIds,
      handleToggleAdSets,
      handleOpenDetails,
      onArchiveCampaign,
    ]
  )

  const table = useReactTable({
    data: filteredTableData,
    columns,
    state: {
      sorting,
      columnVisibility,
    },
    onSortingChange: setSorting,
    onColumnVisibilityChange: (updater) => {
      setColumnVisibility(
        typeof updater === "function" ? updater(columnVisibility) : updater
      )
    },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  })

  const visibleColumnsCount = Math.max(table.getVisibleLeafColumns().length, 1)
  const visibleColumnOrder = table
    .getVisibleLeafColumns()
    .map((column) => column.id)

  const renderExpandedRow = (campaign: CampaignRow) => (
    <CampaignAdSetsExpandedRow
      campaignId={campaign.id}
      campaignObjective={campaign.objective}
      accountId={campaign.tiktokAccountId}
      columnVisibility={columnVisibility}
      visibleColumnOrder={visibleColumnOrder}
      queryKeyPrefix={adSetsQueryKeyPrefix}
      fetchAdSets={fetchCampaignAdSets}
      currency={currency}
      enableTikTokManage={enableTikTokManage}
      enableMetaExtendedMetrics={enableMetaExtendedMetrics}
      prefetchedAdSets={
        tikTokAdSetsByCampaignId?.[campaign.id]
      }
      adSetPerformanceFilter={
        performanceCountsAtAdSetLevel
          ? selectedPerformanceFilter
          : undefined
      }
      metricsDateRange={metricsDateRange}
    />
  )

  return (
    <div className="min-w-0 w-full max-w-full space-y-3">
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <CampaignStatusFilters
          counts={statusCounts}
          selectedFilter={selectedPerformanceFilter}
          onFilterChange={setSelectedPerformanceFilter}
          showAllFilter={showAllCampaignsFilter || enableTikTokManage}
          showActiveFilter={
            enableTikTokManage || showMetaActiveCampaignFilter
          }
          activeCampaignCount={activeCampaignCount}
          totalCampaignCount={totalCampaignCount}
          apagadoMeansSwitchOff={
            enableTikTokManage || showMetaActiveCampaignFilter
          }
          performanceCountsAtAdSetLevel={performanceCountsAtAdSetLevel}
        >
          {!enableTikTokManage ? (
            <CampaignObjectiveFilters
              conversionsCount={conversionsCount}
              messagesCount={messagesCount}
              selectedFilter={selectedObjectiveFilter}
              onFilterChange={handleObjectiveFilterChange}
            />
          ) : null}
          <CampaignProductFilter
            platform={productFilterPlatform}
            selectedProductIds={selectedProductIds}
            onSelectedProductIdsChange={setSelectedProductIds}
          />
          {originPlatform ? (
            <CampaignOriginFilter
              platform={originPlatform}
              campaignIds={allCampaignIds}
              selectedOrigins={selectedOrigins}
              onSelectedOriginsChange={setSelectedOrigins}
            />
          ) : null}
          {showCountryFilter ? (
            <CampaignCountryFilter
              campaignIds={allCampaignIds}
              selectedCountries={selectedCountries}
              onSelectedCountriesChange={setSelectedCountries}
            />
          ) : null}
          <ColumnVisibilityToggle table={table} />
          {toolbarExtra}
        </CampaignStatusFilters>
      </div>

      {enableMetaExtendedMetrics && extendedMetricsError ? (
        <p className="text-destructive text-xs">
          No se pudieron cargar ventas 7d / totales:{" "}
          {extendedMetricsError.message}
        </p>
      ) : null}

      {enableMetaExtendedMetrics && extendedMetricsLoading ? (
        <p className="text-muted-foreground text-xs">
          Cargando ventas de los últimos 7 días y totales desde Meta…
        </p>
      ) : null}

      {isMobile ? (
        <CampaignMobileCards
          table={table}
          expandedCampaignIds={expandedCampaignIds}
          renderExpandedRow={renderExpandedRow}
          isLoading={isLoading}
          error={error}
        />
      ) : (
      <div className="min-w-0 w-full max-w-full rounded-lg border">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id} className="hover:bg-transparent">
                {headerGroup.headers.map((header) => {
                  const isNameCol = header.column.id === "name"
                  return (
                    <TableHead
                      key={header.id}
                      className={cn(
                        isNameCol &&
                          "sticky left-0 z-[2] min-w-[15rem] xl:min-w-[22rem] max-w-[40rem] whitespace-normal bg-background shadow-[2px_0_6px_-2px_rgba(0,0,0,0.12)] dark:shadow-[2px_0_6px_-2px_rgba(0,0,0,0.4)]"
                      )}
                    >
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                    </TableHead>
                  )
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableSkeleton columnsCount={visibleColumnsCount} />
            ) : error ? (
              <TableErrorState
                columnsCount={visibleColumnsCount}
                error={error}
              />
            ) : table.getRowModel().rows.length === 0 ? (
              <TableEmptyState columnsCount={visibleColumnsCount} />
            ) : (
              table.getRowModel().rows.map((row) => {
                const isExpanded = expandedCampaignIds.has(row.original.id)

                return (
                  <React.Fragment key={row.id}>
                    <TableRow className="group" aria-expanded={isExpanded}>
                      {row.getVisibleCells().map((cell) => {
                        const isNameCol = cell.column.id === "name"
                        return (
                          <TableCell
                            key={cell.id}
                            className={cn(
                              isNameCol &&
                                "sticky left-0 z-[1] min-w-[15rem] xl:min-w-[22rem] max-w-[40rem] whitespace-normal bg-background shadow-[2px_0_6px_-2px_rgba(0,0,0,0.12)] group-hover:bg-muted group-aria-[expanded=true]:bg-muted dark:shadow-[2px_0_6px_-2px_rgba(0,0,0,0.4)]"
                            )}
                          >
                            {flexRender(
                              cell.column.columnDef.cell,
                              cell.getContext()
                            )}
                          </TableCell>
                        )
                      })}
                    </TableRow>
                    {isExpanded && row.original.id ? (
                      <TableRow className="bg-muted/30 hover:bg-muted/30">
                        <TableCell
                          colSpan={visibleColumnsCount}
                          className="max-w-0 whitespace-normal p-0"
                        >
                          {renderExpandedRow(row.original)}
                        </TableCell>
                      </TableRow>
                    ) : null}
                  </React.Fragment>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>
      )}

      <CampaignDetailsSheet
        campaign={detailsCampaign}
        open={isDetailsOpen}
        platform={enableTikTokManage ? "tiktok" : "meta"}
        currency={currency}
        onOpenChange={(open) => {
          setIsDetailsOpen(open)
          if (!open) {
            setDetailsCampaign(null)
          }
        }}
      />
    </div>
  )
}
