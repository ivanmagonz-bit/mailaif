import { useLiveQuery } from 'dexie-react-hooks'
import { getMeta } from '../../db/repo'
import { db } from '../../db/schema'
import { pendingCashflows, type Occurrence } from '../../domain/cashflow'
import { todayIso } from '../../domain/dates'
import { DISMISSED_CASHFLOWS_KEY } from './dismissed'

/** Recurrentes vencidos sin anotar (recordatorio dentro de la app, F3.5). */
export function usePendingCashflows(): Occurrence[] | undefined {
  return useLiveQuery(async () => {
    const [rules, entries, dismissed] = await Promise.all([
      db.recurringCashflows.toArray(),
      db.cashflow.where('recurringId').above('').toArray(),
      getMeta<string[]>(DISMISSED_CASHFLOWS_KEY),
    ])
    return pendingCashflows({
      rules,
      entries,
      today: todayIso(),
      dismissed: new Set(dismissed ?? []),
    })
  })
}
