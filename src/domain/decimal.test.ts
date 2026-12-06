import {
  formatUnits,
  normalizeUnits,
  parseUnits,
  priceFromAmount,
  unitsFromAmount,
  unitsTimesPriceCents,
} from './decimal'

describe('unidades decimales', () => {
  it.each([
    ['10', '10'],
    ['0,5', '0.5'],
    ['0.00055', '0.00055'],
    ['1.234,5678', '1234.5678'],
    ['3.', '3'],
  ])('parseUnits("%s") = %s', (input, out) => {
    expect(parseUnits(input)).toBe(out)
  })

  it.each(['', 'abc', '1,2,3', '-1', '0.0000000000001'])(
    'parseUnits("%s") no es válido',
    (input) => {
      expect(parseUnits(input)).toBeNull()
    },
  )

  it('normaliza sin notación exponencial', () => {
    expect(normalizeUnits('1e-8')).toBe('0.00000001')
    expect(normalizeUnits('2.500')).toBe('2.5')
  })

  it('unidades × precio con redondeo bancario', () => {
    expect(unitsTimesPriceCents('0.5', 101)).toBe(50) // 50,5 → 50 (par)
    expect(unitsTimesPriceCents('1.5', 101)).toBe(152) // 151,5 → 152 (par)
  })

  it('unidades desde importe y precio desde importe', () => {
    expect(unitsFromAmount(30000, 1234)).toBe('24.311183144246')
    expect(unitsFromAmount(100, 0)).toBeNull()
    expect(priceFromAmount(30000, '24.3111')).toBe(1234)
  })

  it('formato es-ES', () => {
    expect(formatUnits('1234.5678')).toBe('1.234,5678')
    expect(formatUnits('0.00012345678')).toBe('0,00012346')
    expect(formatUnits('10')).toBe('10')
  })
})
