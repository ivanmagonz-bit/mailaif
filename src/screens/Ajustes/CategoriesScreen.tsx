import { useState } from 'react'
import { useCashflowData } from '../../db/hooks'
import { deleteCategory, saveCategory, ValidationError } from '../../db/repo'
import { DEFAULT_CATEGORIES, type CashflowKind, type Category } from '../../domain/types'
import {
  Button,
  Card,
  FieldGroup,
  ListGroup,
  ListRow,
  SegmentedControl,
  Sheet,
  TextField,
  ToggleField,
} from '../../ui/components'
import { Screen } from '../../ui/Screen'
import styles from './BackupSheets.module.css'

const isDefault = (id: string) => DEFAULT_CATEGORIES.some((c) => c.id === id)

/** Categorías de ingresos y gastos: renombrar, archivar y crear propias (F3.1). */
export function CategoriesScreen() {
  const data = useCashflowData()
  const [kind, setKind] = useState<CashflowKind>('expense')
  const [editing, setEditing] = useState<Category | 'new' | null>(null)
  if (!data) return <Screen title="Categorías">{null}</Screen>
  const list = data.categories.filter((c) => c.kind === kind)

  return (
    <Screen
      title="Categorías"
      back={{ label: 'Ajustes', fallback: '/ajustes' }}
      action={
        <Button variant="plain" onClick={() => setEditing('new')}>
          Añadir
        </Button>
      }
    >
      <SegmentedControl
        label="Tipo de categoría"
        value={kind}
        options={[
          { value: 'expense', label: 'Gastos' },
          { value: 'income', label: 'Ingresos' },
        ]}
        onChange={setKind}
      />
      <Card flush>
        <ListGroup label="Categorías">
          {list.map((c) => (
            <ListRow
              key={c.id}
              title={c.name}
              subtitle={c.archived ? 'Archivada' : isDefault(c.id) ? undefined : 'Propia'}
              onClick={() => setEditing(c)}
            />
          ))}
        </ListGroup>
      </Card>
      <Sheet
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Nueva categoría' : 'Editar categoría'}
      >
        {editing ? (
          <CategoryForm
            key={editing === 'new' ? 'new' : editing.id}
            kind={kind}
            category={editing === 'new' ? undefined : editing}
            onDone={() => setEditing(null)}
          />
        ) : null}
      </Sheet>
    </Screen>
  )
}

function CategoryForm({
  kind,
  category,
  onDone,
}: {
  kind: CashflowKind
  category?: Category
  onDone: () => void
}) {
  const [name, setName] = useState(category?.name ?? '')
  const [archived, setArchived] = useState(category?.archived ?? false)
  const [error, setError] = useState<string | null>(null)

  const run = async (action: () => Promise<unknown>) => {
    try {
      await action()
      onDone()
    } catch (err) {
      if (err instanceof ValidationError) setError(err.message)
      else throw err
    }
  }

  return (
    <div className={styles.body}>
      <FieldGroup>
        <TextField label="Nombre" value={name} onChange={setName} maxLength={60} autoFocus />
        {category ? (
          <ToggleField
            label="Archivada"
            checked={archived}
            onChange={setArchived}
            hint="No se ofrece al anotar, pero los movimientos la conservan."
          />
        ) : null}
      </FieldGroup>
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
      <Button
        block
        disabled={!name.trim()}
        onClick={() =>
          run(() =>
            saveCategory({ id: category?.id, name, kind: category?.kind ?? kind, archived }),
          )
        }
      >
        Guardar
      </Button>
      {category && !isDefault(category.id) ? (
        <Button variant="destructive" block onClick={() => run(() => deleteCategory(category.id))}>
          Borrar categoría
        </Button>
      ) : null}
    </div>
  )
}
