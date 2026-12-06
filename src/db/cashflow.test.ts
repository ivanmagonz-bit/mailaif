import Dexie from 'dexie'
import {
  addEntry,
  confirmRecurringCashflow,
  createLiability,
  createRecurringCashflow,
  deleteCategory,
  deleteEntry,
  deleteLiability,
  saveCategory,
  updateEntry,
  ValidationError,
  type RecurringCashflowInput,
} from './repo'
import { MailaifDB } from './schema'

let db: MailaifDB
let n = 0
beforeEach(async () => {
  db = new MailaifDB(`cashflow-${++n}`)
  await db.open()
})
afterEach(() => db.delete())

const mortgageQuota = (liabilityId: string): RecurringCashflowInput => ({
  name: 'Cuota hipoteca',
  kind: 'expense',
  categoryId: 'exp-home',
  amountCents: 80000,
  frequency: 'monthly',
  dayOfMonth: 1,
  startMonth: '2026-01',
  subscription: false,
  liabilityId,
  principalCents: 50000,
  active: true,
})

describe('ingresos y gastos', () => {
  it('valida importe, fecha, categoría y textos', async () => {
    const base = { kind: 'expense' as const, date: '2026-12-01', categoryId: 'exp-groceries' }
    await expect(addEntry({ ...base, amountCents: 0 }, db)).rejects.toThrow(ValidationError)
    await expect(addEntry({ ...base, amountCents: 100, date: '2026-02-30' }, db)).rejects.toThrow(
      'Fecha',
    )
    await expect(
      addEntry({ ...base, amountCents: 100, categoryId: 'inc-salary' }, db),
    ).rejects.toThrow('categoría')
    await expect(
      addEntry({ ...base, amountCents: 100, note: 'ES91 2100 0418 4502 0005 1332' }, db),
    ).rejects.toThrow('IBAN')
    const e = await addEntry({ ...base, amountCents: 100, categoryId: '' }, db)
    expect(e.categoryId).toBe('exp-other')
    await updateEntry(e.id, { ...base, amountCents: 250, note: ' súper ' }, db)
    expect(await db.cashflow.get(e.id)).toMatchObject({ amountCents: 250, note: 'súper' })
  })

  it('renombra categorías de serie y solo borra propias sin uso', async () => {
    await saveCategory({ id: 'exp-groceries', name: 'Súper', kind: 'income' }, db)
    expect((await db.categories.get('exp-groceries'))?.kind).toBe('expense')
    await expect(deleteCategory('exp-groceries', db)).rejects.toThrow('archivan')
    const own = await saveCategory({ name: 'Mascotas', kind: 'expense' }, db)
    await addEntry(
      { kind: 'expense', date: '2026-12-01', amountCents: 100, categoryId: own.id },
      db,
    )
    await expect(deleteCategory(own.id, db)).rejects.toThrow('en uso')
  })
})

describe('recurrentes y amortización de deuda (F3.4)', () => {
  it('al confirmar la cuota resta el capital de la hipoteca y lo devuelve al borrar', async () => {
    const l = await createLiability(
      { name: 'Hipoteca', type: 'mortgage', outstandingCents: 120000 },
      db,
    )
    const rule = await createRecurringCashflow(mortgageQuota(l.id), db)
    const first = await confirmRecurringCashflow(rule, '2026-11-01', db)
    expect(first).toMatchObject({ amountCents: 80000, recurringId: rule.id, amortizedCents: 50000 })
    expect((await db.liabilities.get(l.id))?.outstandingCents).toBe(70000)
    await confirmRecurringCashflow(rule, '2026-12-01', db)
    const third = await confirmRecurringCashflow(rule, '2027-01-01', db)
    // No baja de cero: la última cuota solo amortiza lo que quedaba.
    expect(third.amortizedCents).toBe(20000)
    expect((await db.liabilities.get(l.id))?.outstandingCents).toBe(0)
    await deleteEntry(first.id, db)
    expect((await db.liabilities.get(l.id))?.outstandingCents).toBe(50000)
  })

  it('valida el recurrente y desvincula la deuda al borrarla', async () => {
    const l = await createLiability(
      { name: 'Hipoteca', type: 'mortgage', outstandingCents: 1000 },
      db,
    )
    await expect(
      createRecurringCashflow({ ...mortgageQuota(l.id), principalCents: 90000 }, db),
    ).rejects.toThrow('cuota')
    await expect(
      createRecurringCashflow({ ...mortgageQuota(l.id), startMonth: '2026-13' }, db),
    ).rejects.toThrow('Mes')
    const income = await createRecurringCashflow(
      { ...mortgageQuota(l.id), kind: 'income', categoryId: 'inc-salary', dayOfMonth: 31 },
      db,
    )
    expect(income).toMatchObject({ dayOfMonth: 28, liabilityId: undefined })
    const rule = await createRecurringCashflow(mortgageQuota(l.id), db)
    await deleteLiability(l.id, db)
    expect((await db.recurringCashflows.get(rule.id))?.liabilityId).toBeUndefined()
  })
})

describe('migración del esquema 1 al 2', () => {
  it('abre una base v1 sin perder datos y con las tablas nuevas', async () => {
    const name = `v1-${++n}`
    const old = new Dexie(name)
    old.version(1).stores({
      assets: 'id, type, createdAt',
      transactions: 'id, assetId, date, [assetId+date], recurringRuleId',
      pricePoints: 'id, assetId, date, [assetId+date]',
      liabilities: 'id, linkedAssetId',
      snapshots: 'id, month',
      recurringRules: 'id, assetId',
      meta: 'key',
    })
    await old.table('assets').add({ id: 'a1', name: 'Cuenta', type: 'savings' })
    old.close()

    const migrated = new MailaifDB(name)
    await migrated.open()
    expect(migrated.verno).toBe(2)
    expect((await migrated.assets.get('a1'))?.name).toBe('Cuenta')
    await addEntry(
      { kind: 'income', date: '2026-12-01', amountCents: 100, categoryId: 'inc-salary' },
      migrated,
    )
    expect(await migrated.cashflow.count()).toBe(1)
    await migrated.delete()
  })
})
