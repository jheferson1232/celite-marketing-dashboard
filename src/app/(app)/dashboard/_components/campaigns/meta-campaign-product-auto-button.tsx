"use client"

import * as React from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { RiMagicLine } from "@remixicon/react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { runServerAction } from "@/lib/server-action"
import type { MetaCampaignProductSuggestion } from "@/lib/services/meta-campaign-product-auto"
import {
  applyMetaCampaignProductsAction,
  suggestMetaCampaignProductsAction,
} from "../../_actions/meta-campaign-product-auto"

type MetaCampaignProductAutoButtonProps = {
  campaigns: Array<{ id: string; name: string }> | undefined
}

/** Asigna producto según el nombre de la campaña, con revisión antes de guardar. */
export function MetaCampaignProductAutoButton({
  campaigns,
}: MetaCampaignProductAutoButtonProps) {
  const queryClient = useQueryClient()
  const [open, setOpen] = React.useState(false)
  const [skipped, setSkipped] = React.useState<Set<string>>(() => new Set())
  const [result, setResult] = React.useState<string | null>(null)

  const campaignRefs = React.useMemo(
    () =>
      (campaigns ?? [])
        .map((campaign) => ({ id: campaign.id, name: campaign.name }))
        .sort((left, right) => left.id.localeCompare(right.id)),
    [campaigns]
  )

  const suggestionsQuery = useQuery({
    queryKey: ["meta-campaign-product-suggestions", campaignRefs],
    queryFn: () =>
      runServerAction(suggestMetaCampaignProductsAction(campaignRefs)),
    enabled: open && campaignRefs.length > 0,
    staleTime: 0,
  })
  const suggestions = suggestionsQuery.data ?? []
  const chosen = suggestions.filter((item) => !skipped.has(item.campaignId))

  const applyMutation = useMutation({
    mutationFn: (items: MetaCampaignProductSuggestion[]) =>
      runServerAction(
        applyMetaCampaignProductsAction(
          items.map((item) => ({
            campaignId: item.campaignId,
            campaignName: item.campaignName,
            productId: item.productId,
          }))
        )
      ),
    onSuccess: async (saved) => {
      const count = saved?.linked ?? 0
      setResult(
        `${count} campaña${count === 1 ? "" : "s"} con producto asignado.`
      )
      setOpen(false)
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["campaign-product-links", "meta"],
        }),
        queryClient.invalidateQueries({ queryKey: ["products"] }),
        queryClient.invalidateQueries({ queryKey: ["product-sales-history"] }),
        queryClient.invalidateQueries({
          queryKey: ["meta-campaign-product-suggestions"],
        }),
      ])
    },
  })

  const toggle = (campaignId: string, checked: boolean) => {
    setSkipped((current) => {
      const next = new Set(current)
      if (checked) next.delete(campaignId)
      else next.add(campaignId)
      return next
    })
  }

  return (
    <div className="flex items-center gap-2">
      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          if (next) {
            setSkipped(new Set())
            setResult(null)
            applyMutation.reset()
          }
        }}
      >
        <DialogTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={campaignRefs.length === 0}
          >
            <RiMagicLine />
            Asignar productos
          </Button>
        </DialogTrigger>
        <DialogContent className="flex max-h-[90svh] flex-col sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Asignar productos automáticamente</DialogTitle>
            <DialogDescription>
              Según el nombre de cada campaña sin producto. Desmarca las que no
              correspondan. Para el resto usa el botón de bolsa de cada campaña.
            </DialogDescription>
          </DialogHeader>

          <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
            {suggestionsQuery.isLoading ? (
              <div className="flex flex-col gap-2">
                {Array.from({ length: 4 }).map((_, index) => (
                  <Skeleton key={index} className="h-10" />
                ))}
              </div>
            ) : suggestionsQuery.isError ? (
              <p className="text-destructive text-sm">
                {suggestionsQuery.error instanceof Error
                  ? suggestionsQuery.error.message
                  : "No se pudieron calcular las sugerencias."}
              </p>
            ) : suggestions.length === 0 ? (
              <p className="text-muted-foreground text-sm">
                No hay campañas sin producto cuyo nombre mencione uno de tus
                productos.
              </p>
            ) : (
              <ul className="divide-border flex flex-col divide-y rounded-md border">
                {suggestions.map((item) => {
                  const id = `auto-product-${item.campaignId}`
                  return (
                    <li key={item.campaignId}>
                      <label
                        htmlFor={id}
                        className="hover:bg-muted/50 flex cursor-pointer items-start gap-3 px-3 py-2"
                      >
                        <Checkbox
                          id={id}
                          className="mt-0.5"
                          checked={!skipped.has(item.campaignId)}
                          onCheckedChange={(checked) =>
                            toggle(item.campaignId, checked === true)
                          }
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm">
                            {item.campaignName}
                          </span>
                          <span className="text-muted-foreground block truncate text-xs">
                            → {item.productName}
                          </span>
                        </span>
                      </label>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          {applyMutation.isError ? (
            <p role="alert" className="text-destructive text-sm">
              {applyMutation.error instanceof Error
                ? applyMutation.error.message
                : "No se pudieron guardar las asignaciones."}
            </p>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={chosen.length === 0 || applyMutation.isPending}
              onClick={() => applyMutation.mutate(chosen)}
            >
              {applyMutation.isPending
                ? "Guardando…"
                : `Asignar ${chosen.length}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {result ? (
        <span role="status" className="text-muted-foreground text-xs">
          {result}
        </span>
      ) : null}
    </div>
  )
}
