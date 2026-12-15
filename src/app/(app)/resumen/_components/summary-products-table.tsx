"use client"

import Image from "next/image"
import Link from "next/link"
import {
  RiArchiveLine,
  RiFacebookCircleFill,
  RiImageLine,
  RiTiktokFill,
} from "@remixicon/react"
import { useQuery } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatCurrency } from "@/lib/format"
import type { DateRange } from "@/lib/services/meta/types"
import type {
  SummaryProductPlatformMetrics,
  SummaryProductTableRow,
  SummaryTikTokCampaignCounts,
} from "@/lib/services/summary/products-summary-table"
import { runServerAction } from "@/lib/server-action"
import { cn } from "@/lib/utils"
import {
  getSummaryActiveCampaignCountsAction,
  getSummaryProductsTableAction,
} from "../_actions/summary-products-table"
import {
  formatSummaryCpa,
  formatSummaryOrders,
  formatSummarySpendCop,
} from "./summary-pin-card"
import { useSummaryArchivedProducts } from "./use-summary-archived-products"

interface SummaryProductsTableSectionProps {
  dateRange: DateRange
}

function formatPlatformSpend(
  metrics: SummaryProductPlatformMetrics | null,
  currency: "COP" | "PEN"
): string {
  if (!metrics || metrics.spend <= 0) return "—"
  return formatCurrency(metrics.spend, currency)
}

function formatPlatformPurchases(
  metrics: SummaryProductPlatformMetrics | null
): string {
  if (!metrics || metrics.purchases <= 0) return "—"
  return formatSummaryOrders(metrics.purchases)
}

function formatPlatformCpa(
  metrics: SummaryProductPlatformMetrics | null,
  currency: "COP" | "PEN"
): string {
  if (!metrics || metrics.cpa <= 0) return "—"
  return formatSummaryCpa(metrics.cpa, currency)
}

function MetricCells({
  metrics,
  currency,
  emphasized = false,
}: {
  metrics: SummaryProductPlatformMetrics | null
  currency: "COP" | "PEN"
  emphasized?: boolean
}) {
  const cellClass = emphasized
    ? "py-3 text-right text-sm font-semibold tabular-nums"
    : "text-right text-xs tabular-nums sm:text-sm"

  return (
    <>
      <TableCell className={cellClass}>
        {formatPlatformSpend(metrics, currency)}
      </TableCell>
      <TableCell
        className={cn(
          cellClass,
          emphasized &&
            metrics &&
            metrics.purchases > 0 &&
            "text-emerald-700 dark:text-emerald-400"
        )}
      >
        {formatPlatformPurchases(metrics)}
      </TableCell>
      <TableCell className={cellClass}>
        {formatPlatformCpa(metrics, currency)}
      </TableCell>
    </>
  )
}

function sumPlatformMetrics(
  rows: SummaryProductTableRow[],
  platform: "meta" | "tiktok"
): SummaryProductPlatformMetrics | null {
  let spend = 0
  let purchases = 0
  for (const row of rows) {
    const block = row[platform]
    if (!block) continue
    spend += block.spend
    purchases += block.purchases
  }
  if (spend <= 0 && purchases <= 0) return null
  return {
    spend,
    purchases,
    cpa: purchases > 0 ? spend / purchases : 0,
  }
}

