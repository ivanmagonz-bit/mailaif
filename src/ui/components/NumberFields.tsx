import { useState, type ReactNode } from 'react'
import { parseUnits } from '../../domain/decimal'
import { formatCentsPlain, parseEurosToCents } from '../../domain/money'
import { TextField } from './Field'

interface Common {
  label: string
  error?: string
  hint?: ReactNode
  placeholder?: string
}

/**
 * Campo de texto con conversión: guarda el texto mientras se escribe y emite el valor parseado
 * (o null). Se resincroniza si el valor cambia desde fuera.
 */
function useParsedText<T>(
  value: T | null,
  format: (v: T) => string,
  parse: (s: string) => T | null,
) {
  const [text, setText] = useState(() => (value === null ? '' : format(value)))
  const [last, setLast] = useState(value)
  if (value !== last) {
    setLast(value)
    if (parse(text) !== value) setText(value === null ? '' : format(value))
  }
  return [text, setText] as const
}

export function MoneyField({
  label,
  value,
  onChange,
  error,
  hint,
  placeholder = '0,00',
}: Common & { value: number | null; onChange: (cents: number | null) => void }) {
  const [text, setText] = useParsedText(value, formatCentsPlain, parseEurosToCents)
  const parsed = parseEurosToCents(text)
  const invalid = text.trim() !== '' && (parsed === null || parsed < 0)
  return (
    <TextField
      label={label}
      value={text}
      inputMode="decimal"
      autoComplete="off"
      placeholder={`${placeholder} €`}
      error={error ?? (invalid ? 'Importe no válido' : undefined)}
      hint={hint}
      onChange={(s) => {
        setText(s)
        const c = parseEurosToCents(s)
        onChange(c !== null && c >= 0 ? c : null)
      }}
      onBlur={() => value !== null && setText(formatCentsPlain(value))}
    />
  )
}

export function UnitsField({
  label,
  value,
  onChange,
  error,
  hint,
  placeholder = '0',
}: Common & { value: string | null; onChange: (units: string | null) => void }) {
  const [text, setText] = useParsedText(value, (v) => v.replace('.', ','), parseUnits)
  const invalid = text.trim() !== '' && parseUnits(text) === null
  return (
    <TextField
      label={label}
      value={text}
      inputMode="decimal"
      autoComplete="off"
      placeholder={placeholder}
      error={error ?? (invalid ? 'Cantidad no válida' : undefined)}
      hint={hint}
      onChange={(s) => {
        setText(s)
        onChange(parseUnits(s))
      }}
    />
  )
}
