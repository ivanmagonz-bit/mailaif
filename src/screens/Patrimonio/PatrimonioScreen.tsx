import { ChartPie } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { LAST_BACKUP_KEY } from '../../backup/backup'
import { daysSince } from '../../backup/storage'
import { getMeta } from '../../db/repo'
import { useAppData, useNetWorth } from '../../db/hooks'
import { monthOf, todayIso } from '../../domain/dates'
import { formatCents, formatPercent, formatSignedCents } from '../../domain/money'
import { monthChange } from '../../domain/snapshots'
import { ASSET_TYPE_LABELS } from '../../domain/types'
import { distribution } from '../../domain/valuation'
import {
  Button,
  Card,
  Chips,
  ConfirmSheet,
  EmptyState,
  ListGroup,
  ListRow,
  SectionHeader,
  TYPE_COLORS,
  TypeBadge,
} from '../../ui/components'
import { Screen } from '../../ui/Screen'
import { EvolutionChart } from './EvolutionChart'
import { RecurringProposals } from './RecurringProposals'
import { closeCurrentMonth } from '../../app/startup'
import { useState } from 'react'
import { formatMonthLong } from '../../domain/dates'
import styles from './PatrimonioScreen.module.css'

type Period = '6m' | '1y' | '3y' | 'all'
const PERIODS: readonly { value: Period; label: string; months: number }[] = [
  { value: '6m', label: '6M', months: 6 },
  { value: '1y', label: '1A', months: 12 },
  { value: '3y', label: '3A', months: 36 },
  { value: 'all', label: 'Todo', months: 0 },
]

const pct = (share: number) => (share > 0 && share < 0.01 ? '<1 %' : `${Math.round(share * 100)} %`)

