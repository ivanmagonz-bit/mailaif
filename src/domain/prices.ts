import type { Asset, IsoDate, PricePoint, PriceSource } from './types'

/** Días desde la fecha de un precio hasta hoy (fechas de calendario). */
export function priceAgeDays(date: IsoDate, today: IsoDate): number {
  return Math.round(
    (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${date}T00:00:00Z`)) / 86_400_000,
  )
}

/** Un precio de más de 7 días se considera desactualizado (F2.5). */
export const STALE_AFTER_DAYS = 7

export function isStale(date: IsoDate | undefined, today: IsoDate): boolean {
  return date !== undefined && priceAgeDays(date, today) > STALE_AFTER_DAYS
}

/** Fuente automática que corresponde a un activo según sus identificadores (o null). */
export function autoSourceFor(
  asset: Pick<Asset, 'type' | 'isin' | 'coingeckoId' | 'valuationMode'>,
): Exclude<PriceSource, 'manual'> | null {
  if (asset.valuationMode !== 'units') return null
  if (asset.type === 'crypto') return asset.coingeckoId ? 'coingecko' : null
  if (
    (asset.type === 'fund' ||
      asset.type === 'etf' ||
      asset.type === 'stock' ||
      asset.type === 'other') &&
    asset.isin
  )
    return 'isin_api'
  return null
}

export const SOURCE_LABELS: Record<PriceSource, string> = {
  manual: 'manual',
  isin_api: 'EODHD',
  coingecko: 'CoinGecko',
}

/** Euros con decimales (de una API) a céntimos enteros por unidad. */
export function eurToCents(eur: number): number | null {
  if (!Number.isFinite(eur) || eur <= 0) return null
  const cents = Math.round(eur * 100)
  return cents > 0 && Number.isSafeInteger(cents) ? cents : null
}

/** ¿Ya hay un precio automático obtenido hoy? (máximo 1 actualización al día por activo, F2.1). */
export function fetchedToday(
  assetId: string,
  points: readonly PricePoint[],
  today: IsoDate,
): boolean {
  return points.some(
    (p) => p.assetId === assetId && p.source !== 'manual' && p.fetchedAt.slice(0, 10) === today,
  )
}
