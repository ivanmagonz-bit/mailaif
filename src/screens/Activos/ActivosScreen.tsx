import { Layers, Plus, RefreshCw } from 'lucide-react'
import { Fragment, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { positionsById, useAppData, useNetWorth } from '../../db/hooks'
import { formatCents, formatPercent } from '../../domain/money'
import { todayIso } from '../../domain/dates'
import { isStale } from '../../domain/prices'
import { refreshPrices, type RefreshSummary } from '../../prices/refresh'
import {
  ASSET_GROUPS,
  ASSET_TYPE_LABELS,
  LIABILITY_TYPE_LABELS,
  type AssetGroupId,
} from '../../domain/types'
import {
  Button,
  Card,
  Chips,
  EmptyState,
  ListGroup,
  ListRow,
  SectionHeader,
  Sheet,
  TypeBadge,
} from '../../ui/components'
import { Screen } from '../../ui/Screen'
import styles from './ActivosScreen.module.css'

type Filter = 'all' | AssetGroupId | 'debts'

const filters: readonly { value: Filter; label: string }[] = [
  { value: 'all', label: 'Todo' },
  ...ASSET_GROUPS.map((g) => ({ value: g.id, label: g.label })),
  { value: 'debts', label: 'Deudas' },
]

export function ActivosScreen() {
  const data = useAppData()
  const nw = useNetWorth(data)
  const positions = useMemo(() => positionsById(nw), [nw])
  const [filter, setFilter] = useState<Filter>('all')
  const [showArchived, setShowArchived] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const navigate = useNavigate()
  const [refreshing, setRefreshing] = useState(false)
  const [refreshResult, setRefreshResult] = useState<RefreshSummary | null>(null)

  const refresh = async () => {
    setRefreshing(true)
    try {
      setRefreshResult(await refreshPrices({ force: true }))
    } finally {
      setRefreshing(false)
    }
  }

  const hasAuto = data?.assets.some((a) => !a.archived && a.priceSource !== 'manual') ?? false

  const addButton = (
    <button
      type="button"
      className={styles.add}
      aria-label="Añadir activo o deuda"
      onClick={() => setAddOpen(true)}
    >
      <Plus size={22} aria-hidden />
    </button>
  )

  const headerActions = (
    <div className={styles.headerActions}>
      {hasAuto ? (
        <button
          type="button"
          className={`${styles.add} ${refreshing ? styles.spinning : ''}`}
          aria-label="Actualizar precios"
          disabled={refreshing}
          onClick={refresh}
        >
          <RefreshCw size={20} aria-hidden />
        </button>
      ) : null}
      {addButton}
    </div>
  )

  const addSheet = (
    <Sheet open={addOpen} onClose={() => setAddOpen(false)} title="Añadir">
      <div className={styles.addOptions}>
        <Button block onClick={() => navigate('/activos/nuevo')}>
          Nuevo activo
        </Button>
        <Button block variant="tinted" onClick={() => navigate('/activos/deudas/nueva')}>
          Nueva deuda o hipoteca
        </Button>
      </div>
    </Sheet>
  )

  if (!data) return <Screen title="Activos">{null}</Screen>

  const visibleAssets = data.assets.filter((a) => a.archived === showArchived)
  const archivedCount = data.assets.filter((a) => a.archived).length

  if (data.assets.length === 0 && data.liabilities.length === 0) {
    return (
      <Screen title="Activos" action={addButton}>
        <EmptyState
          icon={Layers}
          title="Aún no hay activos"
          text="Fondos, acciones, cuentas, cripto, vivienda y deudas aparecerán aquí."
          action={
            <Link to="/activos/nuevo" className={styles.link}>
              Añadir el primero
            </Link>
          }
        />
        {addSheet}
      </Screen>
    )
  }

  const groups = ASSET_GROUPS.filter((g) => filter === 'all' || filter === g.id)
    .map((g) => ({
      ...g,
      assets: visibleAssets.filter((a) => (g.types as readonly string[]).includes(a.type)),
    }))
    .filter((g) => g.assets.length > 0)

  const showDebts =
    !showArchived && (filter === 'all' || filter === 'debts') && data.liabilities.length > 0
  const assetName = (id?: string) => data.assets.find((a) => a.id === id)?.name

  return (
    <Screen title="Activos" action={headerActions}>
      {refreshResult ? (
        <p className={styles.refreshStatus} role="status">
          {refreshResult.notConfigured
            ? 'Para actualizar precios solos, configura el servidor de precios en Ajustes.'
            : `${refreshResult.updated} precios actualizados${refreshResult.failed.length ? `; fallaron ${refreshResult.failed.length}: ${refreshResult.failed.map((f) => `${f.name} (${f.error})`).join(', ')}` : '.'}`}
        </p>
      ) : null}
      <Chips label="Filtrar" options={filters} value={filter} onChange={setFilter} />

      {groups.map((g) => {
        const total = g.assets.reduce((s, a) => s + (positions.get(a.id)?.valueCents ?? 0), 0)
        return (
          <Fragment key={g.id}>
            <SectionHeader
              title={g.label}
              action={<span className={styles.total}>{formatCents(total)}</span>}
            />
            <Card flush>
              <ListGroup label={g.label}>
                {g.assets.map((a) => {
                  const p = positions.get(a.id)
                  return (
                    <ListRow
                      key={a.id}
                      to={`/activos/${a.id}`}
                      leading={<TypeBadge type={a.type} />}
                      title={a.name}
                      subtitle={[a.institution, ASSET_TYPE_LABELS[a.type]]
                        .filter(Boolean)
                        .join(' · ')}
                      value={p ? formatCents(p.valueCents) : '—'}
                      valueDetail={
                        p && !p.priced ? (
                          <span className={styles.warn}>Sin valor</span>
                        ) : p && isStale(p.priceDate, todayIso()) ? (
                          <span className={styles.warn}>Precio antiguo</span>
                        ) : p?.returnRatio != null ? (
                          <span className={p.returnRatio >= 0 ? styles.pos : styles.neg}>
                            {formatPercent(p.returnRatio)}
                          </span>
                        ) : undefined
                      }
                    />
                  )
                })}
              </ListGroup>
            </Card>
          </Fragment>
        )
      })}

      {showDebts ? (
        <>
          <SectionHeader
            title="Deudas"
            action={
              <span className={styles.total}>
                {formatCents(-data.liabilities.reduce((s, l) => s + l.outstandingCents, 0))}
              </span>
            }
          />
          <Card flush>
            <ListGroup label="Deudas">
              {data.liabilities.map((l) => (
                <ListRow
                  key={l.id}
                  to={`/activos/deudas/${l.id}`}
                  leading={<TypeBadge type="debt" />}
                  title={l.name}
                  subtitle={[LIABILITY_TYPE_LABELS[l.type], assetName(l.linkedAssetId)]
                    .filter(Boolean)
                    .join(' · ')}
                  value={<span className={styles.neg}>{formatCents(-l.outstandingCents)}</span>}
                />
              ))}
            </ListGroup>
          </Card>
        </>
      ) : null}

      {groups.length === 0 && !showDebts ? (
        <p className={styles.none}>No hay nada en este filtro.</p>
      ) : null}

      {archivedCount > 0 ? (
        <Button
          variant="plain"
          className={styles.archivedToggle}
          onClick={() => setShowArchived((v) => !v)}
        >
          {showArchived ? 'Ver activos actuales' : `Ver archivados (${archivedCount})`}
        </Button>
      ) : null}
      {addSheet}
    </Screen>
  )
}