export function PatrimonioScreen() {
  const data = useAppData()
  const nw = useNetWorth(data)
  const [closeOpen, setCloseOpen] = useState(false)
  const [period, setPeriod] = useState<Period>('all')
  const lastBackup = useLiveQuery(async () => (await getMeta<string>(LAST_BACKUP_KEY)) ?? null, [])

  if (!data || !nw) return <Screen title="Patrimonio">{null}</Screen>

  if (data.assets.length === 0 && data.liabilities.length === 0) {
    return (
      <Screen title="Patrimonio">
        <EmptyState
          icon={ChartPie}
          title="Empieza por tus activos"
          text="Añade tus fondos, cuentas, vivienda y deudas para ver aquí tu patrimonio neto y su evolución."
          action={
            <Link to="/activos/nuevo" className={styles.link}>
              Añadir el primero
            </Link>
          }
        />
      </Screen>
    )
  }

  const month = monthOf(todayIso())
  const change = monthChange(nw.netWorthCents, data.snapshots, month)
  const parts = distribution(nw.byType)
  const series = [
    ...data.snapshots
      .filter((s) => s.month < month)
      .map((s) => ({ month: s.month, cents: s.netWorthCents })),
    { month, cents: nw.netWorthCents },
  ]
  const months = PERIODS.find((p) => p.value === period)?.months ?? 0
  const visible = months ? series.slice(-(months + 1)) : series

  return (
    <Screen title="Patrimonio">
      <section className={styles.heroSection} aria-labelledby="neto-label">
        <p id="neto-label" className={styles.label}>
          Patrimonio neto
        </p>
        <p className={`${styles.hero} tabular`} data-testid="net-worth">
          {formatCents(nw.netWorthCents)}
        </p>
        {change ? (
          <p
            className={`${styles.change} mono ${change.deltaCents >= 0 ? styles.pos : styles.neg}`}
          >
            {formatSignedCents(change.deltaCents)}
            {change.ratio !== null ? ` · ${formatPercent(change.ratio)}` : ''}{' '}
            <span className={styles.since}>este mes</span>
          </p>
        ) : (
          <p className={styles.since}>
            La variación mensual aparecerá tras el primer cierre de mes.
          </p>
        )}
        {nw.unpricedAssetIds.length > 0 ? (
          <p className={styles.warn}>
            {nw.unpricedAssetIds.length === 1
              ? '1 activo sin valor actual'
              : `${nw.unpricedAssetIds.length} activos sin valor actual`}
            : se cuenta lo invertido.
          </p>
        ) : null}
        {series.length > 1 ? (
          <>
            <EvolutionChart data={visible} />
            <Chips
              label="Periodo del gráfico"
              options={PERIODS.filter((p) => p.months === 0 || series.length > p.months / 2)}
              value={period}
              onChange={setPeriod}
            />
          </>
        ) : null}
      </section>

      <RecurringProposals data={data} />

      {lastBackup !== undefined && (daysSince(lastBackup ?? undefined) ?? Infinity) > 7 ? (
        <Link to="/ajustes" className={styles.backupBanner}>
          {lastBackup
            ? `Tu última copia es de hace ${daysSince(lastBackup)} días.`
            : 'Aún no has hecho ninguna copia de seguridad.'}{' '}
          Tus datos solo están en este dispositivo: <strong>haz una copia</strong>.
        </Link>
      ) : null}

      {parts.length > 0 ? (
        <>
          <SectionHeader title="Distribución" />
          <Card>
            <div
              className={styles.bar}
              role="img"
              aria-label={parts
                .map((p) => `${ASSET_TYPE_LABELS[p.type]} ${pct(p.share)}`)
                .join(', ')}
            >
              {parts.map((p) => (
                <span key={p.type} style={{ flexGrow: p.share, background: TYPE_COLORS[p.type] }} />
              ))}
            </div>
            <ul className={styles.legend}>
              {parts.map((p) => (
                <li key={p.type}>
                  <span
                    className={styles.dot}
                    style={{ background: TYPE_COLORS[p.type] }}
                    aria-hidden
                  />
                  {ASSET_TYPE_LABELS[p.type]} <span className={styles.share}>{pct(p.share)}</span>
                </li>
              ))}
            </ul>
          </Card>
        </>
      ) : null}

      <SectionHeader title="Por tipo" />
      <Card flush>
        <ListGroup label="Desglose por tipo">
          {parts.map((p) => (
            <ListRow
              key={p.type}
              leading={<TypeBadge type={p.type} />}
              title={ASSET_TYPE_LABELS[p.type]}
              value={formatCents(p.cents)}
              to="/activos"
            />
          ))}
          {nw.totalLiabilitiesCents > 0 ? (
            <ListRow
              leading={<TypeBadge type="debt" />}
              title="Deudas"
              value={<span className={styles.neg}>{formatCents(-nw.totalLiabilitiesCents)}</span>}
              to="/activos"
            />
          ) : null}
        </ListGroup>
      </Card>

      <Card flush>
        <ListGroup>
          <ListRow title="Total activos" value={formatCents(nw.totalAssetsCents)} />
          <ListRow
            title="Total invertido"
            value={formatCents(nw.totalCostCents)}
            valueDetail="aportado menos retirado"
          />
        </ListGroup>
      </Card>

      {data.snapshots.some((x) => x.month === month) ? (
        <p className={styles.closed}>{formatMonthLong(month)} ya está cerrado.</p>
      ) : (
        <Button variant="plain" onClick={() => setCloseOpen(true)}>
          Cerrar {formatMonthLong(month)}
        </Button>
      )}
      <ConfirmSheet
        open={closeOpen}
        destructive={false}
        title="Cerrar mes"
        message={`Se guardará la foto de ${formatMonthLong(month)} con los valores de hoy (${formatCents(nw.netWorthCents)}). Después no cambia. Si no lo cierras, se hará solo al empezar el mes siguiente.`}
        confirmLabel="Cerrar mes"
        onConfirm={async () => {
          await closeCurrentMonth()
          setCloseOpen(false)
        }}
        onCancel={() => setCloseOpen(false)}
      />
    </Screen>
  )
}
