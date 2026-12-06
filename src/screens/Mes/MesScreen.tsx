import { ChevronLeft, ChevronRight, Wallet } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { useCashflowData } from '../../db/hooks'
import { recurringTotals, summarizeMonth } from '../../domain/cashflow'
import {
  capitalize,
  formatDate,
  formatMonthLong,
  monthOf,
  nextMonth,
  previousMonth,
  todayIso,
} from '../../domain/dates'
import { formatCents } from '../../domain/money'
import { Card, EmptyState, ListGroup, ListRow, SectionHeader } from '../../ui/components'
import { Screen } from '../../ui/Screen'
import { CashflowReminders } from './CashflowReminders'
import styles from './Mes.module.css'

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/u

/** Sección "Mes" (F3.2): ingresos, gastos, saldo y tasa de ahorro, anotados a mano. */
export function MesScreen() {
  const data = useCashflowData()
  const [params, setParams] = useSearchParams()
  const current = monthOf(todayIso())
  const requested = params.get('m') ?? ''
  const month = MONTH_RE.test(requested) ? requested : current

  if (!data) return <Screen title="Mes">{null}</Screen>

  const summary = summarizeMonth(data.entries, month)
  const entries = data.entries.filter((e) => monthOf(e.date) === month)
  const subs = recurringTotals(data.recurring, (r) => r.kind === 'expense' && r.subscription)
  const fixed = recurringTotals(data.recurring, (r) => r.kind === 'expense')
  const catName = (id: string) => data.categoryById.get(id)?.name ?? 'Sin categoría'
  const goTo = (m: string) => setParams(m === current ? {} : { m }, { replace: true })
  const newEntry = (kind: 'expense' | 'income') =>
    `/mes/nuevo?tipo=${kind}${month === current ? '' : `&fecha=${month}-01`}`
  const maxCategory = summary.expensesByCategory[0]?.cents ?? 0

  return (
    <Screen
      title="Mes"
      action={
        <Link to={newEntry('expense')} className={styles.addLink}>
          Nuevo
        </Link>
      }
    >
      <Card>
        <div className={styles.monthNav}>
          <button
            type="button"
            className={styles.navButton}
            aria-label="Mes anterior"
            onClick={() => goTo(previousMonth(month))}
          >
            <ChevronLeft size={22} aria-hidden />
          </button>
          <p className={styles.monthTitle} aria-live="polite">
            {capitalize(formatMonthLong(month))}
          </p>
          <button
            type="button"
            className={styles.navButton}
            aria-label="Mes siguiente"
            disabled={month >= current}
            onClick={() => goTo(nextMonth(month))}
          >
            <ChevronRight size={22} aria-hidden />
          </button>
        </div>
        <dl className={styles.summary}>
          <div>
            <dt>Ingresos</dt>
            <dd className={`${styles.pos} tabular`} data-testid="month-income">
              {formatCents(summary.incomeCents)}
            </dd>
          </div>
          <div>
            <dt>Gastos</dt>
            <dd className={`${styles.neg} tabular`} data-testid="month-expense">
              {formatCents(summary.expenseCents)}
            </dd>
          </div>
          <div>
            <dt>Saldo</dt>
            <dd className="tabular" data-testid="month-balance">
              {formatCents(summary.balanceCents)}
            </dd>
          </div>
          <div>
            <dt>Tasa de ahorro</dt>
            <dd className="tabular" data-testid="savings-rate">
              {summary.savingsRate === null ? '—' : `${Math.round(summary.savingsRate * 100)} %`}
            </dd>
          </div>
        </dl>
        <div className={styles.quickAdd}>
          <Link to={newEntry('expense')} className={styles.quickButton}>
            − Gasto
          </Link>
          <Link to={newEntry('income')} className={styles.quickButton}>
            + Ingreso
          </Link>
        </div>
      </Card>

      {month === current ? <CashflowReminders rules={data.recurring} /> : null}

      <Card flush>
        <ListGroup>
          <ListRow
            title="Recurrentes y suscripciones"
            subtitle={
              fixed.count > 0
                ? `Fijos ${formatCents(fixed.monthlyCents)}/mes · suscripciones ${formatCents(subs.monthlyCents)}/mes`
                : 'Recibos, suscripciones, nómina y cuota de la hipoteca'
            }
            to="/mes/recurrentes"
          />
        </ListGroup>
      </Card>

      {summary.expensesByCategory.length > 0 ? (
        <>
          <SectionHeader title="Gastos por categoría" />
          <Card>
            <ul className={styles.categories} aria-label="Gastos por categoría">
              {summary.expensesByCategory.map((c) => (
                <li key={c.categoryId}>
                  <div className={styles.categoryRow}>
                    <span>{catName(c.categoryId)}</span>
                    <span className="tabular">{formatCents(c.cents)}</span>
                  </div>
                  <div className={styles.track} aria-hidden>
                    <span style={{ width: `${(c.cents / maxCategory) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </>
      ) : null}

      <SectionHeader title="Movimientos" />
      {entries.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="Sin movimientos este mes"
          text="Anota tus ingresos y gastos a mano. Los recibos fijos te los propondremos cada mes."
        />
      ) : (
        <Card flush>
          <ListGroup label="Movimientos del mes">
            {entries.map((e) => (
              <ListRow
                key={e.id}
                title={catName(e.categoryId)}
                subtitle={[formatDate(e.date), e.note].filter(Boolean).join(' · ')}
                value={
                  <span className={e.kind === 'income' ? styles.pos : undefined}>
                    {e.kind === 'income' ? '+' : '−'}
                    {formatCents(e.amountCents)}
                  </span>
                }
                to={`/mes/${e.id}`}
              />
            ))}
          </ListGroup>
        </Card>
      )}
    </Screen>
  )
}
