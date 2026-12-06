import Dexie, { type EntityTable } from 'dexie'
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

/** Pares clave-valor sueltos: fecha de la última copia, propuestas descartadas, etc. */
export interface MetaEntry {
  key: string
  value: unknown
}

/**
 * Esquema IndexedDB versionado (deuda D-07). Cada cambio de esquema = nueva `.version(n)` con su
 * `.upgrade()` y un test que importe una copia de la versión anterior.
 * Nota: IndexedDB no indexa booleanos, por eso `archived` y `active` no son índices.
 */
export class MailaifDB extends Dexie {
  assets!: EntityTable<Asset, 'id'>
  transactions!: EntityTable<Transaction, 'id'>
  pricePoints!: EntityTable<PricePoint, 'id'>
  liabilities!: EntityTable<Liability, 'id'>
  snapshots!: EntityTable<MonthlySnapshot, 'id'>
  recurringRules!: EntityTable<RecurringRule, 'id'>
  meta!: EntityTable<MetaEntry, 'key'>
  categories!: EntityTable<Category, 'id'>
  cashflow!: EntityTable<CashflowEntry, 'id'>
  recurringCashflows!: EntityTable<RecurringCashflow, 'id'>

  constructor(name = 'mailaif') {
    super(name)
    this.version(1).stores({
      assets: 'id, type, createdAt',
      transactions: 'id, assetId, date, [assetId+date], recurringRuleId',
      pricePoints: 'id, assetId, date, [assetId+date]',
      liabilities: 'id, linkedAssetId',
      snapshots: 'id, month',
      recurringRules: 'id, assetId',
      meta: 'key',
    })
    // v2 (Fase 3): flujo de caja. Solo añade tablas; los datos de v1 no cambian.
    this.version(2).stores({
      categories: 'id, kind',
      cashflow: 'id, date, kind, categoryId, recurringId',
      recurringCashflows: 'id, categoryId, liabilityId',
    })
  }
}

export const SCHEMA_VERSION = 2

export const db = new MailaifDB()

export const TABLE_NAMES = [
  'assets',
  'transactions',
  'pricePoints',
  'liabilities',
  'snapshots',
  'recurringRules',
  'meta',
  'categories',
  'cashflow',
  'recurringCashflows',
] as const
export type TableName = (typeof TABLE_NAMES)[number]
