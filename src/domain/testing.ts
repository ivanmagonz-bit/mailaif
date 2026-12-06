import type { Asset, PricePoint, Transaction } from './types'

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
