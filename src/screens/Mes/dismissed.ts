import { dismissKey } from '../../domain/cashflow'
import { monthOf, previousMonth, todayIso } from '../../domain/dates'
import { getMeta, setMeta } from '../../db/repo'

/** Recurrentes omitidos ("id|AAAA-MM"). Solo se guardan los de este mes y el anterior. */
export const DISMISSED_CASHFLOWS_KEY = 'dismissedCashflows'

export async function dismissOccurrence(ruleId: string, date: string): Promise<void> {
  const month = monthOf(todayIso())
  const keepMonths = [month, previousMonth(month)]
  const current = (await getMeta<string[]>(DISMISSED_CASHFLOWS_KEY)) ?? []
  const kept = current.filter((k) => keepMonths.some((m) => k.endsWith(`|${m}`)))
  await setMeta(DISMISSED_CASHFLOWS_KEY, [...kept, dismissKey(ruleId, monthOf(date))])
}
