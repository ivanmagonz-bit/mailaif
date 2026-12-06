import { addDays, monthDiff, monthOf, nextMonth, previousMonth } from './dates'
import {
  DEFAULT_CATEGORIES,
  type CashflowEntry,
  type CashflowKind,
  type Category,
  type Frequency,
  type IsoDate,
  type MonthKey,
  type RecurringCashflow,
} from './types'

/**
 * Flujo de caja (Fase 3): resumen del mes, calendario de cargos recurrentes y propuestas para
 * confirmar. Igual que en la Fase 1, los recurrentes nunca se anotan a ciegas: se proponen.
 */

const MONTHS_PER_PERIOD: Record<Frequency, number> = { monthly: 1, quarterly: 3, yearly: 12 }
const PER_YEAR: Record<Frequency, number> = { monthly: 12, quarterly: 4, yearly: 1 }

/** Categorías de serie con los cambios del usuario encima, más las propias. */
export function mergeCategories(stored: readonly Category[]): Category[] {
  const byId = new Map(stored.map((c) => [c.id, c]))
  const defaults = DEFAULT_CATEGORIES.map((c) => ({ ...c, ...byId.get(c.id) }))
  const defaultIds = new Set(DEFAULT_CATEGORIES.map((c) => c.id))
  const custom = stored
    .filter((c) => !defaultIds.has(c.id))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))
  return [...defaults, ...custom]
}

export function fallbackCategoryId(kind: CashflowKind): string {
  return kind === 'income' ? 'inc-other' : 'exp-other'
}

/** ¿Se cobra en este mes? */
export function occursInMonth(rule: RecurringCashflow, month: MonthKey): boolean {
  const diff = monthDiff(rule.startMonth, month)
  return diff >= 0 && diff % MONTHS_PER_PERIOD[rule.frequency] === 0
}

export function occurrenceDate(rule: RecurringCashflow, month: MonthKey): IsoDate {
  return `${month}-${String(rule.dayOfMonth).padStart(2, '0')}`
}

export interface Occurrence {
  rule: RecurringCashflow
  date: IsoDate
}

/** Cargos e ingresos recurrentes activos entre `from` y `from + days` (ambos incluidos). */
export function upcomingOccurrences(
  rules: readonly RecurringCashflow[],
  from: IsoDate,
  days: number,
): Occurrence[] {
  const to = addDays(from, days)
  const out: Occurrence[] = []
  for (let month = monthOf(from); month <= monthOf(to); month = nextMonth(month)) {
    for (const rule of rules) {
      if (!rule.active || !occursInMonth(rule, month)) continue
      const date = occurrenceDate(rule, month)
      if (date >= from && date <= to) out.push({ rule, date })
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.rule.name.localeCompare(b.rule.name))
}

export function yearlyCents(rule: RecurringCashflow): number {
  return rule.amountCents * PER_YEAR[rule.frequency]
}

/** Coste mensual equivalente (un anual de 120 € son 10 €/mes). */
export function monthlyEquivalentCents(rule: RecurringCashflow): number {
  return Math.round(yearlyCents(rule) / 12)
}

export interface RecurringTotals {
  monthlyCents: number
  yearlyCents: number
  count: number
}

/** Totales de los recurrentes activos que cumplen el filtro (p. ej. solo suscripciones). */
export function recurringTotals(
  rules: readonly RecurringCashflow[],
  filter: (r: RecurringCashflow) => boolean = () => true,
): RecurringTotals {
  const selected = rules.filter((r) => r.active && filter(r))
  const yearly = selected.reduce((s, r) => s + yearlyCents(r), 0)
  return { monthlyCents: Math.round(yearly / 12), yearlyCents: yearly, count: selected.length }
}

export interface CategoryTotal {
  categoryId: string
  cents: number
}

export interface MonthSummary {
  month: MonthKey
  incomeCents: number
  expenseCents: number
  /** Ingresos − gastos. */
  balanceCents: number
  /** Saldo / ingresos; null si no hay ingresos. */
  savingsRate: number | null
  expensesByCategory: CategoryTotal[]
  incomeByCategory: CategoryTotal[]
}

function byCategory(entries: readonly CashflowEntry[]): CategoryTotal[] {
  const map = new Map<string, number>()
  for (const e of entries) map.set(e.categoryId, (map.get(e.categoryId) ?? 0) + e.amountCents)
  return [...map]
    .map(([categoryId, cents]) => ({ categoryId, cents }))
    .sort((a, b) => b.cents - a.cents)
}

export function summarizeMonth(entries: readonly CashflowEntry[], month: MonthKey): MonthSummary {
  const inMonth = entries.filter((e) => monthOf(e.date) === month)
  const income = inMonth.filter((e) => e.kind === 'income')
  const expenses = inMonth.filter((e) => e.kind === 'expense')
  const incomeCents = income.reduce((s, e) => s + e.amountCents, 0)
  const expenseCents = expenses.reduce((s, e) => s + e.amountCents, 0)
  const balanceCents = incomeCents - expenseCents
  return {
    month,
    incomeCents,
    expenseCents,
    balanceCents,
    savingsRate: incomeCents > 0 ? balanceCents / incomeCents : null,
    expensesByCategory: byCategory(expenses),
    incomeByCategory: byCategory(income),
  }
}

export const dismissKey = (ruleId: string, month: MonthKey) => `${ruleId}|${month}`

/**
 * Recurrentes de este mes cuyo día ya llegó y que no están anotados ni descartados (F3.5:
 * recordatorio dentro de la app). Se miran también los del mes anterior, para no perder un
 * cargo de fin de mes si la app no se abrió a tiempo.
 */
export function pendingCashflows(input: {
  rules: readonly RecurringCashflow[]
  entries: readonly CashflowEntry[]
  today: IsoDate
  dismissed?: ReadonlySet<string>
}): Occurrence[] {
  const done = new Set(
    input.entries.filter((e) => e.recurringId).map((e) => `${e.recurringId}|${monthOf(e.date)}`),
  )
  const thisMonth = monthOf(input.today)
  const months = [previousMonth(thisMonth), thisMonth]
  const out: Occurrence[] = []
  for (const month of months) {
    for (const rule of input.rules) {
      if (!rule.active || !occursInMonth(rule, month)) continue
      const date = occurrenceDate(rule, month)
      // Un recurrente nuevo propone el cargo de su mes de alta, pero no los de meses anteriores.
      if (date > input.today || month < rule.createdAt.slice(0, 7)) continue
      const key = dismissKey(rule.id, month)
      if (done.has(key) || input.dismissed?.has(key)) continue
      out.push({ rule, date })
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date))
}
