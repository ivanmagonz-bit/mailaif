import type { IsoDate, MonthKey } from './types'

/** Fecha local de hoy como "AAAA-MM-DD" (no UTC: evita saltar de día de noche). */
export function todayIso(now: Date = new Date()): IsoDate {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function monthOf(date: IsoDate): MonthKey {
  return date.slice(0, 7)
}

export function isValidIsoDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(date)) return false
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
}

/** Mes siguiente: "2026-12" → "2027-01". */
export function nextMonth(month: MonthKey): MonthKey {
  const [y, m] = month.split('-').map(Number) as [number, number]
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`
}

export function previousMonth(month: MonthKey): MonthKey {
  const [y, m] = month.split('-').map(Number) as [number, number]
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`
}

/** Último día del mes como fecha ISO. */
export function lastDayOfMonth(month: MonthKey): IsoDate {
  const [y, m] = month.split('-').map(Number) as [number, number]
  const d = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return `${month}-${String(d).padStart(2, '0')}`
}

/** Meses desde `from` hasta `to`, ambos incluidos. */
export function monthsBetween(from: MonthKey, to: MonthKey): MonthKey[] {
  const out: MonthKey[] = []
  for (let m = from; m <= to; m = nextMonth(m)) {
    out.push(m)
    if (out.length > 1200) break
  }
  return out
}

const monthFormatter = new Intl.DateTimeFormat('es-ES', {
  month: 'short',
  year: '2-digit',
  timeZone: 'UTC',
})
const dateFormatter = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

/** "2026-12" → "dic 26". */
export function formatMonthShort(month: MonthKey): string {
  const [y, m] = month.split('-').map(Number) as [number, number]
  return monthFormatter.format(new Date(Date.UTC(y, m - 1, 1))).replace('.', '')
}

/** "2026-12-06" → "6 dic 2026". */
export function formatDate(date: IsoDate): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  return dateFormatter.format(new Date(Date.UTC(y, m - 1, d))).replace('.', '')
}

const monthLongFormatter = new Intl.DateTimeFormat('es-ES', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

/** "2026-12" → "diciembre de 2026". */
export function formatMonthLong(month: MonthKey): string {
  const [y, m] = month.split('-').map(Number) as [number, number]
  return monthLongFormatter.format(new Date(Date.UTC(y, m - 1, 1)))
}

/** Suma días a una fecha ISO (negativo para restar). */
export function addDays(date: IsoDate, days: number): IsoDate {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  const dt = new Date(Date.UTC(y, m - 1, d + days))
  return dt.toISOString().slice(0, 10)
}

/** Meses de `from` a `to` (negativo si `to` es anterior). */
export function monthDiff(from: MonthKey, to: MonthKey): number {
  const [y1, m1] = from.split('-').map(Number) as [number, number]
  const [y2, m2] = to.split('-').map(Number) as [number, number]
  return (y2 - y1) * 12 + (m2 - m1)
}

/** "2026-12-06" → "dom 6 dic". */
export function formatDayShort(date: IsoDate): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  return dayShortFormatter
    .format(new Date(Date.UTC(y, m - 1, d)))
    .replace(/\./gu, '')
    .replace(',', '')
}

const dayShortFormatter = new Intl.DateTimeFormat('es-ES', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
})

/** Primera letra en mayúscula: "diciembre de 2026" → "Diciembre de 2026". */
export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}
