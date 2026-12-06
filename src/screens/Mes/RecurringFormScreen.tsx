import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useCashflowData, type CashflowData } from '../../db/hooks'
import {
  createRecurringCashflow,
  deleteRecurringCashflow,
  updateRecurringCashflow,
  ValidationError,
} from '../../db/repo'
import { fallbackCategoryId } from '../../domain/cashflow'
import { monthOf, todayIso } from '../../domain/dates'
import {
  FREQUENCIES,
  FREQUENCY_LABELS,
  type CashflowKind,
  type Frequency,
  type RecurringCashflow,
} from '../../domain/types'
import {
  Button,
  ConfirmSheet,
  FieldGroup,
  MoneyField,
  SegmentedControl,
  SelectField,
  TextField,
  ToggleField,
} from '../../ui/components'
import { Screen } from '../../ui/Screen'
import { categoryOptions } from './categoryOptions'
import styles from '../form.module.css'

const DAYS = Array.from({ length: 28 }, (_, i) => String(i + 1))

/** Alta y edición de un cargo o ingreso recurrente (F3.1, F3.3, F3.4). */
export function RecurringFormScreen() {
  const { id } = useParams()
  const data = useCashflowData()
  if (!data) return <Screen title="Recurrente">{null}</Screen>
  const existing = id ? data.recurring.find((r) => r.id === id) : undefined
  if (id && !existing)
    return (
      <Screen
        title="Recurrente no encontrado"
        back={{ label: 'Recurrentes', fallback: '/mes/recurrentes' }}
      >
        {null}
      </Screen>
    )
  return <RecurringForm key={id ?? 'new'} data={data} existing={existing} />
}

