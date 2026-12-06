import { Button } from './Button'
import { Sheet } from './Sheet'
import styles from './ConfirmSheet.module.css'

interface ConfirmSheetProps {
  open: boolean
  title: string
  message: string
  confirmLabel: string
  destructive?: boolean
  onConfirm: () => void
  onCancel: () => void
}

/** Confirmación en hoja inferior (sustituye a window.confirm, que en iOS instalada se ve mal). */
export function ConfirmSheet({
  open,
  title,
  message,
  confirmLabel,
  destructive = true,
  onConfirm,
  onCancel,
}: ConfirmSheetProps) {
  return (
    <Sheet open={open} onClose={onCancel} title={title}>
      <p className={styles.message}>{message}</p>
      <div className={styles.actions}>
        <Button block variant={destructive ? 'destructive' : 'filled'} onClick={onConfirm}>
          {confirmLabel}
        </Button>
        <Button block variant="plain" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </Sheet>
  )
}
