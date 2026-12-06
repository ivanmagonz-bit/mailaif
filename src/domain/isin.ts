/**
 * Validación de ISIN (ISO 6166): 2 letras de país, 9 alfanuméricos y 1 dígito de control (Luhn
 * sobre la conversión de letras a números A=10 … Z=35).
 */

export function normalizeIsin(input: string): string {
  return input.replace(/[\s-]/gu, '').toUpperCase()
}

export function isinCheckDigit(first11: string): number {
  const digits = first11
    .split('')
    .map((ch) => (/[A-Z]/u.test(ch) ? String(ch.charCodeAt(0) - 55) : ch))
    .join('')
  let sum = 0
  // Luhn: desde la derecha, duplicando la primera cifra (la que quedará junto al control)
  for (let i = digits.length - 1, double = true; i >= 0; i--, double = !double) {
    let n = Number(digits[i])
    if (double) {
      n *= 2
      if (n > 9) n -= 9
    }
    sum += n
  }
  return (10 - (sum % 10)) % 10
}

export type IsinError = 'format' | 'checksum'

export function validateIsin(
  input: string,
): { ok: true; isin: string } | { ok: false; error: IsinError } {
  const isin = normalizeIsin(input)
  if (!/^[A-Z]{2}[A-Z0-9]{9}\d$/u.test(isin)) return { ok: false, error: 'format' }
  if (isinCheckDigit(isin.slice(0, 11)) !== Number(isin[11]))
    return { ok: false, error: 'checksum' }
  return { ok: true, isin }
}
