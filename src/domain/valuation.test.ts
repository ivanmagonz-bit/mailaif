import { computeNetWorth, computePosition, distribution, latestPricePoint } from './valuation'
import { makeAsset, makePrice, makeTx } from './testing'

describe('computePosition (modo units)', () => {
  const fund = makeAsset({ id: 'fund' })

  it('compra simple con comisión', () => {
    const txs = [makeTx('fund', { amountCents: 30000, units: '10', feeCents: 100 })]
    const prices = [makePrice('fund', { priceCents: 3300 })]
    const p = computePosition(fund, txs, prices)
    expect(p.units).toBe('10')
    expect(p.costCents).toBe(30100)
    expect(p.valueCents).toBe(33000)
    expect(p.gainCents).toBe(2900)
    expect(p.returnRatio).toBeCloseTo(2900 / 30100)
    expect(p.priced).toBe(true)
  })

  it('venta parcial con coste medio ponderado', () => {
    const txs = [
      makeTx('fund', { date: '2026-01-10', amountCents: 10000, units: '10' }), // 10 €/u
      makeTx('fund', { date: '2026-02-10', amountCents: 20000, units: '10' }), // 20 €/u → medio 15
      makeTx('fund', {
        date: '2026-03-10',
        kind: 'sell',
        amountCents: 10000,
        units: '5',
        feeCents: 50,
      }),
    ]
    const prices = [makePrice('fund', { date: '2026-03-10', priceCents: 2000 })]
    const p = computePosition(fund, txs, prices)
    expect(p.units).toBe('15')
    expect(p.costCents).toBe(22500) // 30000 − 5 × 1500
    expect(p.valueCents).toBe(30000)
    expect(p.realizedGainCents).toBe(10000 - 50 - 7500)
  })

  it('venta total deja la posición a cero', () => {
    const txs = [
      makeTx('fund', { date: '2026-01-10', amountCents: 10000, units: '2.5' }),
      makeTx('fund', { date: '2026-02-10', kind: 'sell', amountCents: 12000, units: '2.5' }),
    ]
    const p = computePosition(fund, txs, [])
    expect(p.units).toBe('0')
    expect(p.costCents).toBe(0)
    expect(p.valueCents).toBe(0)
    expect(p.returnRatio).toBeNull()
    expect(p.priced).toBe(true)
    expect(p.realizedGainCents).toBe(2000)
  })

  it('unidades fraccionarias de cripto sin pérdida de precisión', () => {
    const btc = makeAsset({ id: 'btc', type: 'crypto' })
    const txs = [
      makeTx('btc', { amountCents: 5000, units: '0.00055555' }),
      makeTx('btc', { amountCents: 5000, units: '0.00044445' }),
    ]
    const p = computePosition(btc, txs, [makePrice('btc', { priceCents: 9_000_000 })])
    expect(p.units).toBe('0.001')
    expect(p.valueCents).toBe(9000)
  })

  it('sin precio usa el coste y lo marca como no valorado', () => {
    const p = computePosition(fund, [makeTx('fund', { amountCents: 30000, units: '3' })], [])
    expect(p.valueCents).toBe(30000)
    expect(p.priced).toBe(false)
  })

  it('respeta asOf para transacciones y precios', () => {
    const txs = [
      makeTx('fund', { date: '2026-01-10', amountCents: 10000, units: '10' }),
      makeTx('fund', { date: '2026-03-10', amountCents: 10000, units: '10' }),
    ]
    const prices = [
      makePrice('fund', { date: '2026-01-31', priceCents: 1100 }),
      makePrice('fund', { date: '2026-03-31', priceCents: 1200 }),
    ]
    const p = computePosition(fund, txs, prices, '2026-02-28')
    expect(p.units).toBe('10')
    expect(p.valueCents).toBe(11000)
  })
})

describe('computePosition (modo balance)', () => {
  const account = makeAsset({ id: 'acc', type: 'savings', valuationMode: 'balance' })

  it('valor = último saldo; coste = aportaciones − retiradas', () => {
    const txs = [
      makeTx('acc', { kind: 'deposit', amountCents: 100000 }),
      makeTx('acc', { kind: 'withdrawal', amountCents: 20000, date: '2026-02-01' }),
    ]
    const prices = [
      makePrice('acc', { date: '2026-01-31', balanceCents: 100500 }),
      makePrice('acc', { date: '2026-02-28', balanceCents: 80700 }),
    ]
    const p = computePosition(account, txs, prices)
    expect(p.costCents).toBe(80000)
    expect(p.valueCents).toBe(80700)
    expect(p.priceDate).toBe('2026-02-28')
  })

  it('las retiradas no dejan el coste en negativo', () => {
    const txs = [
      makeTx('acc', { kind: 'deposit', amountCents: 1000 }),
      makeTx('acc', { kind: 'withdrawal', amountCents: 5000, date: '2026-02-01' }),
    ]
    expect(computePosition(account, txs, []).costCents).toBe(0)
  })

  it('vivienda sin aportaciones, solo valor manual', () => {
    const house = makeAsset({ id: 'house', type: 'real_estate', valuationMode: 'balance' })
    const p = computePosition(house, [], [makePrice('house', { balanceCents: 25_000_000 })])
    expect(p.valueCents).toBe(25_000_000)
    expect(p.returnRatio).toBeNull()
  })
})

describe('latestPricePoint', () => {
  it('desempata por fetchedAt en el mismo día e ignora puntos del otro modo', () => {
    const a = makeAsset({ id: 'x' })
    const pts = [
      makePrice('x', { date: '2026-05-01', priceCents: 100, fetchedAt: '2026-05-01T08:00:00Z' }),
      makePrice('x', { date: '2026-05-01', priceCents: 101, fetchedAt: '2026-05-01T09:00:00Z' }),
      makePrice('x', { date: '2026-06-01', balanceCents: 999 }),
    ]
    expect(latestPricePoint(a, pts)?.priceCents).toBe(101)
  })
})

describe('computeNetWorth', () => {
  it('suma activos, resta pasivos, desglosa por tipo y excluye archivados', () => {
    const fund = makeAsset({ id: 'f' })
    const house = makeAsset({ id: 'h', type: 'real_estate', valuationMode: 'balance' })
    const old = makeAsset({ id: 'o', archived: true })
    const nw = computeNetWorth({
      assets: [fund, house, old],
      transactions: [
        makeTx('f', { amountCents: 50000, units: '50' }),
        makeTx('o', { amountCents: 999, units: '1' }),
      ],
      prices: [makePrice('f', { priceCents: 1100 }), makePrice('h', { balanceCents: 20_000_000 })],
      liabilities: [
        {
          id: 'm',
          name: 'Hipoteca',
          type: 'mortgage',
          outstandingCents: 12_000_000,
          updatedAt: '2026-01-01T00:00:00Z',
        },
      ],
    })
    expect(nw.totalAssetsCents).toBe(20_055_000)
    expect(nw.totalLiabilitiesCents).toBe(12_000_000)
    expect(nw.netWorthCents).toBe(8_055_000)
    expect(nw.byType.fund).toBe(55_000)
    expect(nw.byType.real_estate).toBe(20_000_000)
    expect(nw.positions).toHaveLength(2)
  })

  it('distribution ordena por valor e ignora tipos vacíos', () => {
    const d = distribution({
      stock: 100,
      etf: 0,
      fund: 300,
      pension: 0,
      savings: 0,
      crypto: 0,
      real_estate: 0,
      other: 0,
    })
    expect(d.map((x) => x.type)).toEqual(['fund', 'stock'])
    expect(d[0]?.share).toBeCloseTo(0.75)
  })
})
