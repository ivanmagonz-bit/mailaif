import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { createLiability, deleteLiability, updateLiability, ValidationError } from '../../db/repo'
import { db } from '../../db/schema'
import {
  LIABILITY_TYPES,
  LIABILITY_TYPE_LABELS,
  type Liability,
  type LiabilityType,
} from '../../domain/types'
import {
  Button,
  ConfirmSheet,
  FieldGroup,
  MoneyField,
  SelectField,
  TextField,
} from '../../ui/components'
import { Screen } from '../../ui/Screen'
import { formatDate } from '../../domain/dates'
import styles from '../form.module.css'

export function LiabilityFormScreen() {
  const { id } = useParams()
  const existing = useLiveQuery(
    async () => (id ? ((await db.liabilities.get(id)) ?? null) : null),
    [id],
  )
  const assets = useLiveQuery(() => db.assets.toArray(), [])
  if ((id && existing === undefined) || !assets) return <Screen title="Deuda">{null}</Screen>
  if (id && existing === null)
    return (
      <Screen title="Deuda no encontrada" back={{ label: 'Activos', fallback: '/activos' }}>
        {null}
      </Screen>
    )
  return (
    <LiabilityForm
      key={id ?? 'new'}
      existing={existing ?? undefined}
      assets={assets.filter((a) => !a.archived)}
    />
  )
}

function LiabilityForm({
  existing,
  assets,
}: {
  existing?: Liability
  assets: { id: string; name: string; type: string }[]
}) {
  const navigate = useNavigate()
  const [type, setType] = useState<LiabilityType>(existing?.type ?? 'mortgage')
  const [name, setName] = useState(existing?.name ?? 'Hipoteca')
  const [outstanding, setOutstanding] = useState<number | null>(existing?.outstandingCents ?? null)
  const [linked, setLinked] = useState(existing?.linkedAssetId ?? '')
  const [error, setError] = useState<{ field?: string; message: string } | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const linkOptions = [
    { value: '', label: 'Ninguno' },
    ...assets.map((a) => ({ value: a.id, label: a.name })),
  ]

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (outstanding === null) return
    const input = { name, type, outstandingCents: outstanding, linkedAssetId: linked || undefined }
    try {
      if (existing) await updateLiability(existing.id, input)
      else await createLiability(input)
      navigate('/activos', { replace: true })
    } catch (err) {
      if (err instanceof ValidationError) setError({ field: err.field, message: err.message })
      else throw err
    }
  }

  const remove = async () => {
    if (!existing) return
    await deleteLiability(existing.id)
    navigate('/activos', { replace: true })
  }

  return (
    <Screen
      title={existing ? 'Editar deuda' : 'Nueva deuda'}
      back={{ label: 'Activos', fallback: '/activos' }}
    >
      <form className={styles.form} onSubmit={submit} noValidate>
        <FieldGroup>
          <SelectField
            label="Tipo"
            value={type}
            options={LIABILITY_TYPES.map((t) => ({ value: t, label: LIABILITY_TYPE_LABELS[t] }))}
            onChange={(t) => {
              setType(t)
              if (!existing && Object.values(LIABILITY_TYPE_LABELS).includes(name))
                setName(LIABILITY_TYPE_LABELS[t])
            }}
          />
          <TextField
            label="Nombre"
            value={name}
            onChange={setName}
            maxLength={80}
            error={error?.field === 'name' ? error.message : undefined}
          />
          <MoneyField
            label="Pendiente"
            value={outstanding}
            onChange={setOutstanding}
            hint="Capital pendiente de pagar hoy. Actualízalo cuando cambie."
          />
          <SelectField
            label="Vinculada a"
            value={linked}
            options={linkOptions}
            onChange={setLinked}
            hint="Opcional: p. ej. la vivienda de la hipoteca."
          />
        </FieldGroup>
        {existing ? (
          <p className={styles.note}>
            Actualizada el {formatDate(existing.updatedAt.slice(0, 10))}
          </p>
        ) : null}
        {error && error.field !== 'name' ? (
          <p className={styles.formError} role="alert">
            {error.message}
          </p>
        ) : null}
        <Button
          type="submit"
          block
          disabled={outstanding === null || !name.trim()}
          className={styles.submit}
        >
          {existing ? 'Guardar cambios' : 'Crear deuda'}
        </Button>
        {existing ? (
          <Button
            variant="destructive"
            block
            className={styles.danger}
            onClick={() => setConfirmOpen(true)}
          >
            Borrar deuda
          </Button>
        ) : null}
      </form>
      <ConfirmSheet
        open={confirmOpen}
        title="Borrar deuda"
        message={`Se borrará "${existing?.name ?? ''}". No se puede deshacer.`}
        confirmLabel="Borrar"
        onConfirm={remove}
        onCancel={() => setConfirmOpen(false)}
      />
    </Screen>
  )
}
