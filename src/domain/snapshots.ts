import { lastDayOfMonth, monthOf, monthsBetween, previousMonth } from './dates'
import type {
  Asset,
  IsoDate,
  IsoDateTime,
  Liability,
  MonthKey,
  MonthlySnapshot,
  PricePoint,
  Transaction,
} from './types'
import { computeNetWorth } from './valuation'

/**
 * Fotos mensuales (F1.9). Una foto es inmutable: se calcula al cierre del mes y no se recalcula.
 * Los pasivos solo guardan el saldo actual, así que en fotos retroactivas se usa ese saldo (D-09).
 */

export function buildSnapshot(input: {
  month: MonthKey
  assets: readonly Asset[]
  transactions: readonly Transaction[]
  prices: readonly PricePoint[]
  liabilities: readonly Liability[]
  now: IsoDateTime
  retroactive?: boolean
}): MonthlySnapshot {
  const asOf: IsoDate = lastDayOfMonth(input.month)
  const nw = computeNetWorth({ ...input, asOf })
  return {
    id: input.month,
    month: input.month,
    totalAssetsCents: nw.totalAssetsCents,
    totalLiabilitiesCents: nw.totalLiabilitiesCents,
    netWorthCents: nw.netWorthCents,
    byType: nw.byType,
    retroactive: input.retroactive ?? false,
    createdAt: input.now,
  }
}

/**
 * Meses cerrados que faltan por fotografiar: desde el mes del primer dato (o el siguiente a la
 * última foto) hasta el mes anterior a `today`. El mes en curso no se cierra solo.
 */
export function pendingSnapshotMonths(input: {
  today: IsoDate
  existing: readonly MonthKey[]
  firstDataDate?: IsoDate
}): MonthKey[] {
  if (!input.firstDataDate) return []
  const lastClosed = previousMonth(monthOf(input.today))
  const start = monthOf(input.firstDataDate)
  if (start > lastClosed) return []
  const have = new Set(input.existing)
  return monthsBetween(start, lastClosed).filter((m) => !have.has(m))
}

/** Variación del mes: neto actual frente a la última foto anterior al mes en curso. */
export function monthChange(
  currentNetWorthCents: number,
  snapshots: readonly MonthlySnapshot[],
  currentMonth: MonthKey,
): { deltaCents: number; ratio: number | null; since: MonthKey } | null {
  const prev = snapshots
    .filter((s) => s.month < currentMonth)
    .sort((a, b) => (a.month < b.month ? 1 : -1))[0]
  if (!prev) return null
  const deltaCents = currentNetWorthCents - prev.netWorthCents
  return {
    deltaCents,
    ratio: prev.netWorthCents !== 0 ? deltaCents / Math.abs(prev.netWorthCents) : null,
    since: prev.month,
  }
}
