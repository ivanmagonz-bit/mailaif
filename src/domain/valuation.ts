import { Decimal, normalizeUnits, unitsTimesPriceCents } from './decimal'
import { sumCents } from './money'
import {
  emptyByType,
  type Asset,
  type AssetType,
  type IsoDate,
  type Liability,
  type PricePoint,
  type Transaction,
} from './types'

/**
 * Reglas de cálculo (plan §3):
 * - Unidades = Σ unidades compradas − Σ unidades vendidas.
 * - Valor (units) = unidades × último precio. Valor (balance) = último saldo.
 * - Coste invertido con coste medio ponderado: una venta parcial retira la parte proporcional del
 *   coste. Las comisiones de compra suman al coste; las de venta no lo cambian (reducen lo cobrado).
 * - En modo balance: coste = aportaciones − retiradas (sin bajar de 0).
 * - Rentabilidad = (valor − coste) / coste. Informativa, no fiscal (deuda D-06: España usa FIFO).
 */

export interface Position {
  assetId: string
  type: AssetType
  /** Unidades actuales (modo units). */
  units: string
  /** Coste invertido vivo, en céntimos. */
  costCents: number
  /** Valor actual, o el coste si no hay precio (ver `priced`). */
  valueCents: number
  /** false si no hay precio/saldo y el valor es una estimación por coste. */
  priced: boolean
  /** Fecha del precio o saldo usado. */
  priceDate?: IsoDate
  gainCents: number
  /** null si el coste es 0 (no hay base para un porcentaje). */
  returnRatio: number | null
  /** Ganancia realizada en ventas (coste medio), informativa. */
  realizedGainCents: number
}

function byDateThenId<T extends { date: IsoDate; id: string }>(a: T, b: T): number {
  return a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}

/** Último precio/saldo válido para el activo hasta `asOf` (incluido). */
export function latestPricePoint(
  asset: Pick<Asset, 'id' | 'valuationMode'>,
  points: readonly PricePoint[],
  asOf?: IsoDate,
): PricePoint | undefined {
  let best: PricePoint | undefined
  for (const p of points) {
    if (p.assetId !== asset.id) continue
    if (asOf && p.date > asOf) continue
    const has =
      asset.valuationMode === 'units' ? p.priceCents !== undefined : p.balanceCents !== undefined
    if (!has) continue
    if (!best || p.date > best.date || (p.date === best.date && p.fetchedAt > best.fetchedAt)) {
      best = p
    }
  }
  return best
}

export function computePosition(
  asset: Asset,
  transactions: readonly Transaction[],
  prices: readonly PricePoint[],
  asOf?: IsoDate,
): Position {
  const txs = transactions
    .filter((t) => t.assetId === asset.id && (!asOf || t.date <= asOf))
    .sort(byDateThenId)

  let units = new Decimal(0)
  let cost = new Decimal(0)
  let realized = new Decimal(0)

  for (const t of txs) {
    const fee = t.feeCents ?? 0
    switch (t.kind) {
      case 'buy': {
        const u = new Decimal(t.units ?? 0)
        units = units.plus(u)
        cost = cost.plus(t.amountCents).plus(fee)
        break
      }
      case 'sell': {
        const u = new Decimal(t.units ?? 0)
        if (units.gt(0)) {
          const portion = (u.lt(units) ? u : units).dividedBy(units)
          const costOut = cost.times(portion)
          realized = realized.plus(new Decimal(t.amountCents).minus(fee).minus(costOut))
          cost = cost.minus(costOut)
        }
        units = units.minus(u)
        if (units.lte(0)) {
          units = new Decimal(0)
          cost = new Decimal(0)
        }
        break
      }
      case 'deposit':
        cost = cost.plus(t.amountCents).plus(fee)
        break
      case 'withdrawal':
        cost = cost.minus(t.amountCents)
        if (cost.lt(0)) cost = new Decimal(0)
        break
    }
  }

  const costCents = cost.toDecimalPlaces(0, Decimal.ROUND_HALF_EVEN).toNumber()
  const point = latestPricePoint(asset, prices, asOf)

  let valueCents: number
  let priced: boolean
  if (asset.valuationMode === 'units') {
    if (point?.priceCents !== undefined) {
      valueCents = unitsTimesPriceCents(units, point.priceCents)
      priced = true
    } else {
      valueCents = costCents
      priced = units.isZero()
    }
  } else if (point?.balanceCents !== undefined) {
    valueCents = point.balanceCents
    priced = true
  } else {
    valueCents = costCents
    priced = false
  }

  const gainCents = valueCents - costCents
  return {
    assetId: asset.id,
    type: asset.type,
    units: normalizeUnits(units),
    costCents,
    valueCents,
    priced,
    priceDate: point?.date,
    gainCents,
    returnRatio: costCents > 0 ? gainCents / costCents : null,
    realizedGainCents: realized.toDecimalPlaces(0, Decimal.ROUND_HALF_EVEN).toNumber(),
  }
}

export interface NetWorth {
  totalAssetsCents: number
  totalLiabilitiesCents: number
  netWorthCents: number
  byType: Record<AssetType, number>
  totalCostCents: number
  /** Activos valorados por coste por falta de precio. */
  unpricedAssetIds: string[]
  positions: Position[]
}

export function computeNetWorth(input: {
  assets: readonly Asset[]
  transactions: readonly Transaction[]
  prices: readonly PricePoint[]
  liabilities: readonly Liability[]
  asOf?: IsoDate
  /** Incluir activos archivados (por defecto no). */
  includeArchived?: boolean
}): NetWorth {
  const active = input.assets.filter((a) => input.includeArchived || !a.archived)
  const positions = active.map((a) =>
    computePosition(a, input.transactions, input.prices, input.asOf),
  )
  const byType = emptyByType()
  for (const p of positions) byType[p.type] += p.valueCents
  const totalAssetsCents = sumCents(positions.map((p) => p.valueCents))
  const totalLiabilitiesCents = sumCents(input.liabilities.map((l) => l.outstandingCents))
  return {
    totalAssetsCents,
    totalLiabilitiesCents,
    netWorthCents: totalAssetsCents - totalLiabilitiesCents,
    byType,
    totalCostCents: sumCents(positions.map((p) => p.costCents)),
    unpricedAssetIds: positions.filter((p) => !p.priced).map((p) => p.assetId),
    positions,
  }
}

/** Reparto por tipo para la barra de distribución: solo tipos con valor > 0, de mayor a menor. */
export function distribution(
  byType: Record<AssetType, number>,
): { type: AssetType; cents: number; share: number }[] {
  const entries = (Object.entries(byType) as [AssetType, number][]).filter(([, c]) => c > 0)
  const total = sumCents(entries.map(([, c]) => c))
  return entries
    .map(([type, cents]) => ({ type, cents, share: total > 0 ? cents / total : 0 }))
    .sort((a, b) => b.cents - a.cents)
}
