"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { RiGlobalLine } from "@remixicon/react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import { runServerAction } from "@/lib/server-action"
import {
  CAMPAIGN_COUNTRIES,
  CAMPAIGN_COUNTRY_LABELS,
  type CampaignCountryValue,
} from "@/lib/services/campaign-country.shared"
import {
  listTikTokCampaignCountriesAction,
  setTikTokCampaignCountryAction,
} from "../_actions/campaign-country"

export const TIKTOK_CAMPAIGN_COUNTRIES_QUERY_KEY = [
  "tiktok-campaign-countries",
] as const

const COUNTRY_BADGE_CLASS: Record<CampaignCountryValue, string> = {
  pe: "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300",
  co: "border-yellow-500/50 bg-yellow-500/10 text-yellow-800 dark:text-yellow-300",
  mx: "border-green-500/40 bg-green-500/10 text-green-700 dark:text-green-300",
  cl: "border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-300",
  us: "border-indigo-500/40 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300",
}

export function TikTokCampaignCountryLabel({
  campaignId,
}: {
  campaignId: string
}) {
  const queryClient = useQueryClient()

  const countriesQuery = useQuery({
    queryKey: TIKTOK_CAMPAIGN_COUNTRIES_QUERY_KEY,
    queryFn: () => runServerAction(listTikTokCampaignCountriesAction()),
    staleTime: 60_000,
  })

  const current = countriesQuery.data?.find(
    (row) => row.campaignId === campaignId
  )?.country

  const mutation = useMutation({
    mutationFn: (country: CampaignCountryValue | null) =>
      runServerAction(setTikTokCampaignCountryAction({ campaignId, country })),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: TIKTOK_CAMPAIGN_COUNTRIES_QUERY_KEY,
      })
    },
  })

  const label = current ? CAMPAIGN_COUNTRY_LABELS[current] : null

  return (
    <div className="shrink-0" onClick={(event) => event.stopPropagation()}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className={cn("shrink-0", label ? "h-6 w-auto px-1.5" : "size-6")}
            disabled={mutation.isPending}
            aria-label={
              label ? `País: ${label}. Cambiar país` : "Elegir país"
            }
            title={label ? `País: ${label}` : "Elegir país"}
          >
            {label && current ? (
              <Badge
                variant="outline"
                className={cn(
                  "px-1.5 py-0 text-[10px] font-medium",
                  COUNTRY_BADGE_CLASS[current]
                )}
              >
                {label}
              </Badge>
            ) : (
              <RiGlobalLine className="text-muted-foreground size-3.5" />
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-44">
          <DropdownMenuLabel>País</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {CAMPAIGN_COUNTRIES.map((country) => (
            <DropdownMenuItem
              key={country}
              disabled={mutation.isPending || current === country}
              onClick={() => mutation.mutate(country)}
            >
              {CAMPAIGN_COUNTRY_LABELS[country]}
            </DropdownMenuItem>
          ))}
          {current ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                disabled={mutation.isPending}
                onClick={() => mutation.mutate(null)}
              >
                Quitar país
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
