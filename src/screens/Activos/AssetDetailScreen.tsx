import { Archive, ArchiveRestore, Pencil, Plus, RefreshCw, Repeat, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAppData } from '../../db/hooks'
import {
  deleteAsset,
  deletePrice,
  deleteRecurringRule,
  deleteTransaction,
  setAssetArchived,
  updateRecurringRule,
} from '../../db/repo'
import { formatDate, todayIso } from '../../domain/dates'
import { formatUnits } from '../../domain/decimal'
import { formatCents, formatPercent, formatSignedCents } from '../../domain/money'
import { ASSET_TYPE_LABELS, type Transaction } from '../../domain/types'
import { computePosition, latestPricePoint } from '../../domain/valuation'
import { isStale, priceAgeDays, SOURCE_LABELS } from '../../domain/prices'
import { refreshPrices } from '../../prices/refresh'
import {
  Button,
  Card,
  ConfirmSheet,
  ListGroup,
  ListRow,
  SectionHeader,
  Sheet,
} from '../../ui/components'
import { Screen } from '../../ui/Screen'
import styles from './AssetDetailScreen.module.css'

const KIND_LABELS: Record<Transaction['kind'], string> = {
  buy: 'Compra',
  sell: 'Venta',
  deposit: 'Aportación',
  withdrawal: 'Retirada',
}