function ProductRow({
  row,
  tiktokCounts,
  onArchive,
}: {
  row: SummaryProductTableRow
  tiktokCounts: SummaryTikTokCampaignCounts | undefined
  onArchive: (product: { id: string; name: string }) => void
}) {
  return (
    <TableRow className="hover:bg-muted/40">
      <TableCell className="sticky left-0 z-[1] min-w-[12rem] bg-card py-3 whitespace-normal shadow-[2px_0_6px_-2px_rgba(0,0,0,0.12)]">
        <div className="flex items-center gap-2">
          <Link
            href={`/product-stats/${row.id}`}
            className="flex min-w-0 flex-1 items-center gap-3 transition-opacity hover:opacity-90"
          >
            <div className="relative size-11 shrink-0 overflow-hidden rounded-lg border bg-muted sm:size-12">
              {row.imageUrl ? (
                <Image
                  src={row.imageUrl}
                  alt={row.name}
                  fill
                  className="object-cover"
                  unoptimized
                />
              ) : (
                <div className="flex h-full items-center justify-center text-muted-foreground">
                  <RiImageLine className="size-5 opacity-50" />
                </div>
              )}
            </div>
            <div className="min-w-0">
              <p className="text-sm leading-tight font-medium">{row.name}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {tiktokCounts && tiktokCounts.total > 0 ? (
                  <>
                    {tiktokCounts.active > 0 ? (
                      <span className="font-medium text-emerald-700 dark:text-emerald-400">
                        {tiktokCounts.active === 1
                          ? "1 activa"
                          : `${tiktokCounts.active} activas`}
                      </span>
                    ) : (
                      "Sin activas"
                    )}
                    {` de ${tiktokCounts.total} en TikTok`}
                  </>
                ) : (
                  `${row.campaignCount} ${row.campaignCount === 1 ? "campaña" : "campañas"}`
                )}
              </p>
            </div>
          </Link>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            className="shrink-0"
            onClick={() => onArchive({ id: row.id, name: row.name })}
            aria-label={`Archivar ${row.name}`}
            title="Archivar en este resumen"
          >
            <RiArchiveLine className="size-3.5" />
          </Button>
        </div>
      </TableCell>
      <MetricCells metrics={row.meta} currency="COP" />
      <MetricCells metrics={row.tiktok} currency="COP" />
      <TableCell
        className={cn(
          "text-right text-xs font-semibold tabular-nums sm:text-sm",
          row.total.purchases > 0 && "text-emerald-700 dark:text-emerald-400"
        )}
      >
        {row.total.purchases > 0
          ? formatSummaryOrders(row.total.purchases)
          : "—"}
      </TableCell>
      <TableCell className="text-right text-xs tabular-nums sm:text-sm">
        {row.total.spendCop > 0
          ? formatSummarySpendCop(row.total.spendCop)
          : "—"}
      </TableCell>
    </TableRow>
  )
}

function MobileMetricBlock({
  label,
  icon,
  metrics,
}: {
  label: string
  icon: React.ReactNode
  metrics: SummaryProductPlatformMetrics | null
}) {
  return (
    <div className="min-w-0 rounded-lg bg-muted/40 p-2.5">
      <p className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
        {icon}
        {label}
      </p>
      <dl className="mt-1.5 space-y-1 text-xs tabular-nums">
        <div className="flex justify-between gap-2">
          <dt className="text-muted-foreground">Gasto</dt>
          <dd className="truncate">{formatPlatformSpend(metrics, "COP")}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-muted-foreground">Ventas</dt>
          <dd>{formatPlatformPurchases(metrics)}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-muted-foreground">CPA</dt>
          <dd className="truncate">{formatPlatformCpa(metrics, "COP")}</dd>
        </div>
      </dl>
    </div>
  )
}

