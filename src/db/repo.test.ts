import { MailaifDB } from './schema'
import {
  addSnapshots,
  addTransaction,
  createAsset,
  createLiability,
  deleteAsset,
  setPrice,
  updateAsset,
  ValidationError,
} from './repo'
import type { MonthlySnapshot } from '../domain/types'
import { emptyByType } from '../domain/types'

let db: MailaifDB
let n = 0

beforeEach(async () => {
  db = new MailaifDB(`test-${++n}`)
  await db.open()
})
afterEach(async () => {
  await db.delete()
})

const fundInput = {
  name: '  Fondo MSCI World ',
  type: 'fund' as const,
  institution: 'MyInvestor',
  isin: 'ie00b4l5y983',
  priceSource: 'manual' as const,
  valuationMode: 'units' as const,
}

describe('repo de activos', () => {
  it('crea normalizando nombre e ISIN', async () => {
    const a = await createAsset(fundInput, db)
    expect(a.name).toBe('Fondo MSCI World')
    expect(a.isin).toBe('IE00B4L5Y983')
    expect(a.archived).toBe(false)
    expect(await db.assets.count()).toBe(1)
  })

  it('rechaza ISIN incorrecto y textos con IBAN', async () => {
    await expect(createAsset({ ...fundInput, isin: 'IE00B4L5Y984' }, db)).rejects.toThrow(
      ValidationError,
    )
    await expect(
      createAsset({ ...fundInput, institution: 'ES91 2100 0418 4502 0005 1332' }, db),
    ).rejects.toThrow('IBAN')
  })

  it('actualiza sin perder createdAt', async () => {
    const a = await createAsset(fundInput, db)
    await updateAsset(a.id, { ...fundInput, name: 'Otro nombre' }, db)
    const b = await db.assets.get(a.id)
    expect(b?.name).toBe('Otro nombre')
    expect(b?.createdAt).toBe(a.createdAt)
  })

  it('al borrar arrastra movimientos y precios y desvincula la hipoteca', async () => {
    const house = await createAsset(
      { name: 'Casa', type: 'real_estate', priceSource: 'manual', valuationMode: 'balance' },
      db,
    )
    await setPrice(
      { assetId: house.id, date: '2026-12-01', balanceCents: 1000, source: 'manual' },
      db,
    )
    await addTransaction(
      { assetId: house.id, kind: 'deposit', date: '2026-12-01', amountCents: 500 },
      db,
    )
    const m = await createLiability(
      { name: 'Hipoteca', type: 'mortgage', outstandingCents: 100, linkedAssetId: house.id },
      db,
    )
    await deleteAsset(house.id, db)
    expect(await db.pricePoints.count()).toBe(0)
    expect(await db.transactions.count()).toBe(0)
    expect((await db.liabilities.get(m.id))?.linkedAssetId).toBeUndefined()
  })
})

describe('repo de movimientos', () => {
  it('exige unidades en modo units y normaliza su formato', async () => {
    const a = await createAsset(fundInput, db)
    await expect(
      addTransaction({ assetId: a.id, kind: 'buy', date: '2026-12-01', amountCents: 30000 }, db),
    ).rejects.toThrow('unidades')
    const tx = await addTransaction(
      { assetId: a.id, kind: 'buy', date: '2026-12-01', amountCents: 30000, units: '2,50' },
      db,
    )
    expect(tx.units).toBe('2.5')
  })

  it('rechaza importes no enteros, fechas imposibles y tipos de movimiento incoherentes', async () => {
    const a = await createAsset(fundInput, db)
    await expect(
      addTransaction(
        { assetId: a.id, kind: 'buy', date: '2026-12-01', amountCents: 10.5, units: '1' },
        db,
      ),
    ).rejects.toThrow('Importe')
    await expect(
      addTransaction(
        { assetId: a.id, kind: 'buy', date: '2026-02-30', amountCents: 10, units: '1' },
        db,
      ),
    ).rejects.toThrow('Fecha')
    await expect(
      addTransaction({ assetId: a.id, kind: 'deposit', date: '2026-12-01', amountCents: 10 }, db),
    ).rejects.toThrow('compras')
  })
})

describe('precios y fotos', () => {
  it('un precio manual del mismo día sustituye al anterior', async () => {
    const a = await createAsset(fundInput, db)
    await setPrice({ assetId: a.id, date: '2026-12-01', priceCents: 100, source: 'manual' }, db)
    await setPrice({ assetId: a.id, date: '2026-12-01', priceCents: 120, source: 'manual' }, db)
    const all = await db.pricePoints.toArray()
    expect(all).toHaveLength(1)
    expect(all[0]?.priceCents).toBe(120)
  })

  it('las fotos existentes no se sobrescriben', async () => {
    const snap = (net: number): MonthlySnapshot => ({
      id: '2026-11',
      month: '2026-11',
      totalAssetsCents: net,
      totalLiabilitiesCents: 0,
      netWorthCents: net,
      byType: emptyByType(),
      createdAt: '2026-12-01T00:00:00Z',
    })
    expect(await addSnapshots([snap(100)], db)).toBe(1)
    expect(await addSnapshots([snap(999)], db)).toBe(0)
    expect((await db.snapshots.get('2026-11'))?.netWorthCents).toBe(100)
  })
})
