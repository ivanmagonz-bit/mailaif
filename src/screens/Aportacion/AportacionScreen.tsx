import { PlusCircle } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAppData } from '../../db/hooks'
import {
  addTransaction,
  createRecurringRule,
  setPrice,
  updateTransaction,
  ValidationError,
} from '../../db/repo'
import { isValidIsoDate, todayIso } from '../../domain/dates'
import {
  formatUnits,
  priceFromAmount,
  unitsFromAmount,
  unitsTimesPriceCents,
} from '../../domain/decimal'
import { formatCents } from '../../domain/money'
import { clampDayOfMonth } from '../../domain/recurring'
import type { Asset, Transaction } from '../../domain/types'
import { computePosition } from '../../domain/valuation'
import {
  AmountInput,
  Button,
  Card,
  EmptyState,
  FieldGroup,
  MoneyField,
  SegmentedControl,
  SelectField,
  TextField,
  ToggleField,
  UnitsField,
} from '../../ui/components'
import { Screen } from '../../ui/Screen'
import form from '../form.module.css'
import styles from './AportacionScreen.module.css'

type Mode = 'in' | 'out' | 'update'

export function AportacionScreen() {
  const data = useAppData()
  const [params] = useSearchParams()
  const editId = params.get('editar')

  if (!data) return <Screen title="Añadir">{null}</Screen>

  const assets = data.assets.filter((a) => !a.archived)
  const editing = editId ? data.transactions.find((t) => t.id === editId) : undefined

  if (assets.length === 0 && !editing) {
    return (
      <Screen title="Añadir">
        <EmptyState
          icon={PlusCircle}
          title="Primero, un activo"
          text="Crea un fondo, una cuenta o tu vivienda y luego registra aquí aportaciones y valores."
          action={
            <Link to="/activos/nuevo" className={styles.link}>
              Crear activo
            </Link>
          }
        />
      </Screen>
    )
  }

  const initialAsset = editing?.assetId ?? params.get('activo') ?? assets[0]?.id ?? ''
  const tipo = params.get('tipo')
  const initialMode: Mode = editing
    ? editing.kind === 'sell' || editing.kind === 'withdrawal'
      ? 'out'
      : 'in'
    : tipo === 'update'
      ? 'update'
      : tipo === 'sell'
        ? 'out'
        : 'in'

  return (
    <MovementForm
      key={`${editId ?? ''}|${initialAsset}|${initialMode}`}
      assets={editing ? data.assets : assets}
      initialAssetId={initialAsset}
      initialMode={initialMode}
      editing={editing}
      prefill={{
        amountCents: Number(params.get('importe')) > 0 ? Number(params.get('importe')) : undefined,
        date: isValidIsoDate(params.get('fecha') ?? '')
          ? (params.get('fecha') ?? undefined)
          : undefined,
        ruleId: params.get('regla') ?? undefined,
      }}
      data={data}
    />
  )
}

