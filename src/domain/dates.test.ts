import {
  formatMonthShort,
  isValidIsoDate,
  lastDayOfMonth,
  monthsBetween,
  nextMonth,
  previousMonth,
  todayIso,
} from './dates'

describe('fechas', () => {
  it('todayIso usa la hora local', () => {
    expect(todayIso(new Date(2026, 11, 6, 23, 59))).toBe('2026-12-06')
  })
  it('meses siguiente y anterior cruzando año', () => {
    expect(nextMonth('2026-12')).toBe('2027-01')
    expect(previousMonth('2027-01')).toBe('2026-12')
  })
  it('último día del mes incluido febrero bisiesto', () => {
    expect(lastDayOfMonth('2028-02')).toBe('2028-02-29')
    expect(lastDayOfMonth('2026-02')).toBe('2026-02-28')
  })
  it('monthsBetween', () => {
    expect(monthsBetween('2026-11', '2027-02')).toEqual([
      '2026-11',
      '2026-12',
      '2027-01',
      '2027-02',
    ])
    expect(monthsBetween('2027-02', '2026-11')).toEqual([])
  })
  it('isValidIsoDate', () => {
    expect(isValidIsoDate('2026-02-29')).toBe(false)
    expect(isValidIsoDate('2028-02-29')).toBe(true)
    expect(isValidIsoDate('2026-1-01')).toBe(false)
  })
  it('formatMonthShort', () => {
    expect(formatMonthShort('2026-12')).toBe('dic 26')
  })
})
