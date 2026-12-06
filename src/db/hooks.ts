import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { todayIso } from '../domain/dates'
import { computeNetWorth, type NetWorth, type Position } from '../domain/valuation'
import { mergeCategories } from '../domain/cashflow'
import type {
  Asset,
  CashflowEntry,
  Category,
  RecurringCashflow,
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

export interface CashflowData {
  categories: Category[]
  categoryById: Map<string, Category>
  /** Más recientes primero. */
  entries: CashflowEntry[]
  recurring: RecurringCashflow[]
  liabilities: Liability[]
}

/** Datos de la sección Mes (Fase 3). */
export function useCashflowData(): CashflowData | undefined {
  return useLiveQuery(async () => {
    const [stored, entries, recurring, liabilities] = await Promise.all([
      db.categories.toArray(),
      db.cashflow.orderBy('date').reverse().toArray(),
      db.recurringCashflows.toArray(),
      db.liabilities.toArray(),
    ])
    const categories = mergeCategories(stored)
    // Mismo día: lo último anotado primero.
    entries.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
    recurring.sort((a, b) => a.dayOfMonth - b.dayOfMonth || a.name.localeCompare(b.name, 'es'))
    return {
      categories,
      categoryById: new Map(categories.map((c) => [c.id, c])),
      entries,
      recurring,
      liabilities,
    }
  })
}
