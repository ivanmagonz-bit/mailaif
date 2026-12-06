import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useCashflowData, type CashflowData } from '../../db/hooks'
import { addEntry, deleteEntry, updateEntry, ValidationError } from '../../db/repo'
import { fallbackCategoryId } from '../../domain/cashflow'
import { isValidIsoDate, monthOf, todayIso } from '../../domain/dates'
import { formatCents } from '../../domain/money'
import type { CashflowEntry, CashflowKind } from '../../domain/types'
import {
  Button,
  ConfirmSheet,
  FieldGroup,
  MoneyField,
  SegmentedControl,
  SelectField,
  TextField,
} from '../../ui/components'
import { Screen } from '../../ui/Screen'
import { categoryOptions } from './categoryOptions'
import styles from '../form.module.css'

/** Alta y edición de un ingreso o gasto (F3.1, solo a mano). */
export function EntryFormScreen() {
  const { id } = useParams()
  const data = useCashflowData()
  if (!data) return <Screen title="Movimiento">{null}</Screen>
  const existing = id ? data.entries.find((e) => e.id === id) : undefined
  if (id && !existing)
    return (
      <Screen title="Movimiento no encontrado" back={{ label: 'Mes', fallback: '/mes' }}>
        {null}
      </Screen>
    )
  return <EntryForm key={id ?? 'new'} data={data} existing={existing} />
}

function EntryForm({ data, existing }: { data: CashflowData; existing?: CashflowEntry }) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const initialKind: CashflowKind =
    existing?.kind ?? (params.get('tipo') === 'income' ? 'income' : 'expense')
  const paramDate = params.get('fecha') ?? ''
  const [kind, setKind] = useState<CashflowKind>(initialKind)
  const [amount, setAmount] = useState<number | null>(existing?.amountCents ?? null)
  const [categoryId, setCategoryId] = useState(
    existing?.categoryId ?? fallbackCategoryId(initialKind),
  )
  const [date, setDate] = useState(
    existing?.date ?? (isValidIsoDate(paramDate) ? paramDate : todayIso()),
  )
  const [note, setNote] = useState(existing?.note ?? '')
  const [error, setError] = useState<{ field?: string; message: string } | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const back = (d = date) => {
    const m = monthOf(d)
    navigate(m === monthOf(todayIso()) ? '/mes' : `/mes?m=${m}`, { replace: true })
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (amount === null) return
    const input = { kind, amountCents: amount, categoryId, date, note }
    try {
      if (existing) await updateEntry(existing.id, input)
      else await addEntry(input)
      back()
    } catch (err) {
      if (err instanceof ValidationError) setError({ field: err.field, message: err.message })
      else throw err
    }
  }

  const liability = existing?.liabilityId
    ? data.liabilities.find((l) => l.id === existing.liabilityId)
    : undefined
  const fieldError = (f: string) => (error?.field === f ? error.message : undefined)

  return (
    <Screen
      title={existing ? 'Editar movimiento' : kind === 'income' ? 'Nuevo ingreso' : 'Nuevo gasto'}
      back={{ label: 'Mes', fallback: '/mes' }}
    >
      <form className={styles.form} onSubmit={submit} noValidate>
        {existing ? null : (
          <SegmentedControl
            label="Tipo de movimiento"
            value={kind}
            options={[
              { value: 'expense', label: 'Gasto' },
              { value: 'income', label: 'Ingreso' },
            ]}
            onChange={(k) => {
              setKind(k)
              setCategoryId(fallbackCategoryId(k))
            }}
          />
        )}
        <FieldGroup>
          <MoneyField
            label="Importe"
            value={amount}
            onChange={setAmount}
            error={fieldError('amountCents')}
          />
          <SelectField
            label="Categoría"
            value={categoryId}
            options={categoryOptions(data.categories, kind, categoryId)}
            onChange={setCategoryId}
            error={fieldError('categoryId')}
          />
          <TextField
            label="Fecha"
            type="date"
            value={date}
            onChange={setDate}
            error={fieldError('date')}
          />
          <TextField
            label="Nota"
            value={note}
            onChange={setNote}
            maxLength={200}
            placeholder="Opcional"
            error={fieldError('note')}
          />
        </FieldGroup>
        {existing?.amortizedCents ? (
          <p className={styles.note}>
            Este pago restó {formatCents(existing.amortizedCents)} de{' '}
            {liability?.name ?? 'una deuda ya borrada'}. Si lo borras, se le devuelve.
          </p>
        ) : null}
        {error && !['amountCents', 'categoryId', 'date', 'note'].includes(error.field ?? '') ? (
          <p className={styles.formError} role="alert">
            {error.message}
          </p>
        ) : null}
        <Button type="submit" block disabled={!amount} className={styles.submit}>
          {existing ? 'Guardar cambios' : 'Guardar'}
        </Button>
        {existing ? (
          <Button
            variant="destructive"
            block
            className={styles.danger}
            onClick={() => setConfirmOpen(true)}
          >
            Borrar movimiento
          </Button>
        ) : null}
      </form>
      <ConfirmSheet
        open={confirmOpen}
        title="Borrar movimiento"
        message="Se borrará este movimiento. No se puede deshacer."
        confirmLabel="Borrar"
        onConfirm={async () => {
          if (!existing) return
          await deleteEntry(existing.id)
          back(existing.date)
        }}
        onCancel={() => setConfirmOpen(false)}
      />
    </Screen>
  )
}