/** Vista de celular: una tarjeta por producto en vez de la tabla de 9 columnas. */
function ProductMobileCard({
  row,
  tiktokCounts,
  onArchive,
}: {
  row: SummaryProductTableRow
  tiktokCounts: SummaryTikTokCampaignCounts | undefined
  onArchive: (product: { id: string; name: string }) => void
}) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-card p-3">
      <div className="flex items-center gap-2">
        <Link
          href={`/product-stats/${row.id}`}
          className="flex min-w-0 flex-1 items-center gap-3"
        >
          <div className="relative size-11 shrink-0 overflow-hidden rounded-lg border bg-muted">
            {row.imageUrl ? (
              <Image
                src={row.imageUrl}
                alt={row.name}
                fill
                className="object-cover"
                unoptimized
              />
            ) : (
              <div className="flex h-full items-center justify-center text-muted-foreground">
                <RiImageLine className="size-5 opacity-50" />
              </div>
            )}
          </div>
          <div className="min-w-0">
            <p className="text-sm leading-tight font-medium break-words">
              {row.name}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {tiktokCounts && tiktokCounts.total > 0
                ? `${tiktokCounts.active} activas de ${tiktokCounts.total} en TikTok`
                : `${row.campaignCount} ${row.campaignCount === 1 ? "campaña" : "campañas"}`}
            </p>
          </div>
        </Link>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          className="shrink-0"
          onClick={() => onArchive({ id: row.id, name: row.name })}
          aria-label={`Archivar ${row.name}`}
          title="Archivar en este resumen"
        >
          <RiArchiveLine className="size-3.5" />
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <MobileMetricBlock
          label="Facebook"
          icon={<RiFacebookCircleFill className="size-3 text-blue-600" />}
          metrics={row.meta}
        />
        <MobileMetricBlock
          label="TikTok"
          icon={<RiTiktokFill className="size-3" />}
          metrics={row.tiktok}
        />
      </div>
      <div className="flex items-center justify-between gap-2 border-t pt-2 text-xs tabular-nums">
        <span className="text-muted-foreground">Total</span>
        <span className="flex flex-wrap items-center justify-end gap-x-3">
          <span
            className={cn(
              "font-semibold",
              row.total.purchases > 0 &&
                "text-emerald-700 dark:text-emerald-400"
            )}
          >
            {row.total.purchases > 0
              ? `${formatSummaryOrders(row.total.purchases)} ventas`
              : "— ventas"}
          </span>
          <span className="font-semibold">
            {row.total.spendCop > 0
              ? formatSummarySpendCop(row.total.spendCop)
              : "—"}
          </span>
        </span>
      </div>
    </div>
  )
}

function TableSkeleton() {
  return (
    <div className="space-y-2">
      <Skeleton className="h-10 w-full rounded-lg" />
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} className="h-16 w-full rounded-lg" />
      ))}
    </div>
  )
}