function RecurringForm({ data, existing }: { data: CashflowData; existing?: RecurringCashflow }) {
  const navigate = useNavigate()
  const [kind, setKind] = useState<CashflowKind>(existing?.kind ?? 'expense')
  const [name, setName] = useState(existing?.name ?? '')
  const [amount, setAmount] = useState<number | null>(existing?.amountCents ?? null)
  const [categoryId, setCategoryId] = useState(existing?.categoryId ?? 'exp-subscriptions')
  const [frequency, setFrequency] = useState<Frequency>(existing?.frequency ?? 'monthly')
  const [day, setDay] = useState(String(existing?.dayOfMonth ?? 1))
  const [startMonth, setStartMonth] = useState(existing?.startMonth ?? monthOf(todayIso()))
  const [subscription, setSubscription] = useState(existing?.subscription ?? true)
  const [liabilityId, setLiabilityId] = useState(existing?.liabilityId ?? '')
  const [principal, setPrincipal] = useState<number | null>(existing?.principalCents ?? null)
  const [active, setActive] = useState(existing?.active ?? true)
  const [error, setError] = useState<{ field?: string; message: string } | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const isExpense = kind === 'expense'
  const done = () => navigate('/mes/recurrentes', { replace: true })

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (amount === null) return
    const input = {
      name,
      kind,
      categoryId,
      amountCents: amount,
      frequency,
      dayOfMonth: Number(day),
      startMonth,
      subscription: isExpense && subscription,
      liabilityId: isExpense && liabilityId ? liabilityId : undefined,
      principalCents: isExpense && liabilityId ? (principal ?? 0) : undefined,
      active,
    }
    try {
      if (existing) await updateRecurringCashflow(existing.id, input)
      else await createRecurringCashflow(input)
      done()
    } catch (err) {
      if (err instanceof ValidationError) setError({ field: err.field, message: err.message })
      else throw err
    }
  }

  const fieldError = (f: string) => (error?.field === f ? error.message : undefined)
  const known = ['name', 'amountCents', 'categoryId', 'startMonth', 'principalCents']

  return (
    <Screen
      title={existing ? 'Editar recurrente' : 'Nuevo recurrente'}
      back={{ label: 'Recurrentes', fallback: '/mes/recurrentes' }}
    >
      <form className={styles.form} onSubmit={submit} noValidate>
        <SegmentedControl
          label="Tipo de recurrente"
          value={kind}
          options={[
            { value: 'expense', label: 'Cargo' },
            { value: 'income', label: 'Ingreso' },
          ]}
          onChange={(k) => {
            setKind(k)
            setCategoryId(k === 'income' ? 'inc-salary' : 'exp-subscriptions')
            setSubscription(k === 'expense')
          }}
        />
        <FieldGroup>
          <TextField
            label="Nombre"
            value={name}
            onChange={setName}
            maxLength={60}
            placeholder={isExpense ? 'Netflix, luz, comunidad…' : 'Nómina'}
            error={fieldError('name')}
          />
          <MoneyField
            label="Importe"
            value={amount}
            onChange={setAmount}
            error={fieldError('amountCents')}
            hint="Si varía (luz, agua), pon una media: al anotarlo podrás corregirlo."
          />
          <SelectField
            label="Categoría"
            value={categoryId}
            options={categoryOptions(data.categories, kind, categoryId)}
            onChange={(c) => setCategoryId(c || fallbackCategoryId(kind))}
            error={fieldError('categoryId')}
          />
          <SelectField
            label="Frecuencia"
            value={frequency}
            options={FREQUENCIES.map((f) => ({ value: f, label: FREQUENCY_LABELS[f] }))}
            onChange={setFrequency}
          />
          <SelectField
            label="Día del mes"
            value={day}
            options={DAYS.map((d) => ({ value: d, label: d }))}
            onChange={setDay}
            hint="Del 1 al 28, para que exista en todos los meses."
          />
          <TextField
            label={frequency === 'monthly' ? 'Desde' : 'Primer cobro'}
            type="month"
            value={startMonth}
            onChange={setStartMonth}
            error={fieldError('startMonth')}
          />
          {isExpense ? (
            <ToggleField
              label="Suscripción"
              checked={subscription}
              onChange={setSubscription}
              hint="Cuenta para el total de suscripciones."
            />
          ) : null}
          {existing ? <ToggleField label="Activo" checked={active} onChange={setActive} /> : null}
        </FieldGroup>

        {isExpense && data.liabilities.length > 0 ? (
          <FieldGroup>
            <SelectField
              label="Amortiza"
              value={liabilityId}
              options={[
                { value: '', label: 'Ninguna deuda' },
                ...data.liabilities.map((l) => ({ value: l.id, label: l.name })),
              ]}
              onChange={(v) => {
                setLiabilityId(v)
                if (v) setSubscription(false)
              }}
              hint="Para la cuota de la hipoteca o un préstamo."
            />
            {liabilityId ? (
              <MoneyField
                label="Parte a capital"
                value={principal}
                onChange={setPrincipal}
                error={fieldError('principalCents')}
                hint="Lo que baja la deuda en cada cuota (el resto son intereses). Está en tu cuadro de amortización."
              />
            ) : null}
          </FieldGroup>
        ) : null}

        {error && !known.includes(error.field ?? '') ? (
          <p className={styles.formError} role="alert">
            {error.message}
          </p>
        ) : null}
        <Button type="submit" block disabled={!amount || !name.trim()} className={styles.submit}>
          {existing ? 'Guardar cambios' : 'Crear recurrente'}
        </Button>
        {existing ? (
          <Button
            variant="destructive"
            block
            className={styles.danger}
            onClick={() => setConfirmOpen(true)}
          >
            Borrar recurrente
          </Button>
        ) : null}
      </form>
      <ConfirmSheet
        open={confirmOpen}
        title="Borrar recurrente"
        message={`Se borrará "${existing?.name ?? ''}". Los movimientos ya anotados se conservan.`}
        confirmLabel="Borrar"
        onConfirm={async () => {
          if (!existing) return
          await deleteRecurringCashflow(existing.id)
          done()
        }}
        onCancel={() => setConfirmOpen(false)}
      />
    </Screen>
  )
}
