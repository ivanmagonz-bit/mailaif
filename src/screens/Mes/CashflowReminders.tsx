import { BellRing, CalendarClock } from 'lucide-react'
import { confirmRecurringCashflow } from '../../db/repo'
import { upcomingOccurrences } from '../../domain/cashflow'
import { addDays, formatDayShort, todayIso } from '../../domain/dates'
import { formatCents } from '../../domain/money'
import type { RecurringCashflow } from '../../domain/types'
import { Button, Card, SectionHeader } from '../../ui/components'
import { dismissOccurrence } from './dismissed'
import { usePendingCashflows } from './usePending'
import styles from './Mes.module.css'

const signed = (r: RecurringCashflow) =>
  `${r.kind === 'income' ? '+' : '−'}${formatCents(r.amountCents)}`

/**
 * Avisos dentro de la app (F3.5): cargos e ingresos fijos vencidos para confirmar y los de los
 * próximos 7 días. Las notificaciones push quedan para más adelante.
 */
export function CashflowReminders({ rules }: { rules: readonly RecurringCashflow[] }) {
  const pending = usePendingCashflows()
  const today = todayIso()
  const soon = upcomingOccurrences(rules, addDays(today, 1), 6)
  if (!pending) return null

  return (
    <>
      {pending.length > 0 ? (
        <>
          <SectionHeader title="Pendiente de confirmar" />
          <Card flush>
            <ul className={styles.reminders} aria-label="Pendiente de confirmar">
              {pending.map(({ rule, date }) => (
                <li key={`${rule.id}|${date}`} className={styles.reminder}>
                  <BellRing size={20} className={styles.reminderIcon} aria-hidden />
                  <div className={styles.reminderText}>
                    <p className={styles.reminderTitle}>
                      {rule.name} <span className="tabular">{signed(rule)}</span>
                    </p>
                    <p className={styles.reminderSub}>
                      {formatDayShort(date)}
                      {rule.liabilityId && rule.principalCents
                        ? ` · amortiza ${formatCents(rule.principalCents)}`
                        : ''}
                    </p>
                  </div>
                  <div className={styles.reminderButtons}>
                    <Button
                      size="small"
                      variant="plain"
                      onClick={() => dismissOccurrence(rule.id, date)}
                    >
                      Omitir
                    </Button>
                    <Button size="small" onClick={() => confirmRecurringCashflow(rule, date)}>
                      Anotar
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </>
      ) : null}
      {soon.length > 0 ? (
        <>
          <SectionHeader title="Próximos 7 días" />
          <Card flush>
            <ul className={styles.reminders} aria-label="Próximos 7 días">
              {soon.map(({ rule, date }) => (
                <li key={`${rule.id}|${date}`} className={styles.reminder}>
                  <CalendarClock size={20} className={styles.soonIcon} aria-hidden />
                  <div className={styles.reminderText}>
                    <p className={styles.reminderTitle}>{rule.name}</p>
                    <p className={styles.reminderSub}>{formatDayShort(date)}</p>
                  </div>
                  <span className={`${styles.amount} tabular`}>{signed(rule)}</span>
                </li>
              ))}
            </ul>
          </Card>
        </>
      ) : null}
    </>
  )
}
