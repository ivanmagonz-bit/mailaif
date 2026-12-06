import { CalendarDays } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useCashflowData } from '../../db/hooks'
import { monthlyEquivalentCents, recurringTotals, upcomingOccurrences } from '../../domain/cashflow'
import { capitalize, formatDayShort, todayIso } from '../../domain/dates'
import { formatCents } from '../../domain/money'
import { FREQUENCY_LABELS, type IsoDate, type RecurringCashflow } from '../../domain/types'
import { Card, EmptyState, ListGroup, ListRow, SectionHeader } from '../../ui/components'
import { Screen } from '../../ui/Screen'
import styles from './Mes.module.css'

const CALENDAR_DAYS = 45

const signed = (r: RecurringCashflow) =>
  `${r.kind === 'income' ? '+' : '−'}${formatCents(r.amountCents)}`

/** Recurrentes (F3.3): calendario de próximos cargos y totales de suscripciones. */
export function RecurrentesScreen() {
  const data = useCashflowData()
  const addLink = (
    <Link to="/mes/recurrentes/nuevo" className={styles.addLink}>
      Nuevo
    </Link>
  )
  if (!data) return <Screen title="Recurrentes">{null}</Screen>

  const back = { label: 'Mes', fallback: '/mes' }
  if (data.recurring.length === 0) {
    return (
      <Screen title="Recurrentes" back={back} action={addLink}>
        <EmptyState
          icon={CalendarDays}
          title="Sin recurrentes"
          text="Añade suscripciones, recibos del hogar, la nómina o la cuota de la hipoteca. Cada mes te propondremos anotarlos."
          action={
            <Link to="/mes/recurrentes/nuevo" className={styles.addLink}>
              Añadir el primero
            </Link>
          }
        />
      </Screen>
    )
  }

  const subs = recurringTotals(data.recurring, (r) => r.kind === 'expense' && r.subscription)
  const fixed = recurringTotals(data.recurring, (r) => r.kind === 'expense')
  const income = recurringTotals(data.recurring, (r) => r.kind === 'income')
  const upcoming = upcomingOccurrences(data.recurring, todayIso(), CALENDAR_DAYS)
  const byDay = new Map<IsoDate, typeof upcoming>()
  for (const o of upcoming) byDay.set(o.date, [...(byDay.get(o.date) ?? []), o])
  const catName = (id: string) => data.categoryById.get(id)?.name ?? 'Sin categoría'

  return (
    <Screen title="Recurrentes" back={back} action={addLink}>
      <Card>
        <dl className={styles.totals}>
          <div>
            <dt>Suscripciones</dt>
            <dd className="tabular" data-testid="subs-monthly">
              {formatCents(subs.monthlyCents)}/mes
              <small>{formatCents(subs.yearlyCents)}/año</small>
            </dd>
          </div>
          <div>
            <dt>Gastos fijos</dt>
            <dd className="tabular">
              {formatCents(fixed.monthlyCents)}/mes
              <small>{formatCents(fixed.yearlyCents)}/año</small>
            </dd>
          </div>
          {income.count > 0 ? (
            <div>
              <dt>Ingresos fijos</dt>
              <dd className="tabular">{formatCents(income.monthlyCents)}/mes</dd>
            </div>
          ) : null}
          {income.count > 0 ? (
            <div>
              <dt>Margen fijo</dt>
              <dd className="tabular">
                {formatCents(income.monthlyCents - fixed.monthlyCents)}/mes
              </dd>
            </div>
          ) : null}
        </dl>
      </Card>

      <SectionHeader title={`Calendario · próximos ${CALENDAR_DAYS} días`} />
      <Card flush>
        {byDay.size === 0 ? (
          <p className={styles.dayLabel}>Nada en estas fechas.</p>
        ) : (
          [...byDay].map(([date, items]) => (
            <div key={date}>
              <p className={styles.dayLabel}>{capitalize(formatDayShort(date))}</p>
              <ListGroup>
                {items.map(({ rule }) => (
                  <ListRow
                    key={rule.id}
                    title={rule.name}
                    value={
                      <span className={rule.kind === 'income' ? styles.pos : ''}>
                        {signed(rule)}
                      </span>
                    }
                    chevron={false}
                  />
                ))}
              </ListGroup>
            </div>
          ))
        )}
      </Card>

      <SectionHeader title="Todos" />
      <Card flush>
        <ListGroup label="Recurrentes">
          {data.recurring.map((r) => (
            <ListRow
              key={r.id}
              title={r.active ? r.name : `${r.name} (pausado)`}
              subtitle={[
                `${FREQUENCY_LABELS[r.frequency]}, día ${r.dayOfMonth}`,
                catName(r.categoryId),
                r.subscription ? 'suscripción' : '',
                r.liabilityId ? 'amortiza deuda' : '',
              ]
                .filter(Boolean)
                .join(' · ')}
              value={signed(r)}
              valueDetail={
                r.frequency === 'monthly'
                  ? undefined
                  : `${formatCents(monthlyEquivalentCents(r))}/mes`
              }
              to={`/mes/recurrentes/${r.id}`}
            />
          ))}
        </ListGroup>
      </Card>
    </Screen>
  )
}
