import { validateIsin } from './isin'

describe('validateIsin', () => {
  it.each([
    'IE00B4L5Y983', // iShares Core MSCI World
    'US0378331005', // Apple
    'ES0165151004', // fondo español
    'IE00BYX5NX33', // Fidelity MSCI World Index
    'ie00 b4l5 y983',
  ])('%s es válido', (isin) => {
    expect(validateIsin(isin).ok).toBe(true)
  })

  it('detecta formato incorrecto', () => {
    expect(validateIsin('IE00B4L5Y98')).toEqual({ ok: false, error: 'format' })
    expect(validateIsin('1E00B4L5Y983')).toEqual({ ok: false, error: 'format' })
  })

  it('detecta dígito de control incorrecto', () => {
    expect(validateIsin('IE00B4L5Y984')).toEqual({ ok: false, error: 'checksum' })
    expect(validateIsin('US0378331006')).toEqual({ ok: false, error: 'checksum' })
  })
})
