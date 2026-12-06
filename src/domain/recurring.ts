import { monthOf } from './dates'
import type { IsoDate, RecurringRule, Transaction } from './types'

/**
 * Aportaciones recurrentes (F1.10). Nunca se crean a ciegas: se proponen para confirmar.
 * Una regla está pendiente en el mes si ya pasó su día y no hay transacción con su id ese mes.
 */

export interface RecurringProposal {
  rule: RecurringRule
  date: IsoDate
}

export function pendingRecurring(input: {
  rules: readonly RecurringRule[]
  transactions: readonly Transaction[]
  today: IsoDate
  /** Propuestas descartadas este mes: "ruleId|AAAA-MM". */
  dismissed?: ReadonlySet<string>
}): RecurringProposal[] {
  const month = monthOf(input.today)
  const day = Number(input.today.slice(8, 10))
  const done = new Set(
    input.transactions
      .filter((t) => t.recurringRuleId && monthOf(t.date) === month)
      .map((t) => t.recurringRuleId),
  )
  return input.rules
    .filter((r) => r.active && r.dayOfMonth <= day && !done.has(r.id))
    .filter((r) => !input.dismissed?.has(`${r.id}|${month}`))
    .map((rule) => ({ rule, date: `${month}-${String(rule.dayOfMonth).padStart(2, '0')}` }))
}

export function clampDayOfMonth(day: number): number {
  return Math.min(28, Math.max(1, Math.round(day)))
}