export function AssetDetailScreen() {
  const { id = '' } = useParams()
  const data = useAppData()
  const navigate = useNavigate()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [refreshMsg, setRefreshMsg] = useState<string | null>(null)

  const asset = data?.assets.find((a) => a.id === id)
  const position = useMemo(
    () =>
      asset && data
        ? computePosition(asset, data.transactions, data.prices, todayIso())
        : undefined,
    [asset, data],
  )

  if (!data) return <Screen title="">{null}</Screen>
  if (!asset || !position) {
    return (
      <Screen title="Activo no encontrado" back={{ label: 'Activos', fallback: '/activos' }}>
        {null}
      </Screen>
    )
  }

  const txs = data.transactions.filter((t) => t.assetId === id)
  const prices = data.prices
    .filter((p) => p.assetId === id)
    .sort((a, b) =>
      a.date < b.date ? 1 : a.date > b.date ? -1 : a.fetchedAt < b.fetchedAt ? 1 : -1,
    )
  const rules = data.rules.filter((r) => r.assetId === id)
  const debts = data.liabilities.filter((l) => l.linkedAssetId === id)
  const isUnits = asset.valuationMode === 'units'
  const lastPoint = latestPricePoint(asset, data.prices, todayIso())

  const refreshOne = async () => {
    setRefreshing(true)
    setRefreshMsg(null)
    try {
      const r = await refreshPrices({ force: true, assetIds: [asset.id] })
      setRefreshMsg(
        r.notConfigured
          ? 'Configura el servidor de precios en Ajustes.'
          : r.failed[0]
            ? r.failed[0].error
            : 'Precio actualizado.',
      )
    } finally {
      setRefreshing(false)
    }
  }

  const remove = async () => {
    await deleteAsset(asset.id)
    navigate('/activos', { replace: true })
  }

  return (
    <Screen title={asset.name} back={{ label: 'Activos', fallback: '/activos' }}>
      <p className={styles.kicker}>
        {[ASSET_TYPE_LABELS[asset.type], asset.institution, asset.isin].filter(Boolean).join(' · ')}
        {asset.archived ? ' · Archivado' : ''}
      </p>

      <Card>
        <p className={styles.label}>Valor</p>
        <p className={`${styles.hero} tabular`}>{formatCents(position.valueCents)}</p>
        {!position.priced ? (
          <p className={styles.warn}>
            Sin {isUnits ? 'precio' : 'saldo'} registrado: se muestra lo invertido.
          </p>
        ) : position.priceDate ? (
          <p className={isStale(position.priceDate, todayIso()) ? styles.warn : styles.sub}>
            {isUnits ? 'Precio' : 'Saldo'} del {formatDate(position.priceDate)}
            {lastPoint ? ` · ${SOURCE_LABELS[lastPoint.source]}` : ''}
            {isStale(position.priceDate, todayIso())
              ? ` · desactualizado (${priceAgeDays(position.priceDate, todayIso())} días)`
              : ''}
          </p>
        ) : null}
        {asset.priceSource !== 'manual' ? (
          <p className={styles.sub}>
            Precio automático ({SOURCE_LABELS[asset.priceSource]}).{' '}
            <button
              type="button"
              className={styles.inlineButton}
              disabled={refreshing}
              onClick={refreshOne}
            >
              {refreshing ? 'Actualizando…' : 'Actualizar ahora'}
            </button>
            {refreshMsg ? <span role="status"> {refreshMsg}</span> : null}
          </p>
        ) : null}
        <dl className={styles.stats}>
          {isUnits ? (
            <div>
              <dt>Unidades</dt>
              <dd className="tabular">{formatUnits(position.units)}</dd>
            </div>
          ) : null}
          <div>
            <dt>Invertido</dt>
            <dd className="tabular">{formatCents(position.costCents)}</dd>
          </div>
          <div>
            <dt>Ganancia</dt>
            <dd className={`tabular ${position.gainCents >= 0 ? styles.pos : styles.neg}`}>
              {formatSignedCents(position.gainCents)}
              {position.returnRatio !== null ? ` (${formatPercent(position.returnRatio)})` : ''}
            </dd>
          </div>
        </dl>
      </Card>

      <div className={styles.actions}>
        <Button
          variant="tinted"
          size="medium"
          icon={<Plus size={18} />}
          onClick={() => navigate(`/anadir?activo=${asset.id}`)}
        >
          Movimiento
        </Button>
        <Button
          variant="tinted"
          size="medium"
          icon={<RefreshCw size={18} />}
          onClick={() => navigate(`/anadir?activo=${asset.id}&tipo=update`)}
        >
          Nuevo valor
        </Button>
      </div>

      {rules.length > 0 ? (
        <>
          <SectionHeader title="Aportación recurrente" />
          <Card flush>
            <ListGroup>
              {rules.flatMap((r) => [
                <ListRow
                  key={r.id}
                  leading={<Repeat size={20} className={styles.icon} aria-hidden />}
                  title={`${formatCents(r.amountCents)} el día ${r.dayOfMonth}`}
                  subtitle={r.active ? 'Activa: te la propondré cada mes' : 'En pausa'}
                  onClick={() => updateRecurringRule(r.id, { active: !r.active })}
                  value={<span className={styles.link}>{r.active ? 'Pausar' : 'Reanudar'}</span>}
                  chevron={false}
                />,
                <ListRow
                  key={`${r.id}-del`}
                  title={<span className={styles.neg}>Quitar esta regla</span>}
                  onClick={() => deleteRecurringRule(r.id)}
                  chevron={false}
                />,
              ])}
            </ListGroup>
          </Card>
        </>
      ) : null}

      <SectionHeader title="Movimientos" />
      {txs.length === 0 ? (
        <p className={styles.empty}>Sin movimientos todavía.</p>
      ) : (
        <Card flush>
          <ListGroup label="Movimientos">
            {txs.map((t) => (
              <ListRow
                key={t.id}
                title={KIND_LABELS[t.kind]}
                subtitle={[
                  formatDate(t.date),
                  t.units ? `${formatUnits(t.units)} u.` : null,
                  t.recurringRuleId ? 'Recurrente' : null,
                  t.note,
                ]
                  .filter(Boolean)
                  .join(' · ')}
                value={formatSignedCents(
                  t.kind === 'sell' || t.kind === 'withdrawal' ? -t.amountCents : t.amountCents,
                )}
                valueDetail={t.feeCents ? `Comisión ${formatCents(t.feeCents)}` : undefined}
                onClick={() => setSelectedTx(t)}
                chevron={false}
              />
            ))}
          </ListGroup>
        </Card>
      )}

      <SectionHeader title={isUnits ? 'Precios' : 'Saldos'} />
      {prices.length === 0 ? (
        <p className={styles.empty}>Sin {isUnits ? 'precios' : 'saldos'} todavía.</p>
      ) : (
        <Card flush>
          <ListGroup label={isUnits ? 'Precios' : 'Saldos'}>
            {prices.slice(0, 12).map((p) => (
              <ListRow
                key={p.id}
                title={formatCents((isUnits ? p.priceCents : p.balanceCents) ?? 0)}
                subtitle={`${formatDate(p.date)} · ${SOURCE_LABELS[p.source]}`}
                value={<Trash2 size={18} className={styles.icon} aria-label="Borrar" />}
                onClick={() => deletePrice(p.id)}
                chevron={false}
              />
            ))}
          </ListGroup>
        </Card>
      )}

      {debts.length > 0 ? (
        <>
          <SectionHeader title="Deudas vinculadas" />
          <Card flush>
            <ListGroup>
              {debts.map((l) => (
                <ListRow
                  key={l.id}
                  to={`/activos/deudas/${l.id}`}
                  title={l.name}
                  value={<span className={styles.neg}>{formatCents(-l.outstandingCents)}</span>}
                />
              ))}
            </ListGroup>
          </Card>
        </>
      ) : null}

      <div className={styles.manage}>
        <Button
          variant="plain"
          icon={<Pencil size={18} />}
          onClick={() => navigate(`/activos/${asset.id}/editar`)}
        >
          Editar
        </Button>
        <Button
          variant="plain"
          icon={asset.archived ? <ArchiveRestore size={18} /> : <Archive size={18} />}
          onClick={() => setAssetArchived(asset.id, !asset.archived)}
        >
          {asset.archived ? 'Desarchivar' : 'Archivar'}
        </Button>
        <Button
          variant="plain"
          className={styles.neg}
          icon={<Trash2 size={18} />}
          onClick={() => setConfirmDelete(true)}
        >
          Borrar
        </Button>
      </div>
      <p className={styles.footnote}>
        Archivar lo oculta del patrimonio pero conserva su historial. La rentabilidad usa coste
        medio y es informativa, no fiscal.
      </p>

      <ConfirmSheet
        open={confirmDelete}
        title="Borrar activo"
        message={`Se borrarán "${asset.name}", sus ${txs.length} movimientos y sus precios. No se puede deshacer.`}
        confirmLabel="Borrar todo"
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      />

      <Sheet open={selectedTx !== null} onClose={() => setSelectedTx(null)} title="Movimiento">
        {selectedTx ? (
          <div className={styles.txSheet}>
            <p className={styles.txLine}>
              {KIND_LABELS[selectedTx.kind]} del {formatDate(selectedTx.date)}:{' '}
              {formatCents(selectedTx.amountCents)}
            </p>
            <Button
              block
              variant="tinted"
              onClick={() => navigate(`/anadir?editar=${selectedTx.id}`)}
            >
              Editar movimiento
            </Button>
            <Button
              block
              variant="destructive"
              onClick={async () => {
                await deleteTransaction(selectedTx.id)
                setSelectedTx(null)
              }}
            >
              Borrar movimiento
            </Button>
          </div>
        ) : null}
      </Sheet>
    </Screen>
  )
}