function MovementForm({
  assets,
  initialAssetId,
  initialMode,
  editing,
  data,
  prefill,
}: {
  assets: Asset[]
  initialAssetId: string
  initialMode: Mode
  editing?: Transaction
  prefill: { amountCents?: number; date?: string; ruleId?: string }
  data: NonNullable<ReturnType<typeof useAppData>>
}) {
  const navigate = useNavigate()
  const [assetId, setAssetId] = useState(initialAssetId)
  const [mode, setMode] = useState<Mode>(initialMode)
  const [amount, setAmount] = useState<number | null>(
    editing?.amountCents ??
      (Number.isSafeInteger(prefill.amountCents) ? (prefill.amountCents ?? null) : null),
  )
  const [date, setDate] = useState(editing?.date ?? prefill.date ?? todayIso())
  const [units, setUnits] = useState<string | null>(editing?.units ?? null)
  const [price, setPriceValue] = useState<number | null>(editing?.pricePerUnitCents ?? null)
  const [fee, setFee] = useState<number | null>(editing?.feeCents ?? null)
  const [note, setNote] = useState(editing?.note ?? '')
  const [repeat, setRepeat] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const asset = assets.find((a) => a.id === assetId)
  const isUnits = asset?.valuationMode === 'units'
  const position = asset
    ? computePosition(asset, data.transactions, data.prices, todayIso())
    : undefined

  const modeOptions = [
    { value: 'in' as const, label: isUnits ? 'Compra' : 'Aportación' },
    { value: 'out' as const, label: isUnits ? 'Venta' : 'Retirada' },
    ...(editing ? [] : [{ value: 'update' as const, label: 'Actualizar valor' }]),
  ]

  // Unidades ⇄ precio: el último que escribes manda y el otro se calcula con el importe.
  const onAmount = (c: number | null) => {
    setAmount(c)
    if (c !== null && price !== null && isUnits) setUnits(unitsFromAmount(c, price))
  }
  const onPrice = (p: number | null) => {
    setPriceValue(p)
    if (p !== null && amount !== null && isUnits) setUnits(unitsFromAmount(amount, p))
  }
  const onUnits = (u: string | null) => {
    setUnits(u)
    if (u !== null && amount !== null && isUnits) setPriceValue(priceFromAmount(amount, u))
  }

  const dateOk = isValidIsoDate(date) && date <= todayIso()
  const needsUnits = isUnits && mode !== 'update'
  const valid =
    asset !== undefined &&
    dateOk &&
    (mode === 'update'
      ? isUnits
        ? price !== null && price > 0
        : amount !== null
      : amount !== null && amount > 0 && (!needsUnits || (units !== null && units !== '0')))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!asset || !valid) return
    setSaving(true)
    setError(null)
    try {
      if (mode === 'update') {
        await setPrice(
          isUnits
            ? { assetId: asset.id, date, priceCents: price ?? 0, source: 'manual' }
            : { assetId: asset.id, date, balanceCents: amount ?? 0, source: 'manual' },
        )
      } else {
        const kind = isUnits
          ? mode === 'in'
            ? 'buy'
            : 'sell'
          : mode === 'in'
            ? 'deposit'
            : 'withdrawal'
        let recurringRuleId = editing?.recurringRuleId ?? prefill.ruleId
        if (!editing && repeat && mode === 'in' && amount !== null) {
          const rule = await createRecurringRule({
            assetId: asset.id,
            amountCents: amount,
            dayOfMonth: clampDayOfMonth(Number(date.slice(8, 10))),
            active: true,
          })
          recurringRuleId = rule.id
        }
        const input = {
          assetId: asset.id,
          kind,
          date,
          amountCents: amount ?? 0,
          units: isUnits ? (units ?? undefined) : undefined,
          pricePerUnitCents: isUnits && price !== null ? price : undefined,
          feeCents: fee ?? undefined,
          note,
          recurringRuleId,
        } as const
        if (editing) await updateTransaction(editing.id, input)
        else await addTransaction(input)
        // El precio de la operación también es un precio conocido de ese día.
        if (isUnits && price !== null)
          await setPrice({ assetId: asset.id, date, priceCents: price, source: 'manual' })
      }
      navigate(`/activos/${asset.id}`, { replace: Boolean(editing) })
    } catch (err) {
      if (err instanceof ValidationError) setError(err.message)
      else throw err
    } finally {
      setSaving(false)
    }
  }

  const preview =
    mode === 'update' && isUnits && price !== null && position
      ? `Valor resultante: ${formatCents(unitsTimesPriceCents(position.units, price))} (${formatUnits(position.units)} u.)`
      : null

  return (
    <Screen
      title={editing ? 'Editar movimiento' : 'Añadir'}
      back={editing ? { label: 'Atrás', fallback: `/activos/${assetId}` } : undefined}
    >
      <form className={form.form} onSubmit={submit} noValidate>
        <SegmentedControl
          label="Tipo de movimiento"
          options={modeOptions}
          value={mode}
          onChange={setMode}
        />

        <FieldGroup>
          <SelectField
            label="Activo"
            value={assetId}
            options={assets.map((a) => ({ value: a.id, label: a.name }))}
            onChange={(v) => {
              setAssetId(v)
              setUnits(null)
              setPriceValue(null)
            }}
            disabled={Boolean(editing)}
          />
        </FieldGroup>

        <Card className={styles.amountCard}>
          {mode === 'update' && isUnits ? (
            <AmountInput label="Precio por unidad" value={price} onChange={onPrice} large />
          ) : (
            <AmountInput
              label={
                mode === 'update'
                  ? asset?.type === 'real_estate'
                    ? 'Valor actual'
                    : 'Saldo actual'
                  : 'Importe'
              }
              value={amount}
              onChange={onAmount}
              large
            />
          )}
          {preview ? <p className={styles.preview}>{preview}</p> : null}
        </Card>

        <FieldGroup>
          <TextField
            label="Fecha"
            type="date"
            value={date}
            max={todayIso()}
            onChange={setDate}
            error={dateOk ? undefined : 'Fecha no válida o futura'}
          />
          {needsUnits ? (
            <>
              <MoneyField
                label="Precio por unidad"
                value={price}
                onChange={onPrice}
                placeholder="Opcional"
              />
              <UnitsField
                label="Unidades"
                value={units}
                onChange={onUnits}
                hint={
                  mode === 'out' && position
                    ? `Tienes ${formatUnits(position.units)} u.`
                    : 'Se calculan con el precio, o escríbelas del extracto.'
                }
              />
            </>
          ) : null}
          {mode !== 'update' ? (
            <MoneyField label="Comisión" value={fee} onChange={setFee} placeholder="0,00" />
          ) : null}
          {mode !== 'update' ? (
            <TextField
              label="Nota"
              value={note}
              onChange={setNote}
              placeholder="Opcional"
              maxLength={140}
            />
          ) : null}
          {mode === 'in' && !editing && !prefill.ruleId ? (
            <ToggleField
              label="Repetir cada mes"
              checked={repeat}
              onChange={setRepeat}
              hint={
                repeat
                  ? 'Cada mes te la propondré para confirmarla; nunca se crea sola.'
                  : undefined
              }
            />
          ) : null}
        </FieldGroup>

        {error ? (
          <p className={form.formError} role="alert">
            {error}
          </p>
        ) : null}
        <Button type="submit" block disabled={!valid || saving} className={form.submit}>
          Guardar
        </Button>
      </form>
    </Screen>
  )
}
