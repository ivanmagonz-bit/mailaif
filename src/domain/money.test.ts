import { formatCents, formatCentsPlain, parseEurosToCents } from './money'

const nbsp = (s: string) => s.replace(/\s/gu, ' ')

describe('formatCents', () => {
  it('formatea en es-ES con separador de miles', () => {
    expect(nbsp(formatCents(123456))).toBe('1.234,56 €')
    expect(nbsp(formatCents(0))).toBe('0,00 €')
    expect(nbsp(formatCents(-5050))).toBe('-50,50 €')
  })
  it('agrupa miles también con 4 cifras', () => {
    expect(nbsp(formatCents(100000))).toBe('1.000,00 €')
  })
  it('rechaza decimales', () => {
    expect(() => formatCents(1.5)).toThrow(RangeError)
  })
  it('formatCentsPlain quita el símbolo', () => {
    expect(nbsp(formatCentsPlain(30000))).toBe('300,00')
  })
})

describe('parseEurosToCents', () => {
  it.each([
    ['300', 30000],
    ['300,5', 30050],
    ['300,05', 30005],
    ['1.234,56', 123456],
    ['1.234', 123400],
    ['12.5', 1250],
    ['12.50', 1250],
    [',99', 99],
    ['1 234,56 €', 123456],
    ['-20', -2000],
    ['0', 0],
  ])('"%s" → %i', (input, expected) => {
    expect(parseEurosToCents(input)).toBe(expected)
  })

  it.each(['', 'abc', '1,2,3', '12,345', '1.23.4', '12.3456', '1,23.45'])(
    '"%s" no es válido',
    (input) => {
      expect(parseEurosToCents(input)).toBeNull()
    },
  )
})
