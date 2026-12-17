"use client"

import { RiExternalLinkLine, RiWallet3Line } from "@remixicon/react"
import { Button } from "@/components/ui/button"

type RechargeTikTokBalanceButtonProps = {
  advertiserId: string
  ownerBcId: string | null
  /** Hasta saber qué Business Center es dueño no se puede elegir el destino. */
  isLoading: boolean
  onOpen: (idCopied: boolean) => void
}

/** Las cuentas de un Business Center solo se recargan desde sus pagos. */
function paymentUrl(advertiserId: string, ownerBcId: string | null): string {
  return ownerBcId
    ? `https://business.tiktok.com/manage/payment/v2?org_id=${encodeURIComponent(ownerBcId)}`
    : `https://ads.tiktok.com/i18n/account/payment?aadvid=${encodeURIComponent(advertiserId)}`
}

/** El pago se hace en TikTok: esta app nunca pide ni guarda datos de tarjeta. */
export function RechargeTikTokBalanceButton({
  advertiserId,
  ownerBcId,
  isLoading,
  onOpen,
}: RechargeTikTokBalanceButtonProps) {
  if (isLoading) {
    return (
      <Button type="button" size="sm" disabled className="justify-start">
        <RiWallet3Line />
        Recargar saldo
      </Button>
    )
  }

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(advertiserId)
      onOpen(true)
    } catch {
      onOpen(false)
    }
  }

  return (
    <Button asChild size="sm" className="justify-start">
      <a
        href={paymentUrl(advertiserId, ownerBcId)}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => void copyId()}
      >
        <RiWallet3Line />
        Recargar saldo
        <RiExternalLinkLine className="ml-auto" />
      </a>
    </Button>
  )
}
