"use client"

import {
  CAMPAIGN_COUNTRIES,
  CAMPAIGN_COUNTRY_LABELS,
  type CampaignCountryValue,
} from "@/lib/services/campaign-country.shared"
import { cn } from "@/lib/utils"

interface CampaignCountrySelectProps {
  id: string
  /** "" = sin elegir. */
  value: CampaignCountryValue | ""
  disabled?: boolean
  onChange: (value: CampaignCountryValue | "") => void
}

/** País de venta: define la ubicación del conjunto al lanzar en TikTok. */
export function CampaignCountrySelect({
  id,
  value,
  disabled,
  onChange,
}: CampaignCountrySelectProps) {
  const missing = value === ""

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="text-sm font-medium">
        País
      </label>
      <select
        id={id}
        className={cn(
          "border-input bg-background flex h-9 w-full rounded-md border px-3 text-sm shadow-xs focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
          missing && "border-destructive/60 text-muted-foreground"
        )}
        value={value}
        disabled={disabled}
        aria-invalid={missing}
        onChange={(event) =>
          onChange(event.target.value as CampaignCountryValue | "")
        }
      >
        <option value="" disabled>
          Elegí un país…
        </option>
        {CAMPAIGN_COUNTRIES.map((country) => (
          <option key={country} value={country}>
            {CAMPAIGN_COUNTRY_LABELS[country]}
          </option>
        ))}
      </select>
      <p
        className={cn(
          "text-xs",
          missing ? "text-destructive" : "text-muted-foreground"
        )}
      >
        {missing
          ? "Elegí el país donde se mostrará la campaña."
          : `Los anuncios se mostrarán solo en ${CAMPAIGN_COUNTRY_LABELS[value]}.`}
      </p>
    </div>
  )
}
