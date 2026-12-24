"use client"

import * as React from "react"
import { useQuery } from "@tanstack/react-query"
import { RiGlobalLine } from "@remixicon/react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { runServerAction } from "@/lib/server-action"
import { cn } from "@/lib/utils"
import {
  CAMPAIGN_COUNTRIES,
  CAMPAIGN_COUNTRY_LABELS,
  type CampaignCountryValue,
} from "@/lib/services/campaign-country.shared"
import { listTikTokCampaignCountriesAction } from "@/app/(app)/tiktok/_actions/campaign-country"
import { TIKTOK_CAMPAIGN_COUNTRIES_QUERY_KEY } from "@/app/(app)/tiktok/_components/tiktok-campaign-country-label"

export type CountryFilterValue = CampaignCountryValue | "untagged"

function useCountryByCampaignId(enabled = true) {
  const query = useQuery({
    queryKey: TIKTOK_CAMPAIGN_COUNTRIES_QUERY_KEY,
    queryFn: () => runServerAction(listTikTokCampaignCountriesAction()),
    staleTime: 60_000,
    enabled,
  })
  const map = React.useMemo(() => {
    const next = new Map<string, CampaignCountryValue>()
    for (const row of query.data ?? []) next.set(row.campaignId, row.country)
    return next
  }, [query.data])
  return { query, map }
}

interface CampaignCountryFilterProps {
  campaignIds: string[]
  selectedCountries: Set<CountryFilterValue>
  onSelectedCountriesChange: (next: Set<CountryFilterValue>) => void
}

/** Filtro País (TikTok). */
export function CampaignCountryFilter({
  campaignIds,
  selectedCountries,
  onSelectedCountriesChange,
}: CampaignCountryFilterProps) {
  const { query, map } = useCountryByCampaignId()

  const counts = React.useMemo(() => {
    const next = Object.fromEntries(
      [...CAMPAIGN_COUNTRIES, "untagged"].map((value) => [value, 0])
    ) as Record<CountryFilterValue, number>
    for (const campaignId of campaignIds) {
      next[map.get(campaignId) ?? "untagged"] += 1
    }
    return next
  }, [campaignIds, map])

  const hasSelection = selectedCountries.size > 0

  const toggle = (value: CountryFilterValue, checked: boolean) => {
    const next = new Set(selectedCountries)
    if (checked) next.add(value)
    else next.delete(value)
    onSelectedCountriesChange(next)
  }

  const options: { value: CountryFilterValue; label: string }[] = [
    ...CAMPAIGN_COUNTRIES.map((value) => ({
      value,
      label: CAMPAIGN_COUNTRY_LABELS[value],
    })),
    { value: "untagged", label: "Sin país" },
  ]

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={cn("shrink-0 gap-2", hasSelection && "border-primary/50")}
        >
          <RiGlobalLine className="size-4" />
          País
          {hasSelection ? (
            <span className="bg-primary text-primary-foreground rounded-md px-1.5 text-[10px] font-semibold">
              {selectedCountries.size}
            </span>
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>Filtrar por país</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {query.isLoading ? (
          <p className="text-muted-foreground px-2 py-1.5 text-xs">
            Cargando…
          </p>
        ) : (
          options.map(({ value, label }) => (
            <DropdownMenuCheckboxItem
              key={value}
              checked={selectedCountries.has(value)}
              onCheckedChange={(checked) => toggle(value, Boolean(checked))}
              onSelect={(event) => event.preventDefault()}
            >
              <span className="flex min-w-0 flex-1 items-center justify-between gap-2">
                <span>{label}</span>
                <span className="text-muted-foreground shrink-0 text-[10px]">
                  {counts[value]}
                </span>
              </span>
            </DropdownMenuCheckboxItem>
          ))
        )}
        {hasSelection ? (
          <>
            <DropdownMenuSeparator />
            <button
              type="button"
              className="text-muted-foreground hover:text-foreground w-full px-2 py-1.5 text-left text-xs"
              onClick={() => onSelectedCountriesChange(new Set())}
            >
              Quitar filtro
            </button>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** null = sin filtro; Set = campañas de los países seleccionados. */
export function useCampaignIdsForSelectedCountries(
  selectedCountries: Set<CountryFilterValue>,
  campaignIds: string[],
  enabled: boolean
): Set<string> | null {
  const { map } = useCountryByCampaignId(
    enabled && selectedCountries.size > 0
  )

  return React.useMemo(() => {
    if (!enabled || selectedCountries.size === 0) return null
    const matched = new Set<string>()
    for (const campaignId of campaignIds) {
      if (selectedCountries.has(map.get(campaignId) ?? "untagged")) {
        matched.add(campaignId)
      }
    }
    return matched
  }, [campaignIds, enabled, map, selectedCountries])
}
