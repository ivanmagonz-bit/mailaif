import Decimal from 'decimal.js-light'

/**
 * Cantidades decimales (participaciones, acciones, BTC). Se guardan como string y se operan con
 * decimal.js-light para no perder precisión. Nunca `number` con decimales para unidades.
 */

Decimal.set({ precision: 40, rounding: Decimal.ROUND_HALF_EVEN })

export { Decimal }

/** Máximo de decimales que guardamos en unidades (satoshis = 8; dejamos margen). */
export const MAX_UNIT_DECIMALS = 12

/** Lee un string de unidades escrito por el usuario ("1.234,5678" o "0.0005"). */
export function parseUnits(input: string): string | null {
  let s = input.replace(/\s/gu, '')
  if (s === '') return null
  if (s.includes(',')) {
    // Formato es-ES: puntos de miles, coma decimal
    if ((s.match(/,/gu) ?? []).length > 1) return null
    s = s.replace(/\./gu, '').replace(',', '.')
  }
  if (!/^\d*\.?\d+$|^\d+\.$/u.test(s)) return null
  const d = new Decimal(s)
  if (d.decimalPlaces() > MAX_UNIT_DECIMALS) return null
  return normalizeUnits(d)
}

/** Representación canónica: sin ceros sobrantes, sin notación exponencial. */
export function normalizeUnits(value: Decimal | string): string {
  const d = value instanceof Decimal ? value : new Decimal(value)
  const fixed = d.toFixed(MAX_UNIT_DECIMALS)
  const trimmed = fixed.includes('.') ? fixed.replace(/\.?0+$/u, '') : fixed
  return trimmed === '-0' ? '0' : trimmed
}

/** Céntimos = unidades × precio por unidad (céntimos), redondeo bancario a entero. */
export function unitsTimesPriceCents(units: string | Decimal, priceCents: number): number {
  const u = units instanceof Decimal ? units : new Decimal(units)
  return u.times(priceCents).toDecimalPlaces(0, Decimal.ROUND_HALF_EVEN).toNumber()
}

/** Unidades = importe / precio por unidad, con MAX_UNIT_DECIMALS decimales. */
export function unitsFromAmount(amountCents: number, priceCents: number): string | null {
  if (priceCents <= 0) return null
  return normalizeUnits(
    new Decimal(amountCents)
      .dividedBy(priceCents)
      .toDecimalPlaces(MAX_UNIT_DECIMALS, Decimal.ROUND_DOWN),
  )
}

/** Precio por unidad (céntimos) = importe / unidades, redondeado. */
export function priceFromAmount(amountCents: number, units: string): number | null {
  const u = new Decimal(units)
  if (u.lte(0)) return null
  return new Decimal(amountCents)
    .dividedBy(u)
    .toDecimalPlaces(0, Decimal.ROUND_HALF_EVEN)
    .toNumber()
}

/** Formato es-ES de unidades: hasta 8 decimales, sin ceros sobrantes. */
export function formatUnits(units: string, maxDecimals = 8): string {
  const d = new Decimal(units)
  const [intPart = '0', dec = ''] = d
    .toFixed(maxDecimals)
    .replace(/\.?0+$/u, '')
    .split('.')
  const neg = intPart.startsWith('-')
  const digits = neg ? intPart.slice(1) : intPart
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/gu, '.')
  return `${neg ? '-' : ''}${grouped}${dec ? `,${dec}` : ''}`
}
