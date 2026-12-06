import { buildSnapshot, monthChange, pendingSnapshotMonths } from './snapshots'
import { makeAsset, makePrice, makeTx } from './testing'
import type { MonthlySnapshot } from './types'

describe('snapshots', () => {
  it('pendingSnapshotMonths: meses cerrados sin foto desde el primer dato', () => {
    expect(
      pendingSnapshotMonths({
        today: '2026-12-06',
        existing: ['2026-10'],
        firstDataDate: '2026-09-20',
      }),
    ).toEqual(['2026-09', '2026-11'])
    expect(
      pendingSnapshotMonths({ today: '2026-12-06', existing: [], firstDataDate: '2026-12-01' }),
    ).toEqual([])
    expect(pendingSnapshotMonths({ today: '2026-12-06', existing: [] })).toEqual([])
  })

  it('buildSnapshot valora al último día del mes', () => {
    const f = makeAsset({ id: 'f' })
    const s = buildSnapshot({
      month: '2026-01',
      assets: [f],
      transactions: [
        makeTx('f', { date: '2026-01-10', amountCents: 10000, units: '10' }),
        makeTx('f', { date: '2026-02-10', amountCents: 10000, units: '10' }),
      ],
      prices: [
        makePrice('f', { date: '2026-01-31', priceCents: 1100 }),
        makePrice('f', { date: '2026-02-28', priceCents: 1300 }),
      ],
      liabilities: [],
      now: '2026-02-01T00:00:00Z',
    })
    expect(s.id).toBe('2026-01')
    expect(s.netWorthCents).toBe(11000)
    expect(s.byType.fund).toBe(11000)
  })

  it('monthChange compara con la última foto anterior', () => {
    const snaps = [
      { month: '2026-10', netWorthCents: 100000 },
      { month: '2026-11', netWorthCents: 120000 },
    ] as MonthlySnapshot[]
    expect(monthChange(126000, snaps, '2026-12')).toEqual({
      deltaCents: 6000,
      ratio: 0.05,
      since: '2026-11',
    })
    expect(monthChange(1, [], '2026-12')).toBeNull()
  })
})
