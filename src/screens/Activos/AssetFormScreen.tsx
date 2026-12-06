import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { createAsset, setPrice, updateAsset, ValidationError, type AssetInput } from '../../db/repo'
import { db } from '../../db/schema'
import { todayIso } from '../../domain/dates'
import { validateIsin } from '../../domain/isin'
import { autoSourceFor, SOURCE_LABELS } from '../../domain/prices'
import {
  ASSET_TYPES,
  ASSET_TYPE_LABELS,
  defaultsForType,
  type Asset,
  type AssetType,
  type ValuationMode,
} from '../../domain/types'
import {
  Button,
  FieldGroup,
  MoneyField,
  SectionHeader,
  SelectField,
  TextField,
  ToggleField,
} from '../../ui/components'
import { Screen } from '../../ui/Screen'
import styles from '../form.module.css'

const typeOptions = ASSET_TYPES.map((t) => ({ value: t, label: ASSET_TYPE_LABELS[t] }))
const modeOptions: { value: ValuationMode; label: string }[] = [
  { value: 'units', label: 'Unidades × precio' },
  { value: 'balance', label: 'Saldo total' },
]

export function AssetFormScreen() {
  const { id } = useParams()
  const existing = useLiveQuery(async () => (id ? ((await db.assets.get(id)) ?? null) : null), [id])
  if (id && existing === undefined) return <Screen title="Editar activo">{null}</Screen>
  if (id && existing === null)
    return (
      <Screen title="Activo no encontrado" back={{ label: 'Activos', fallback: '/activos' }}>
        {null}
      </Screen>
    )
  return <AssetForm key={id ?? 'new'} existing={existing ?? undefined} />
}

function AssetForm({ existing }: { existing?: Asset }) {
  const navigate = useNavigate()
  const [type, setType] = useState<AssetType>(existing?.type ?? 'fund')
  const [name, setName] = useState(existing?.name ?? '')
  const [institution, setInstitution] = useState(existing?.institution ?? '')
  const [isin, setIsin] = useState(existing?.isin ?? '')
  const [ticker, setTicker] = useState(existing?.ticker ?? '')
  const [coingeckoId, setCoingeckoId] = useState(existing?.coingeckoId ?? '')
  const [mode, setMode] = useState<ValuationMode>(
    existing?.valuationMode ?? defaultsForType('fund').valuationMode,
  )
  const [initialValue, setInitialValue] = useState<number | null>(null)
  const [autoPrice, setAutoPrice] = useState(existing ? existing.priceSource !== 'manual' : true)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const showIsin = type === 'fund' || type === 'etf' || type === 'stock' || type === 'pension'
  const showTicker = type === 'etf' || type === 'stock'
  const showCoingecko = type === 'crypto'
  const autoSource = autoSourceFor({
    type,
    isin: showIsin && validateIsin(isin).ok ? isin : undefined,
    coingeckoId: showCoingecko ? coingeckoId.trim() || undefined : undefined,
    valuationMode: mode,
  })
  const isinError =
    isin.trim() && !validateIsin(isin).ok ? 'ISIN no válido (revisa los 12 caracteres)' : undefined

  const changeType = (t: AssetType) => {
    setType(t)
    if (!existing) setMode(defaultsForType(t).valuationMode)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const input: AssetInput = {
      name,
      type,
      institution,
      isin: showIsin ? isin : undefined,
      ticker: showTicker ? ticker : undefined,
      coingeckoId: showCoingecko ? coingeckoId : undefined,
      priceSource: autoSource && autoPrice ? autoSource : defaultsForType(type).priceSource,
      valuationMode: mode,
    }
    setSaving(true)
    try {
      if (existing) {
        await updateAsset(existing.id, input)
        navigate(`/activos/${existing.id}`, { replace: true })
      } else {
        const a = await createAsset(input)
        if (mode === 'balance' && initialValue !== null) {
          await setPrice({
            assetId: a.id,
            date: todayIso(),
            balanceCents: initialValue,
            source: 'manual',
          })
        }
        navigate(`/activos/${a.id}`, { replace: true })
      }
    } catch (err) {
      if (err instanceof ValidationError) setErrors({ [err.field ?? 'form']: err.message })
      else throw err
    } finally {
      setSaving(false)
    }
  }

  return (
    <Screen
      title={existing ? 'Editar activo' : 'Nuevo activo'}
      back={{ label: existing ? 'Activo' : 'Activos', fallback: '/activos' }}
    >
      <form className={styles.form} onSubmit={submit} noValidate>
        <FieldGroup>
          <SelectField label="Tipo" value={type} options={typeOptions} onChange={changeType} />
          <TextField
            label="Nombre"
            value={name}
            onChange={setName}
            placeholder="Fondo MSCI World"
            maxLength={80}
            error={errors.name}
            required
          />
          <TextField
            label="Entidad"
            value={institution}
            onChange={setInstitution}
            placeholder="Opcional"
            error={errors.institution}
            hint="Solo el nombre (p. ej. MyInvestor). Nunca IBAN ni número de cuenta."
          />
        </FieldGroup>

        {showIsin || showTicker || showCoingecko ? (
          <>
            <SectionHeader title="Identificador" />
            <FieldGroup>
              {showIsin ? (
                <TextField
                  label="ISIN"
                  value={isin}
                  onChange={setIsin}
                  placeholder="IE00B4L5Y983"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  error={errors.isin ?? isinError}
                  hint="Servirá para traer el precio automáticamente más adelante."
                />
              ) : null}
              {showTicker ? (
                <TextField
                  label="Ticker"
                  value={ticker}
                  onChange={setTicker}
                  placeholder="Opcional"
                  autoCapitalize="characters"
                />
              ) : null}
              {showCoingecko ? (
                <TextField
                  label="ID CoinGecko"
                  value={coingeckoId}
                  onChange={setCoingeckoId}
                  placeholder="bitcoin"
                  autoCapitalize="none"
                  autoCorrect="off"
                  hint="El identificador de la moneda en coingecko.com (p. ej. bitcoin, ethereum)."
                />
              ) : null}
            </FieldGroup>
          </>
        ) : null}

        <SectionHeader title="Valoración" />
        <FieldGroup>
          <SelectField
            label="Se valora por"
            value={mode}
            options={modeOptions}
            onChange={setMode}
            disabled={Boolean(existing)}
            hint={
              mode === 'units'
                ? 'Registras compras y ventas con unidades; el valor es unidades × precio.'
                : 'Registras aportaciones y actualizas el saldo o valor cuando cambie.'
            }
          />
          {autoSource ? (
            <ToggleField
              label="Precio automático"
              checked={autoPrice}
              onChange={setAutoPrice}
              hint={
                autoPrice
                  ? `Se actualizará solo con ${SOURCE_LABELS[autoSource]} una vez al día.`
                  : 'Pondrás el precio a mano.'
              }
            />
          ) : null}
          {!existing && mode === 'balance' ? (
            <MoneyField
              label={type === 'real_estate' ? 'Valor actual' : 'Saldo actual'}
              value={initialValue}
              onChange={setInitialValue}
              placeholder="Opcional"
            />
          ) : null}
        </FieldGroup>

        {errors.form ? (
          <p className={styles.formError} role="alert">
            {errors.form}
          </p>
        ) : null}
        <Button
          type="submit"
          block
          disabled={saving || !name.trim() || Boolean(isinError)}
          className={styles.submit}
        >
          {existing ? 'Guardar cambios' : 'Crear activo'}
        </Button>
      </form>
    </Screen>
  )
}
