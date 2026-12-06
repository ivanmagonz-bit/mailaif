/**
 * Utilidades de dinero. Los importes se manejan siempre en céntimos enteros (nunca float).
 * Adelanto mínimo de F1.1: solo lo que necesita AmountInput en la Fase 0.
 */

const eurFormatter = new Intl.NumberFormat('es-ES', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  useGrouping: 'always',
})

/** 123456 → "1.234,56 €" */
export function formatCents(cents: number): string {
  if (!Number.isSafeInteger(cents)) throw new RangeError('Los céntimos deben ser un entero')
  return eurFormatter.format(cents / 100)
}

/** 123456 → "1.234,56" (sin símbolo, para mostrar dentro de un campo). */
export function formatCentsPlain(cents: number): string {
  return formatCents(cents).replace(/\s*€$/u, '')
}

/**
 * Convierte texto escrito por el usuario a céntimos. Acepta formato es-ES ("1.234,56"),
 * coma o punto decimal ("12,5", "12.5") y espacios o "€". Devuelve null si no es válido.
 * Regla: si hay coma, la coma es el decimal y los puntos son miles. Si solo hay un punto
 * seguido de 1-2 dígitos, se trata como decimal; si va seguido de 3, como miles.
 */
export function parseEurosToCents(input: string): number | null {
  let s = input.replace(/[\s€]/gu, '')
  if (s === '') return null
  let negative = false
  if (s.startsWith('-')) {
    negative = true
    s = s.slice(1)
  }

  let intPart: string
  let decPart = ''
  if (s.includes(',')) {
    const parts = s.split(',')
    if (parts.length !== 2) return null
    intPart = (parts[0] ?? '').replace(/\./gu, '')
    decPart = parts[1] ?? ''
    if (/\./u.test(parts[0] ?? '') && !/^\d{1,3}(\.\d{3})+$/u.test(parts[0] ?? '')) return null
  } else {
    const dots = s.split('.')
    if (dots.length === 2 && (dots[1] ?? '').length <= 2) {
      intPart = dots[0] ?? ''
      decPart = dots[1] ?? ''
    } else if (dots.length >= 2) {
      if (!/^\d{1,3}(\.\d{3})+$/u.test(s)) return null
      intPart = s.replace(/\./gu, '')
    } else {
      intPart = s
    }
  }

  if (intPart === '') intPart = '0'
  if (!/^\d+$/u.test(intPart) || !/^\d{0,2}$/u.test(decPart)) return null

  const cents = Number(intPart) * 100 + Number(decPart.padEnd(2, '0'))
  if (!Number.isSafeInteger(cents)) return null
  return negative ? -cents : cents
}

const percentFormatter = new Intl.NumberFormat('es-ES', {
  style: 'percent',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: 'exceptZero',
})

/** 0.0523 → "+5,23 %". */
export function formatPercent(ratio: number): string {
  return percentFormatter.format(ratio)
}

/** Importe con signo explícito: "+1.234,56 €" / "-20,00 €". */
export function formatSignedCents(cents: number): string {
  const s = formatCents(cents)
  return cents > 0 ? `+${s}` : s
}

/** Importe compacto para ejes de gráficos: "12,3 mil €", "1,2 M €". */
export function formatCompactCents(cents: number): string {
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(cents / 100)
}

/** Suma segura de céntimos (lanza si deja de ser entero seguro). */
export function sumCents(values: readonly number[]): number {
  let total = 0
  for (const v of values) {
    total += v
    if (!Number.isSafeInteger(total)) throw new RangeError('Desbordamiento al sumar importes')
  }
  return total
}
