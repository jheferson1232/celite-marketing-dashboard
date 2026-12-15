/** Tasa fija PEN → COP (Resumen y ficha de producto). COP por 1 PEN. */
const DEFAULT_PEN_TO_COP_RATE = 1050

export function getPenToCopRate(): number {
  const raw = process.env.PEN_TO_COP_RATE
  if (!raw?.trim()) return DEFAULT_PEN_TO_COP_RATE

  const rate = parseFloat(raw)
  if (Number.isNaN(rate) || rate <= 0) return DEFAULT_PEN_TO_COP_RATE

  return rate
}

/** Convierte soles (PEN) a pesos colombianos (COP) con tasa fija. */
export function convertPenToCop(pen: number): number {
  const safePen = Number.isFinite(pen) ? pen : 0
  const rate = getPenToCopRate()
  const cop = safePen * rate
  return Number.isFinite(cop) ? cop : 0
}

/** Meta: solo PEN se convierte; COP o moneda desconocida se deja igual. */
export function convertMetaSpendToCop(
  amount: number,
  currency: string | null | undefined
): number {
  if ((currency ?? "").trim().toUpperCase() === "PEN") {
    return convertPenToCop(amount)
  }
  return Number.isFinite(amount) ? amount : 0
}

/** COP se deja igual; PEN se convierte a COP. */
export function convertToCopIfPen(
  amount: number,
  currency: string | null | undefined
): number {
  const code = (currency ?? "PEN").trim().toUpperCase()
  if (code === "PEN") return convertPenToCop(amount)
  return Number.isFinite(amount) ? amount : 0
}
