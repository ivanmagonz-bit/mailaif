// @vitest-environment node
import { handle, normalizeCurrency, pickListing, type Deps, type Env } from './index'

const env: Env = { EODHD_API_TOKEN: 'tok', APP_KEY: 'k', ALLOWED_ORIGINS: 'https://ivan.github.io' }

function memoryCache(): NonNullable<Deps['cache']> {
  const m = new Map<string, Response>()
  return {
    match: async (req) => m.get(new Request(req).url)?.clone(),
    put: async (req, res) => {
      m.set(new Request(req).url, res.clone())
    },
  }
}

function fakeFetch(routes: Record<string, unknown>, calls: string[] = []): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const url = String(input)
    calls.push(url)
    const key = Object.keys(routes).find((k) => url.startsWith(k))
    if (!key) return new Response('nope', { status: 404 })
    const body = routes[key]
    if (body instanceof Response) return body
    return new Response(JSON.stringify(body), { status: 200 })
  }) as typeof fetch
}

const req = (
  path: string,
  headers: Record<string, string> = { 'X-Mailaif-Key': 'k', Origin: 'https://ivan.github.io' },
) => new Request(`https://w.example${path}`, { headers })

const listing = (over: Record<string, unknown>) => ({
  Code: 'IWDA',
  Exchange: 'AS',
  Name: 'iShares Core MSCI World',
  Type: 'ETF',
  Currency: 'EUR',
  ISIN: 'IE00B4L5Y983',
  isPrimary: false,
  previousClose: 101.25,
  previousCloseDate: '2026-12-04',
  ...over,
})

describe('worker de precios', () => {
  it('exige la clave de la app y responde CORS solo a orígenes permitidos', async () => {
    const deps = { fetch: fakeFetch({}) }
    const r = await handle(
      req('/v1/isin/IE00B4L5Y983', { Origin: 'https://ivan.github.io' }),
      env,
      deps,
    )
    expect(r.status).toBe(401)
    expect(r.headers.get('Access-Control-Allow-Origin')).toBe('https://ivan.github.io')
    const evil = await handle(
      req('/v1/ping', { Origin: 'https://evil.com', 'X-Mailaif-Key': 'k' }),
      env,
      deps,
    )
    expect(evil.headers.get('Access-Control-Allow-Origin')).toBeNull()
    const pre = await handle(
      new Request('https://w.example/v1/ping', {
        method: 'OPTIONS',
        headers: { Origin: 'http://localhost:5173' },
      }),
      env,
      deps,
    )
    expect(pre.status).toBe(204)
    expect(pre.headers.get('Access-Control-Allow-Headers')).toContain('X-Mailaif-Key')
  })

  it('cotiza un ISIN en EUR y cachea para no gastar llamadas', async () => {
    const calls: string[] = []
    const deps = {
      fetch: fakeFetch(
        {
          'https://eodhd.com/api/search/IE00B4L5Y983': [
            listing({ Currency: 'USD', isPrimary: true, previousClose: 110 }),
            listing({}),
          ],
        },
        calls,
      ),
      cache: memoryCache(),
    }
    const r1 = await handle(req('/v1/isin/ie00b4l5y983'), env, deps)
    expect(r1.status).toBe(200)
    expect(await r1.json()).toMatchObject({
      isin: 'IE00B4L5Y983',
      symbol: 'IWDA.AS',
      priceEur: 101.25,
      date: '2026-12-04',
      originalCurrency: 'EUR',
    })
    await handle(req('/v1/isin/IE00B4L5Y983'), env, deps)
    expect(calls).toHaveLength(1)
    expect(calls[0]).toContain('api_token=tok')
  })

  it('convierte otras divisas (incluidos peniques) con el BCE', async () => {
    const deps = {
      fetch: fakeFetch({
        'https://eodhd.com/api/search/': [
          listing({ Currency: 'GBX', previousClose: 8000, Exchange: 'LSE' }),
        ],
        'https://api.frankfurter.dev/v2/rate/GBP/EUR': {
          date: '2026-12-04',
          base: 'GBP',
          quote: 'EUR',
          rate: 1.2,
        },
      }),
    }
    const body = (await (await handle(req('/v1/isin/IE00B4L5Y983'), env, deps)).json()) as {
      priceEur: number
    }
    expect(body.priceEur).toBe(96)
  })

  it('valida entradas y traduce errores del proveedor', async () => {
    expect((await handle(req('/v1/isin/XX'), env, { fetch: fakeFetch({}) })).status).toBe(400)
    const limited = { fetch: fakeFetch({ 'https://eodhd.com': new Response('', { status: 429 }) }) }
    const r = await handle(req('/v1/isin/IE00B4L5Y983'), env, limited)
    expect(r.status).toBe(429)
    expect(await r.json()).toEqual({ error: 'Límite diario del proveedor alcanzado' })
    const none = { fetch: fakeFetch({ 'https://eodhd.com': [] }) }
    expect((await handle(req('/v1/isin/IE00B4L5Y983'), env, none)).status).toBe(404)
  })

  it('cotiza cripto en EUR con CoinGecko', async () => {
    const deps = {
      fetch: fakeFetch({
        'https://api.coingecko.com/api/v3/simple/price': {
          bitcoin: { eur: 80123.45, last_updated_at: 1796000000 },
        },
      }),
      now: () => new Date('2026-12-06T10:00:00Z'),
    }
    const r = await handle(req('/v1/crypto?ids=bitcoin,nonexistent'), env, deps)
    const body = (await r.json()) as { quotes: unknown[] }
    expect(body.quotes).toEqual([
      { id: 'bitcoin', priceEur: 80123.45, date: '2026-11-30', source: 'coingecko' },
    ])
  })

  it('pickListing y normalizeCurrency', () => {
    expect(pickListing([listing({ ISIN: 'OTHER' })], 'IE00B4L5Y983')).toBeUndefined()
    expect(normalizeCurrency('GBX')).toEqual({ code: 'GBP', factor: 0.01 })
  })
})
