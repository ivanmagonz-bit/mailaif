import { MailaifDB } from '../db/schema'
import {
  addEntry,
  addTransaction,
  createAsset,
  createRecurringCashflow,
  saveCategory,
  setMeta,
  setPrice,
} from '../db/repo'
import {
  BackupFormatError,
  createBackup,
  inspectBackup,
  readBackup,
  restoreBackup,
  wipeAllData,
  LAST_BACKUP_KEY,
} from './backup'
import { WrongPasswordError } from './crypto'

let db: MailaifDB
let n = 0
beforeEach(async () => {
  db = new MailaifDB(`backup-${++n}`)
  await db.open()
})
afterEach(() => db.delete())

async function seed() {
  const a = await createAsset(
    {
      name: 'Fondo',
      type: 'fund',
      priceSource: 'manual',
      valuationMode: 'units',
      isin: 'IE00B4L5Y983',
    },
    db,
  )
  await addTransaction(
    { assetId: a.id, kind: 'buy', date: '2026-12-01', amountCents: 30000, units: '11.7647' },
    db,
  )
  await setPrice({ assetId: a.id, date: '2026-12-01', priceCents: 2550, source: 'manual' }, db)
  await setMeta(LAST_BACKUP_KEY, '2026-12-01T00:00:00Z', db)
  await setMeta('dismissedRecurring', ['r|2026-12'], db)
}

describe('copia de seguridad', () => {
  it('cifra, descifra y restaura todos los datos', async () => {
    await seed()
    const text = await createBackup({ password: 'una contraseña larga', iterations: 1000 }, db)
    expect(text).not.toContain('Fondo')
    expect(inspectBackup(text).encrypted).toBe(true)
    const payload = await readBackup(text, 'una contraseña larga')
    await wipeAllData(db)
    expect(await db.assets.count()).toBe(0)
    await restoreBackup(payload, db)
    expect(await db.assets.count()).toBe(1)
    expect(await db.transactions.count()).toBe(1)
    expect((await db.transactions.toArray())[0]?.units).toBe('11.7647')
    expect(await db.pricePoints.count()).toBe(1)
    expect((await db.meta.get('dismissedRecurring'))?.value).toEqual(['r|2026-12'])
  })

  it('no exporta ni pisa la fecha de última copia del dispositivo', async () => {
    await seed()
    const payload = await readBackup(await createBackup({}, db))
    expect(payload.data.meta.map((m) => m.key)).not.toContain(LAST_BACKUP_KEY)
    await restoreBackup(payload, db)
    expect((await db.meta.get(LAST_BACKUP_KEY))?.value).toBe('2026-12-01T00:00:00Z')
  })

  it('contraseña incorrecta', async () => {
    await seed()
    const text = await createBackup({ password: 'buena', iterations: 1000 }, db)
    await expect(readBackup(text, 'mala')).rejects.toBeInstanceOf(WrongPasswordError)
    await expect(readBackup(text)).rejects.toThrow('contraseña')
  })

  it('rechaza archivos ajenos, dañados o de versiones futuras', async () => {
    expect(() => inspectBackup('hola')).toThrow(BackupFormatError)
    expect(() => inspectBackup('{"format":"otro"}')).toThrow(BackupFormatError)
    expect(() =>
      inspectBackup(
        JSON.stringify({ format: 'mailaif-backup', version: 99, createdAt: 'x', encrypted: false }),
      ),
    ).toThrow('más nueva')
    const broken = JSON.stringify({
      format: 'mailaif-backup',
      version: 1,
      createdAt: 'x',
      encrypted: false,
      payload: {
        version: 1,
        createdAt: 'x',
        data: {
          assets: [{ id: 'a' }],
          transactions: [],
          pricePoints: [],
          liabilities: [],
          snapshots: [],
          recurringRules: [],
        },
      },
    })
    await expect(readBackup(broken)).rejects.toThrow('assets')
  })

  it('importa una copia v1 sin cifrar escrita a mano (compatibilidad hacia atrás)', async () => {
    const v1 = JSON.stringify({
      format: 'mailaif-backup',
      version: 1,
      createdAt: '2026-12-01T00:00:00Z',
      encrypted: false,
      payload: {
        version: 1,
        createdAt: '2026-12-01T00:00:00Z',
        data: {
          assets: [
            {
              id: 'a1',
              name: 'Cuenta',
              type: 'savings',
              priceSource: 'manual',
              valuationMode: 'balance',
              archived: false,
              createdAt: '2026-12-01T00:00:00Z',
            },
          ],
          transactions: [],
          pricePoints: [
            {
              id: 'p1',
              assetId: 'a1',
              date: '2026-12-01',
              balanceCents: 500000,
              source: 'manual',
              fetchedAt: '2026-12-01T00:00:00Z',
            },
          ],
          liabilities: [],
          snapshots: [],
          recurringRules: [],
        },
      },
    })
    await restoreBackup(await readBackup(v1), db)
    expect((await db.pricePoints.get('p1'))?.balanceCents).toBe(500000)
    expect(await db.cashflow.count()).toBe(0)
  })

  it('incluye ingresos, gastos, categorías y recurrentes (esquema 2)', async () => {
    const cat = await saveCategory({ name: 'Mascotas', kind: 'expense' }, db)
    await addEntry(
      { kind: 'expense', date: '2026-12-02', amountCents: 4500, categoryId: cat.id },
      db,
    )
    await createRecurringCashflow(
      {
        name: 'Spotify',
        kind: 'expense',
        categoryId: 'exp-subscriptions',
        amountCents: 1199,
        frequency: 'monthly',
        dayOfMonth: 10,
        startMonth: '2026-01',
        subscription: true,
        active: true,
      },
      db,
    )
    const payload = await readBackup(await createBackup({}, db))
    expect(payload.schemaVersion).toBe(2)
    await wipeAllData(db)
    await restoreBackup(payload, db)
    expect(await db.categories.count()).toBe(1)
    expect((await db.cashflow.toArray())[0]?.amountCents).toBe(4500)
    expect((await db.recurringCashflows.toArray())[0]?.name).toBe('Spotify')
  })
})
