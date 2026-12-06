import { MailaifDB } from '../db/schema'
import { addTransaction, createAsset, setPrice } from '../db/repo'
import { closeCurrentMonth, closePendingMonths } from './startup'

let db: MailaifDB
let n = 0
beforeEach(async () => {
  db = new MailaifDB(`startup-${++n}`)
  await db.open()
})
afterEach(() => db.delete())

describe('cierre de meses', () => {
  it('crea las fotos que faltan una sola vez y marca las antiguas como retroactivas', async () => {
    const a = await createAsset(
      { name: 'Cuenta', type: 'savings', priceSource: 'manual', valuationMode: 'balance' },
      db,
    )
    await addTransaction(
      { assetId: a.id, kind: 'deposit', date: '2026-09-10', amountCents: 1000 },
      db,
    )
    await setPrice({ assetId: a.id, date: '2026-10-31', balanceCents: 1500, source: 'manual' }, db)
    expect(await closePendingMonths(db, '2026-12-06')).toBe(3)
    expect(await closePendingMonths(db, '2026-12-20')).toBe(0)
    const snaps = await db.snapshots.orderBy('month').toArray()
    expect(snaps.map((s) => [s.month, s.netWorthCents, s.retroactive])).toEqual([
      ['2026-09', 1000, true],
      ['2026-10', 1500, true],
      ['2026-11', 1500, false],
    ])
  })

  it('cerrar el mes en curso no se puede repetir', async () => {
    expect(await closeCurrentMonth(db, '2026-12-06')).toBe(true)
    expect(await closeCurrentMonth(db, '2026-12-07')).toBe(false)
  })
})
