import { autoSourceFor, eurToCents, fetchedToday, isStale, priceAgeDays } from './prices'
import { makePrice } from './testing'

describe('precios', () => {
  it('antigüedad y aviso de desactualizado', () => {
    expect(priceAgeDays('2026-11-29', '2026-12-06')).toBe(7)
    expect(isStale('2026-11-29', '2026-12-06')).toBe(false)
    expect(isStale('2026-11-28', '2026-12-06')).toBe(true)
    expect(isStale(undefined, '2026-12-06')).toBe(false)
  })
  it('fuente automática según identificadores', () => {
    expect(autoSourceFor({ type: 'fund', isin: 'IE00B4L5Y983', valuationMode: 'units' })).toBe(
      'isin_api',
    )
    expect(autoSourceFor({ type: 'crypto', coingeckoId: 'bitcoin', valuationMode: 'units' })).toBe(
      'coingecko',
    )
    expect(autoSourceFor({ type: 'crypto', valuationMode: 'units' })).toBeNull()
    expect(
      autoSourceFor({ type: 'pension', isin: 'ES0000000000', valuationMode: 'balance' }),
    ).toBeNull()
  })
  it('euros a céntimos', () => {
    expect(eurToCents(101.255)).toBe(10126)
    expect(eurToCents(0)).toBeNull()
    expect(eurToCents(Number.NaN)).toBeNull()
  })
  it('fetchedToday ignora precios manuales', () => {
    const pts = [makePrice('a', { source: 'manual', fetchedAt: '2026-12-06T08:00:00Z' })]
    expect(fetchedToday('a', pts, '2026-12-06')).toBe(false)
    expect(
      fetchedToday(
        'a',
        [makePrice('a', { source: 'isin_api', fetchedAt: '2026-12-06T08:00:00Z' })],
        '2026-12-06',
      ),
    ).toBe(true)
  })
})
