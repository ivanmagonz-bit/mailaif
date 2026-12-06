import { useState } from 'react'
import { backupFileName, createBackup, LAST_BACKUP_KEY } from '../../backup/backup'
import { saveFile } from '../../backup/storage'
import { setMeta } from '../../db/repo'
import { Button, FieldGroup, Sheet, TextField, ToggleField } from '../../ui/components'
import styles from './BackupSheets.module.css'

const MIN_PASSWORD = 8

export function ExportSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [plain, setPlain] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const mismatch = repeat.length > 0 && repeat !== password
  const valid = plain || (password.length >= MIN_PASSWORD && password === repeat)

  const close = () => {
    setPassword('')
    setRepeat('')
    setPlain(false)
    setMessage(null)
    onClose()
  }

  const run = async () => {
    setBusy(true)
    setMessage(null)
    try {
      const text = await createBackup({ password: plain ? undefined : password })
      const result = await saveFile(backupFileName(), text)
      if (result === 'cancelled') return
      await setMeta(LAST_BACKUP_KEY, new Date().toISOString())
      setMessage(
        result === 'shared'
          ? 'Copia lista. Guárdala en Archivos o en iCloud Drive.'
          : 'Copia descargada.',
      )
      setPassword('')
      setRepeat('')
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'No se pudo crear la copia')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={open} onClose={close} title="Exportar copia">
      <div className={styles.body}>
        <p className={styles.text}>
          Se crea un archivo <strong>.mailaif</strong> con todos tus datos. Ábrelo en otro
          dispositivo desde Ajustes → Importar copia.
        </p>
        <FieldGroup>
          {!plain ? (
            <>
              <TextField
                label="Contraseña"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={setPassword}
                placeholder={`Mínimo ${MIN_PASSWORD}`}
              />
              <TextField
                label="Repítela"
                type="password"
                autoComplete="new-password"
                value={repeat}
                onChange={setRepeat}
                error={mismatch ? 'No coinciden' : undefined}
              />
            </>
          ) : null}
          <ToggleField label="Sin cifrar" checked={plain} onChange={setPlain} />
        </FieldGroup>
        <p className={plain ? styles.warn : styles.text}>
          {plain
            ? 'Cualquiera que tenga el archivo podrá leer tu patrimonio. Úsalo solo si no puedes recordar una contraseña.'
            : 'Si olvidas la contraseña, la copia no se puede recuperar. Nadie, tampoco Mailaif, puede abrirla sin ella.'}
        </p>
        {message ? (
          <p className={styles.ok} role="status">
            {message}
          </p>
        ) : null}
        <Button block disabled={!valid || busy} onClick={run}>
          {busy ? 'Cifrando…' : 'Crear copia'}
        </Button>
      </div>
    </Sheet>
  )
}
