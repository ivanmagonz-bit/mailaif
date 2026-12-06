import { useId, useState } from 'react'
import { formatCentsPlain, parseEurosToCents } from '../../domain/money'
import styles from './AmountInput.module.css'

interface AmountInputProps {
  label: string
  /** Importe en céntimos, o null si está vacío o no es válido. */
  value: number | null
  onChange: (cents: number | null) => void
  placeholder?: string
  /** Permite importes negativos. Por defecto no. */
  allowNegative?: boolean
  /** Tamaño grande para la cifra principal de un formulario. */
  large?: boolean
  autoFocus?: boolean
}

export function AmountInput({
  label,
  value,
  onChange,
  placeholder = '0,00',
  allowNegative = false,
  large = false,
  autoFocus,
}: AmountInputProps) {
  const id = useId()
  const errorId = `${id}-error`
  const [text, setText] = useState(() => (value === null ? '' : formatCentsPlain(value)))
  const [invalid, setInvalid] = useState(false)

  // Sincroniza si el valor cambia desde fuera (p. ej. al reiniciar el formulario).
  const [lastValue, setLastValue] = useState(value)
  if (value !== lastValue) {
    setLastValue(value)
    if (parseEurosToCents(text) !== value) {
      setText(value === null ? '' : formatCentsPlain(value))
      setInvalid(false)
    }
  }

  const handleChange = (next: string) => {
    setText(next)
    const cents = parseEurosToCents(next)
    const ok = cents !== null && (allowNegative || cents >= 0)
    setInvalid(next.trim() !== '' && !ok)
    onChange(ok ? cents : null)
  }

  const handleBlur = () => {
    if (value !== null) setText(formatCentsPlain(value))
  }

  return (
    <div className={`${styles.field} ${large ? styles.large : ''}`}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <div className={styles.inputWrap}>
        <input
          id={id}
          className={styles.input}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          enterKeyHint="done"
          placeholder={placeholder}
          value={text}
          autoFocus={autoFocus}
          aria-invalid={invalid}
          aria-describedby={invalid ? errorId : undefined}
          onChange={(e) => handleChange(e.target.value)}
          onBlur={handleBlur}
        />
        <span className={styles.currency} aria-hidden>
          €
        </span>
      </div>
      {invalid ? (
        <p id={errorId} className={styles.error} role="alert">
          Escribe un importe válido, por ejemplo 1.234,56
        </p>
      ) : null}
    </div>
  )
}
