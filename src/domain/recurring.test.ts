import { clampDayOfMonth, pendingRecurring } from './recurring'
import type { RecurringRule } from './types'
import { makeTx } from './testing'

const rule = (over: Partial<RecurringRule> = {}): RecurringRule => ({
  id: 'r1',
  assetId: 'f',
  amountCents: 30000,
  dayOfMonth: 5,
  active: true,
  ...over,
})

describe('pendingRecurring', () => {
  it('propone la regla cuando ya pasó su día y no hay aportación del mes', () => {
    const out = pendingRecurring({ rules: [rule()], transactions: [], today: '2026-12-06' })
    expect(out).toEqual([{ rule: rule(), date: '2026-12-05' }])
  })
  it('no propone antes del día, si ya está hecha, si está inactiva o descartada', () => {
    expect(
      pendingRecurring({
        rules: [rule({ dayOfMonth: 10 })],
        transactions: [],
        today: '2026-12-06',
      }),
    ).toEqual([])
    expect(
      pendingRecurring({
        rules: [rule()],
        transactions: [makeTx('f', { date: '2026-12-05', recurringRuleId: 'r1' })],
        today: '2026-12-06',
      }),
    ).toEqual([])
    expect(
      pendingRecurring({ rules: [rule({ active: false })], transactions: [], today: '2026-12-06' }),
    ).toEqual([])
    expect(
      pendingRecurring({
        rules: [rule()],
        transactions: [],
        today: '2026-12-06',
        dismissed: new Set(['r1|2026-12']),
      }),
    ).toEqual([])
  })
  it('una aportación del mes anterior no cuenta', () => {
    expect(
      pendingRecurring({
        rules: [rule()],
        transactions: [makeTx('f', { date: '2026-11-05', recurringRuleId: 'r1' })],
        today: '2026-12-06',
      }),
    ).toHaveLength(1)
  })
  it('clampDayOfMonth', () => {
    expect(clampDayOfMonth(31)).toBe(28)
    expect(clampDayOfMonth(0)).toBe(1)
  })
})
