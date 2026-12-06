import type { Asset, CashflowEntry, PricePoint, RecurringCashflow, Transaction } from './types'

/** Fábricas para tests (no se usan en producción). */
let seq = 0
const nextId = (p: string) => `${p}-${++seq}`

export function makeAsset(over: Partial<Asset> = {}): Asset {
  return {
    id: nextId('a'),
    name: 'Fondo indexado',
    type: 'fund',
    priceSource: 'manual',
    valuationMode: 'units',
    archived: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    ...over,
  }
}

export function makeTx(assetId: string, over: Partial<Transaction>): Transaction {
  return { id: nextId('t'), assetId, kind: 'buy', date: '2026-01-15', amountCents: 0, ...over }
}

export function makePrice(assetId: string, over: Partial<PricePoint>): PricePoint {
  return {
    id: nextId('p'),
    assetId,
    date: '2026-01-31',
    source: 'manual',
    fetchedAt: '2026-01-31T10:00:00.000Z',
    ...over,
  }
}

let cfSeq = 0

export function makeEntry(over: Partial<CashflowEntry> = {}): CashflowEntry {
  return {
    id: `e-${++cfSeq}`,
    kind: 'expense',
    date: '2026-12-01',
    amountCents: 1000,
    categoryId: 'exp-other',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...over,
  }
}

export function makeRecurring(over: Partial<RecurringCashflow> = {}): RecurringCashflow {
  return {
    id: `r-${++cfSeq}`,
    name: 'Netflix',
    kind: 'expense',
    categoryId: 'exp-subscriptions',
    amountCents: 1299,
    frequency: 'monthly',
    dayOfMonth: 5,
    startMonth: '2026-01',
    subscription: true,
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    ...over,
  }
}
