import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { todayIso } from '../domain/dates'
import { computeNetWorth, type NetWorth, type Position } from '../domain/valuation'
import type {
  Asset,
  Liability,
  MonthlySnapshot,
  PricePoint,
  RecurringRule,
  Transaction,
} from '../domain/types'
import { db } from './schema'

export interface AppData {
  assets: Asset[]
  transactions: Transaction[]
  prices: PricePoint[]
  liabilities: Liability[]
  snapshots: MonthlySnapshot[]
  rules: RecurringRule[]
}

/**
 * Carga todas las tablas y se actualiza sola al cambiar cualquier dato. Para un patrimonio
 * personal (cientos o pocos miles de filas) es más simple y rápido que consultas parciales.
 */
export function useAppData(): AppData | undefined {
  return useLiveQuery(async () => {
    const [assets, transactions, prices, liabilities, snapshots, rules] = await Promise.all([
      db.assets.orderBy('createdAt').toArray(),
      db.transactions.orderBy('date').reverse().toArray(),
      db.pricePoints.toArray(),
      db.liabilities.toArray(),
      db.snapshots.orderBy('month').toArray(),
      db.recurringRules.toArray(),
    ])
    return { assets, transactions, prices, liabilities, snapshots, rules }
  })
}

export function useNetWorth(data: AppData | undefined): NetWorth | undefined {
  return useMemo(
    () =>
      data
        ? computeNetWorth({
            assets: data.assets,
            transactions: data.transactions,
            prices: data.prices,
            liabilities: data.liabilities,
            asOf: todayIso(),
          })
        : undefined,
    [data],
  )
}

export function positionsById(nw: NetWorth | undefined): Map<string, Position> {
  return new Map((nw?.positions ?? []).map((p) => [p.assetId, p]))
}
