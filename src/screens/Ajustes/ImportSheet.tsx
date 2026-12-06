import { useState } from 'react'
import {
  BACKUP_EXTENSION,
  inspectBackup,
  readBackup,
  restoreBackup,
  type BackupInfo,
} from '../../backup/backup'
import { formatDate } from '../../domain/dates'
import { Button, FieldGroup, Sheet, TextField } from '../../ui/components'
import styles from './BackupSheets.module.css'

export function ImportSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [text, setText] = useState<string | null>(null)
  const [info, setInfo] = useState<BackupInfo | null>(null)
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const reset = () => {
    setText(null)
    setInfo(null)
    setPassword('')
    setError(null)
    setDone(null)
  }

  const close = () => {
    reset()
    onClose()
  }

  const pick = async (file: File | undefined) => {
    reset()
    if (!file) return
    try {
      const t = await file.text()
      setInfo(inspectBackup(t))
      setText(t)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo leer el archivo')
    }
  }

  const run = async () => {
    if (!text) return
    setBusy(true)
    setError(null)
    try {
      const payload = await readBackup(text, password || undefined)
      await restoreBackup(payload)
      setDone(
        `Importados ${payload.data.assets.length} activos y ${payload.data.transactions.length} movimientos.`,
      )
      setText(null)
      setInfo(null)
      setPassword('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo importar')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={open} onClose={close} title="Importar copia">
      <div className={styles.body}>
        <p className={styles.warn}>
          Importar sustituye todos los datos de este dispositivo por los de la copia.
        </p>
        <label className={styles.file}>
          <span>
            {info
              ? `Copia del ${formatDate(info.createdAt.slice(0, 10))}`
              : 'Elegir archivo .mailaif'}
          </span>
          <input
            type="file"
            accept={`${BACKUP_EXTENSION},application/json`}
            onChange={(e) => pick(e.target.files?.[0])}
            aria-label="Archivo de copia"
          />
        </label>
        {info?.encrypted ? (
          <FieldGroup>
            <TextField
              label="Contraseña"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={setPassword}
            />
          </FieldGroup>
        ) : null}
        {info && !info.encrypted ? (
          <p className={styles.text}>Esta copia no está cifrada.</p>
        ) : null}
        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : null}
        {done ? (
          <p className={styles.ok} role="status">
            {done}
          </p>
        ) : null}
        <Button
          block
          variant="destructive"
          disabled={!text || (info?.encrypted === true && !password) || busy}
          onClick={run}
        >
          {busy ? 'Importando…' : 'Sustituir mis datos'}
        </Button>
      </div>
    </Sheet>
  )
}
