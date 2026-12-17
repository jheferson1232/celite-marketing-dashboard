"use client"

import * as React from "react"
import { flexRender, type Cell, type Table } from "@tanstack/react-table"
import { RiArrowDownLine, RiArrowUpLine } from "@remixicon/react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import type { CampaignRow } from "@/lib/services/meta/types"
import type { CampaignColumnMeta } from "./types"

/** Columnas con lugar propio en la tarjeta; el resto va en la grilla de métricas. */
const CARD_HEADER_COLUMNS = new Set(["active", "name", "actions"])

interface CampaignMobileCardsProps {
  table: Table<CampaignRow>
  expandedCampaignIds: Set<string>
  renderExpandedRow: (campaign: CampaignRow) => React.ReactNode
  isLoading: boolean
  error: Error | null
}

function columnLabel(meta: unknown, fallback: string): string {
  return (meta as CampaignColumnMeta | undefined)?.label ?? fallback
}

function renderCell(cell: Cell<CampaignRow, unknown> | undefined) {
  if (!cell) return null
  return flexRender(cell.column.columnDef.cell, cell.getContext())
}

/** En celular no hay encabezados de tabla: el orden se elige aquí. */
function MobileSortControl({ table }: { table: Table<CampaignRow> }) {
  const columns = table
    .getVisibleLeafColumns()
    .filter((column) => column.getCanSort())
  const current = table.getState().sorting[0]

  return (
    <div className="flex items-center gap-2">
      <select
        aria-label="Ordenar campañas por"
        className="h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm shadow-xs focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
        value={current?.id ?? ""}
        onChange={(event) => {
          const id = event.target.value
          table.setSorting(id ? [{ id, desc: id !== "name" }] : [])
        }}
      >
        <option value="">Ordenar por…</option>
        {columns.map((column) => (
          <option key={column.id} value={column.id}>
            {columnLabel(column.columnDef.meta, column.id)}
          </option>
        ))}
      </select>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="shrink-0"
        disabled={!current}
        onClick={() => {
          if (current) {
            table.setSorting([{ id: current.id, desc: !current.desc }])
          }
        }}
        aria-label={
          current?.desc === false
            ? "Orden ascendente. Cambiar a descendente"
            : "Orden descendente. Cambiar a ascendente"
        }
      >
        {current?.desc === false ? (
          <RiArrowUpLine className="size-4" />
        ) : (
          <RiArrowDownLine className="size-4" />
        )}
      </Button>
    </div>
  )
}

/** Vista de celular: una tarjeta por campaña, con las mismas celdas de la tabla. */
export function CampaignMobileCards({
  table,
  expandedCampaignIds,
  renderExpandedRow,
  isLoading,
  error,
}: CampaignMobileCardsProps) {
  if (isLoading) {
    return (
      <div className="flex flex-col gap-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-56 w-full rounded-xl" />
        ))}
      </div>
    )
  }

  if (error) {
    return (
      <p className="rounded-xl border p-4 text-sm break-words text-destructive">
        No se pudieron cargar las campañas: {error.message}
      </p>
    )
  }

  const rows = table.getRowModel().rows
  if (rows.length === 0) {
    return (
      <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
        No hay campañas para mostrar.
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <MobileSortControl table={table} />
      {rows.map((row) => {
        const cells = row.getVisibleCells()
        const byId = (id: string) => cells.find((c) => c.column.id === id)
        const metrics = cells.filter(
          (cell) => !CARD_HEADER_COLUMNS.has(cell.column.id)
        )
        const isExpanded = expandedCampaignIds.has(row.original.id)

        return (
          <article
            key={row.id}
            className="min-w-0 overflow-hidden rounded-xl border bg-card text-sm"
          >
            <div className="flex items-start gap-1 p-3 pb-2">
              {byId("active") ? (
                <div className="shrink-0 pt-1">{renderCell(byId("active"))}</div>
              ) : null}
              <div className="min-w-0 flex-1">{renderCell(byId("name"))}</div>
            </div>
            <dl className="grid grid-cols-3 gap-x-3 gap-y-2.5 px-3 pb-3 tabular-nums">
              {metrics.map((cell) => (
                <div key={cell.id} className="min-w-0">
                  <dt className="truncate text-[11px] text-muted-foreground">
                    {columnLabel(cell.column.columnDef.meta, cell.column.id)}
                  </dt>
                  <dd className="mt-0.5 break-words [&_*]:justify-start [&_*]:text-left [&>*]:m-0! [&>*]:w-fit [&>*]:max-w-full [&>*]:items-start [&>*]:rounded [&>*]:p-0!">
                    {renderCell(cell)}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="border-t py-2">{renderCell(byId("actions"))}</div>
            {isExpanded && row.original.id ? (
              <div className="min-w-0 border-t bg-muted/30">
                {renderExpandedRow(row.original)}
              </div>
            ) : null}
          </article>
        )
      })}
    </div>
  )
}
