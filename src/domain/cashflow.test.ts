import {
  mergeCategories,
  monthlyEquivalentCents,
  occursInMonth,
  pendingCashflows,
  recurringTotals,
  summarizeMonth,
  upcomingOccurrences,
} from './cashflow'
import { addDays, formatDayShort, monthDiff } from './dates'
import { makeEntry, makeRecurring } from './testing'
import { DEFAULT_CATEGORIES } from './types'

describe('fechas auxiliares', () => {
  it('suma días cruzando meses y años', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })
  it('cuenta meses entre dos meses', () => {
    expect(monthDiff('2026-11', '2027-02')).toBe(3)
    expect(monthDiff('2026-05', '2026-01')).toBe(-4)
  })
  it('formatea el día corto', () => {
    expect(formatDayShort('2026-12-07')).toBe('lun 7 dic')
  })
})

describe('categorías', () => {
  it('aplica cambios a las de serie y añade las propias ordenadas', () => {
    const merged = mergeCategories([
      { id: 'exp-groceries', name: 'Súper', kind: 'expense' },
      { id: 'c2', name: 'Mascotas', kind: 'expense' },
      { id: 'c1', name: 'Coche', kind: 'expense' },
    ])
    expect(merged).toHaveLength(DEFAULT_CATEGORIES.length + 2)
    expect(merged.find((c) => c.id === 'exp-groceries')?.name).toBe('Súper')
    expect(merged.slice(-2).map((c) => c.name)).toEqual(['Coche', 'Mascotas'])
  })
})

describe('recurrentes', () => {
  const quarterly = makeRecurring({
    frequency: 'quarterly',
    startMonth: '2026-02',
    amountCents: 9000,
  })
  const yearly = makeRecurring({ frequency: 'yearly', startMonth: '2026-03', amountCents: 12000 })

  it('sabe en qué meses toca', () => {
    expect(occursInMonth(quarterly, '2026-02')).toBe(true)
    expect(occursInMonth(quarterly, '2026-05')).toBe(true)
    expect(occursInMonth(quarterly, '2026-06')).toBe(false)
    expect(occursInMonth(quarterly, '2026-01')).toBe(false)
    expect(occursInMonth(yearly, '2027-03')).toBe(true)
  })

  it('calcula el equivalente mensual y los totales', () => {
    expect(monthlyEquivalentCents(yearly)).toBe(1000)
    expect(monthlyEquivalentCents(quarterly)).toBe(3000)
    const netflix = makeRecurring({ amountCents: 1299 })
    const off = makeRecurring({ active: false })
    const rent = makeRecurring({ subscription: false, amountCents: 80000 })
    const subs = recurringTotals([netflix, yearly, off, rent], (r) => r.subscription)
    expect(subs).toEqual({ monthlyCents: 2299, yearlyCents: 1299 * 12 + 12000, count: 2 })
  })

  it('lista los próximos cargos en orden, cruzando de mes', () => {
    const a = makeRecurring({ name: 'Luz', dayOfMonth: 2 })
    const b = makeRecurring({ name: 'Gimnasio', dayOfMonth: 28 })
    const list = upcomingOccurrences([a, b, yearly], '2026-12-20', 14)
    expect(list.map((o) => `${o.rule.name} ${o.date}`)).toEqual([
      'Gimnasio 2026-12-28',
      'Luz 2027-01-02',
    ])
  })
})

describe('resumen del mes', () => {
  it('suma ingresos, gastos, saldo y tasa de ahorro', () => {
    const entries = [
      makeEntry({ kind: 'income', amountCents: 300000, categoryId: 'inc-salary' }),
      makeEntry({ amountCents: 90000, categoryId: 'exp-home' }),
      makeEntry({ amountCents: 15000, categoryId: 'exp-groceries' }),
      makeEntry({ amountCents: 5000, categoryId: 'exp-groceries' }),
      makeEntry({ amountCents: 99999, date: '2026-11-30' }),
    ]
    const s = summarizeMonth(entries, '2026-12')
    expect(s.incomeCents).toBe(300000)
    expect(s.expenseCents).toBe(110000)
    expect(s.balanceCents).toBe(190000)
    expect(s.savingsRate).toBeCloseTo(190000 / 300000)
    expect(s.expensesByCategory).toEqual([
      { categoryId: 'exp-home', cents: 90000 },
      { categoryId: 'exp-groceries', cents: 20000 },
    ])
  })
  it('sin ingresos no hay tasa de ahorro', () => {
    expect(summarizeMonth([makeEntry()], '2026-12').savingsRate).toBeNull()
  })
})

describe('pendientes de confirmar', () => {
  it('propone los vencidos de este mes y del anterior que no estén anotados ni descartados', () => {
    const luz = makeRecurring({ name: 'Luz', dayOfMonth: 3 })
    const gym = makeRecurring({ name: 'Gym', dayOfMonth: 28 })
    const later = makeRecurring({ name: 'Más tarde', dayOfMonth: 20 })
    const dismissed = makeRecurring({ name: 'Descartado', dayOfMonth: 1 })
    const entries = [makeEntry({ recurringId: luz.id, date: '2026-12-04' })]
    const out = pendingCashflows({
      rules: [luz, gym, later, dismissed],
      entries,
      today: '2026-12-06',
      dismissed: new Set([`${dismissed.id}|2026-12`, `${dismissed.id}|2026-11`]),
    })
    expect(out.map((o) => `${o.rule.name} ${o.date}`)).toEqual([
      'Luz 2026-11-03',
      'Más tarde 2026-11-20',
      'Gym 2026-11-28',
    ])
  })
  it('propone el cargo del mes de alta pero no los de meses anteriores', () => {
    const r = makeRecurring({ dayOfMonth: 1, createdAt: '2026-12-05T10:00:00.000Z' })
    const out = pendingCashflows({ rules: [r], entries: [], today: '2026-12-06' })
    expect(out.map((o) => o.date)).toEqual(['2026-12-01'])
  })
})
