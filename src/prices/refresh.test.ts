import { MailaifDB } from '../db/schema'
import { createAsset, setPrice } from '../db/repo'
import { computePosition } from '../domain/valuation'
import { addTransaction } from '../db/repo'
import { refreshPrices } from './refresh'

let db: MailaifDB
let n = 0
beforeEach(async () => {
  db = new MailaifDB(`refresh-${++n}`)
  await db.open()
})
afterEach(() => db.delete())

const config = { url: 'https://precios.example', key: 'k' }

function server(routes: Record<string, unknown | Response>, calls: string[] = []): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    calls.push(url)
    expect(new Headers(init?.headers).get('X-Mailaif-Key')).toBe('k')
    const key = Object.keys(routes).find((k) => url.includes(k))
    const body = key ? routes[key] : { error: 'no' }
    if (body instanceof Response) return body
    return new Response(JSON.stringify(body), { status: key ? 200 : 404 })
  }) as typeof fetch
}

async function seed() {
  const fund = await createAsset(
    {
      name: 'MSCI World',
      type: 'etf',
      isin: 'IE00B4L5Y983',
      priceSource: 'isin_api',
      valuationMode: 'units',
    },
    db,
  )
  const btc = await createAsset(
    {
      name: 'Bitcoin',
      type: 'crypto',
      coingeckoId: 'bitcoin',
      priceSource: 'coingecko',
      valuationMode: 'units',
    },
    db,
  )
  const manual = await createAsset(
    { name: 'Fondo manual', type: 'fund', priceSource: 'manual', valuationMode: 'units' },
    db,
  )
  return { fund, btc, manual }
}

describe('refreshPrices', () => {
  it('actualiza fondos por ISIN y cripto, una vez al día salvo que se fuerce', async () => {
    const { fund, btc } = await seed()
    const calls: string[] = []
    const fetcher = server(
      {
        '/v1/isin/IE00B4L5Y983': {
          isin: 'IE00B4L5Y983',
          symbol: 'IWDA.AS',
          name: 'x',
          priceEur: 101.25,
          date: '2026-12-04',
          originalCurrency: 'EUR',
        },
        '/v1/crypto': { quotes: [{ id: 'bitcoin', priceEur: 80000, date: '2026-12-06' }] },
      },
      calls,
    )
    const s1 = await refreshPrices({ config, fetcher, today: '2026-12-06' }, db)
    expect(s1).toEqual({ updated: 2, skipped: 0, failed: [] })
    expect((await db.pricePoints.where('assetId').equals(fund.id).first())?.priceCents).toBe(10125)
    expect((await db.pricePoints.where('assetId').equals(btc.id).first())?.source).toBe('coingecko')

    const s2 = await refreshPrices({ config, fetcher, today: '2026-12-06' }, db)
    expect(s2.skipped).toBe(2)
    expect(calls).toHaveLength(2)
    await refreshPrices({ config, fetcher, today: '2026-12-06', force: true }, db)
    expect(calls).toHaveLength(4)
    expect(await db.pricePoints.count()).toBe(2) // sustituye el del mismo día y fuente
  })

  it('un precio manual más reciente sigue mandando (F2.6)', async () => {
    const { fund } = await seed()
    await addTransaction(
      { assetId: fund.id, kind: 'buy', date: '2026-12-01', amountCents: 10000, units: '100' },
      db,
    )
    await setPrice({ assetId: fund.id, date: '2026-12-05', priceCents: 120, source: 'manual' }, db)
    const fetcher = server({
      '/v1/isin/': { priceEur: 1.01, date: '2026-12-04' },
      '/v1/crypto': { quotes: [] },
    })
    await refreshPrices({ config, fetcher, today: '2026-12-06' }, db)
    const p = computePosition(fund, await db.transactions.toArray(), await db.pricePoints.toArray())
    expect(p.valueCents).toBe(12000)
  })

  it('informa de errores y para al agotar el cupo', async () => {
    await seed()
    await createAsset(
      {
        name: 'Otro ETF',
        type: 'etf',
        isin: 'US0378331005',
        priceSource: 'isin_api',
        valuationMode: 'units',
      },
      db,
    )
    const calls: string[] = []
    const fetcher = server(
      {
        '/v1/isin/': new Response(
          JSON.stringify({ error: 'Límite diario del proveedor alcanzado' }),
          { status: 429 },
        ),
        '/v1/crypto': { quotes: [] },
      },
      calls,
    )
    const s = await refreshPrices({ config, fetcher, today: '2026-12-06' }, db)
    expect(s.updated).toBe(0)
    expect(s.failed.map((f) => f.error)).toEqual([
      'Límite diario del proveedor alcanzado',
      'Límite diario del proveedor alcanzado',
      'CoinGecko no conoce ese id',
    ])
    expect(calls.filter((c) => c.includes('/isin/'))).toHaveLength(1)
  })

  it('sin servidor configurado no hace nada', async () => {
    expect(await refreshPrices({ config: null }, db)).toMatchObject({ notConfigured: true })
  })
})