export function SummaryProductsTableSection({
  dateRange,
}: SummaryProductsTableSectionProps) {
  const { archivedIds, archiveProduct, archivedMenu } =
    useSummaryArchivedProducts()

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["summary-products-table", dateRange],
    queryFn: () => runServerAction(getSummaryProductsTableAction(dateRange)),
    staleTime: 2 * 60 * 1000,
    refetchOnWindowFocus: false,
  })

  const { data: activeCounts } = useQuery({
    queryKey: ["summary-active-campaigns"],
    queryFn: () => runServerAction(getSummaryActiveCampaignCountsAction()),
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: 60 * 1000,
  })

  const rowsWithCampaigns =
    data?.rows.filter(
      (row) => row.campaignCount > 0 && !archivedIds.has(row.id)
    ) ?? []

  const footerMeta = sumPlatformMetrics(rowsWithCampaigns, "meta")
  const footerTiktok = sumPlatformMetrics(rowsWithCampaigns, "tiktok")
  const totalVentas = rowsWithCampaigns.reduce(
    (sum, row) => sum + row.total.purchases,
    0
  )
  const totalGastoCop = rowsWithCampaigns.reduce(
    (sum, row) => sum + row.total.spendCop,
    0
  )

  const hasAnyLinked = data?.rows.some((row) => row.campaignCount > 0) ?? false

  return (
    <section className="flex flex-col gap-3 sm:gap-4">
      {isError ? (
        <p className="text-sm text-destructive">
          {error?.message ?? "No se pudo cargar la tabla de productos."}
        </p>
      ) : null}

      {isLoading ? (
        <TableSkeleton />
      ) : data ? (
        !hasAnyLinked ? (
          <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed px-4 py-8 text-center">
            <p className="text-sm text-muted-foreground">
              No hay productos con campañas vinculadas.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-end gap-2">
              {archivedMenu}
            </div>
            {rowsWithCampaigns.length === 0 ? (
              <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
                Todos los productos están archivados en este resumen. Usa
                «Archivados» para restaurarlos.
              </p>
            ) : (
              <>
                <div className="flex flex-col gap-3 md:hidden">
                  {rowsWithCampaigns.map((row) => (
                    <ProductMobileCard
                      key={row.id}
                      row={row}
                      tiktokCounts={activeCounts?.[row.id]}
                      onArchive={archiveProduct}
                    />
                  ))}
                  <div className="flex items-center justify-between gap-2 rounded-xl border bg-muted/30 p-3 text-sm font-semibold tabular-nums">
                    <span>Total</span>
                    <span className="flex flex-wrap items-center justify-end gap-x-3">
                      <span className="text-emerald-700 dark:text-emerald-400">
                        {totalVentas > 0
                          ? `${formatSummaryOrders(totalVentas)} ventas`
                          : "— ventas"}
                      </span>
                      <span>
                        {totalGastoCop > 0
                          ? formatSummarySpendCop(totalGastoCop)
                          : "—"}
                      </span>
                    </span>
                  </div>
                </div>
                <div className="hidden min-w-0 rounded-xl border bg-card md:block">
                  <Table className="min-w-[56rem]">
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead
                          rowSpan={2}
                          className="sticky left-0 z-[2] min-w-[12rem] bg-card align-bottom text-xs shadow-[2px_0_6px_-2px_rgba(0,0,0,0.12)] sm:text-sm"
                        >
                          Producto
                        </TableHead>
                        <TableHead
                          colSpan={3}
                          className="border-l text-center text-xs sm:text-sm"
                        >
                          <span className="inline-flex items-center justify-center gap-1">
                            <RiFacebookCircleFill className="size-3.5 text-blue-600" />
                            Facebook
                          </span>
                        </TableHead>
                        <TableHead
                          colSpan={3}
                          className="border-l text-center text-xs sm:text-sm"
                        >
                          <span className="inline-flex items-center justify-center gap-1">
                            <RiTiktokFill className="size-3.5" />
                            TikTok
                          </span>
                        </TableHead>
                        <TableHead
                          colSpan={2}
                          className="border-l text-center text-xs font-semibold sm:text-sm"
                        >
                          Total
                        </TableHead>
                      </TableRow>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="border-l text-right text-[11px] sm:text-xs">
                          Gasto
                        </TableHead>
                        <TableHead className="text-right text-[11px] sm:text-xs">
                          Ventas
                        </TableHead>
                        <TableHead className="text-right text-[11px] sm:text-xs">
                          CPA
                        </TableHead>
                        <TableHead className="border-l text-right text-[11px] sm:text-xs">
                          Gasto
                        </TableHead>
                        <TableHead className="text-right text-[11px] sm:text-xs">
                          Ventas
                        </TableHead>
                        <TableHead className="text-right text-[11px] sm:text-xs">
                          CPA
                        </TableHead>
                        <TableHead className="border-l text-right text-[11px] sm:text-xs">
                          Ventas
                        </TableHead>
                        <TableHead className="text-right text-[11px] sm:text-xs">
                          Gasto
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rowsWithCampaigns.map((row) => (
                        <ProductRow
                          key={row.id}
                          row={row}
                          tiktokCounts={activeCounts?.[row.id]}
                          onArchive={archiveProduct}
                        />
                      ))}
                    </TableBody>
                    <TableFooter>
                      <TableRow className="bg-muted/30 hover:bg-muted/30">
                        <TableCell className="sticky left-0 z-[1] bg-muted py-3 text-sm font-semibold">
                          Total
                        </TableCell>
                        <MetricCells
                          metrics={footerMeta}
                          currency="COP"
                          emphasized
                        />
                        <MetricCells
                          metrics={footerTiktok}
                          currency="COP"
                          emphasized
                        />
                        <TableCell className="py-3 text-right text-sm font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                          {totalVentas > 0
                            ? formatSummaryOrders(totalVentas)
                            : "—"}
                        </TableCell>
                        <TableCell className="py-3 text-right text-sm font-semibold tabular-nums">
                          {totalGastoCop > 0
                            ? formatSummarySpendCop(totalGastoCop)
                            : "—"}
                        </TableCell>
                      </TableRow>
                    </TableFooter>
                  </Table>
                </div>
              </>
            )}
          </div>
        )
      ) : null}
    </section>
  )
}
