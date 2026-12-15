"use client"

import { useQuery } from "@tanstack/react-query"
import { RiFundsLine, RiShoppingBag3Line, RiTiktokLine } from "@remixicon/react"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatCurrency } from "@/lib/format"
import { runServerAction } from "@/lib/server-action"
import { cn } from "@/lib/utils"
import {
  CAMPAIGN_COUNTRY_LABELS,
  type CampaignCountryValue,
} from "@/lib/services/campaign-country.shared"
import type { DateRange } from "@/lib/services/meta/types"
import { getCountrySummaryAction } from "../_actions/country-summary"
import {
  SummaryPinCard,
  formatSummaryCpa,
  formatSummaryOrders,
} from "./summary-pin-card"

function formatPen(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "—"
  return formatCurrency(value, "PEN")
}

export function SummaryCountryContent({
  dateRange,
  country,
}: {
  dateRange: DateRange
  country: CampaignCountryValue
}) {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["summary-country", country, dateRange],
    queryFn: () =>
      runServerAction(getCountrySummaryAction({ dateRange, country })),
    staleTime: 2 * 60 * 1000,
    refetchOnWindowFocus: false,
  })

  const label = CAMPAIGN_COUNTRY_LABELS[country]

  if (isError) {
    return (
      <p className="text-sm text-destructive">
        {error?.message ?? `No se pudo cargar el resumen de ${label}.`}
      </p>
    )
  }

  if (isLoading || !data) {
    return (
      <div className="flex flex-col gap-6">
        <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-xl sm:h-32" />
          ))}
        </div>
        <Skeleton className="h-48 rounded-xl" />
      </div>
    )
  }

  if (data.taggedCampaigns === 0) {
    return (
      <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
        No hay campañas TikTok etiquetadas con {label}. Etiquetalas desde la
        tabla de campañas en TikTok (ícono de globo junto al nombre).
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <section className="flex flex-col gap-3 sm:gap-4">
        <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
          TikTok · {label}
        </h2>
        <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3 lg:gap-4">
          <SummaryPinCard
            title="Gasto"
            icon={<RiTiktokLine className="size-4 sm:size-5" />}
            value={formatCurrency(data.spendPen, "PEN")}
            changePct={data.spendChangePct}
            subtitle={`${data.taggedCampaigns} campañas etiquetadas`}
          />
          <SummaryPinCard
            title="Compras"
            icon={
              <RiShoppingBag3Line className="size-4 text-emerald-600 sm:size-5" />
            }
            value={formatSummaryOrders(data.purchases)}
            changePct={data.purchasesChangePct}
            valueClassName="text-emerald-700 dark:text-emerald-400"
          />
          <SummaryPinCard
            title="CPA"
            icon={<RiFundsLine className="size-4 sm:size-5" />}
            value={formatSummaryCpa(data.cpaPen, "PEN")}
            changePct={data.cpaChangePct}
            subtitle="Costo por compra · PEN"
          />
        </div>
      </section>

      <section className="flex flex-col gap-3 sm:gap-4">
        <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
          Campañas
        </h2>
        <div className="min-w-0 rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Campaña</TableHead>
                <TableHead className="hidden sm:table-cell">Cuenta</TableHead>
                <TableHead className="text-right">Gasto</TableHead>
                <TableHead className="text-right">Compras</TableHead>
                <TableHead className="text-right">CPA</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.campaigns.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="py-6 text-center text-sm text-muted-foreground"
                  >
                    Sin datos de campañas para este periodo.
                  </TableCell>
                </TableRow>
              ) : (
                data.campaigns.map((row) => (
                  <TableRow key={row.campaignId}>
                    <TableCell className="max-w-[28rem] min-w-[10rem] whitespace-normal">
                      <span className="flex items-center gap-2">
                        <span
                          className={cn(
                            "size-2 shrink-0 rounded-full",
                            row.active
                              ? "bg-emerald-500"
                              : "bg-muted-foreground/40"
                          )}
                          title={row.active ? "Activa" : "Apagada"}
                        />
                        <span className="break-words">{row.name}</span>
                      </span>
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground sm:table-cell">
                      {row.accountName}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatPen(row.spendPen)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {row.purchases > 0
                        ? formatSummaryOrders(row.purchases)
                        : "—"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatPen(row.cpaPen)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  )
}
