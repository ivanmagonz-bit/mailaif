/**
 * Mailaif · servidor de precios (Cloudflare Worker).
 *
 * Único componente "servidor" de Mailaif (deuda D-03). No guarda datos personales: recibe un ISIN
 * o un id de CoinGecko y devuelve el último precio en EUR. Guarda la clave de EODHD como secreto
 * para que no aparezca en la web, añade CORS y cachea respuestas para ahorrar llamadas.
 *
 * Secretos / variables (Cloudflare → Worker → Settings → Variables):
 *   EODHD_API_TOKEN   clave de eodhd.com (secreto)
 *   APP_KEY           clave que también se escribe en Mailaif → Ajustes (secreto)
 *   ALLOWED_ORIGINS   orígenes permitidos separados por comas, p. ej. https://usuario.github.io
 *   COINGECKO_API_KEY opcional (plan Demo). Sin ella se usa la API pública.
 */

export interface Env {
  EODHD_API_TOKEN?: string
  APP_KEY?: string
  ALLOWED_ORIGINS?: string
  COINGECKO_API_KEY?: string
}

export interface Deps {
  fetch: typeof fetch
  cache?: Pick<Cache, 'match' | 'put'>
  now?: () => Date
}

export interface IsinQuote {
  isin: string
  symbol: string
  name: string
  /** Precio en EUR por unidad. */
  priceEur: number
  /** Fecha del cierre (AAAA-MM-DD). */
  date: string
  originalCurrency: string
  source: 'eodhd'
}

export interface CryptoQuote {
  id: string
  priceEur: number
  date: string
  source: 'coingecko'
}

const ISIN_CACHE_SECONDS = 12 * 3600
const CRYPTO_CACHE_SECONDS = 10 * 60
const FX_CACHE_SECONDS = 12 * 3600

class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

function corsHeaders(origin: string | null, env: Env): Record<string, string> {
  const allowed = (env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean)
  const ok =
    origin !== null && (allowed.includes(origin) || /^http:\/\/localhost(:\d+)?$/u.test(origin))
  return ok
    ? {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        'Access-Control-Allow-Headers': 'X-Mailaif-Key',
        'Access-Control-Max-Age': '86400',
        Vary: 'Origin',
      }
    : { Vary: 'Origin' }
}

function json(body: unknown, status: number, extra: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extra,
    },
  })
}

async function cached<T>(
  deps: Deps,
  key: string,
  seconds: number,
  load: () => Promise<T>,
): Promise<T> {
  const req = new Request(`https://mailaif-cache.internal/${encodeURIComponent(key)}`)
  const hit = await deps.cache?.match(req)
  if (hit) return (await hit.json()) as T
  const value = await load()
  await deps.cache?.put(
    req,
    new Response(JSON.stringify(value), {
      headers: { 'Cache-Control': `max-age=${seconds}`, 'Content-Type': 'application/json' },
    }),
  )
  return value
}

async function getJson(
  deps: Deps,
  url: string,
  headers: Record<string, string> = {},
): Promise<unknown> {
  const res = await deps.fetch(url, { headers: { Accept: 'application/json', ...headers } })
  if (res.status === 429 || res.status === 402)
    throw new HttpError(429, 'Límite diario del proveedor alcanzado')
  if (!res.ok) throw new HttpError(502, `El proveedor respondió ${res.status}`)
  return res.json()
}

// ── Divisas ──────────────────────────────────────────────────────────────────

/** Normaliza divisas de cotización: GBX/GBp (peniques) → GBP con factor 1/100. */
export function normalizeCurrency(currency: string): { code: string; factor: number } {
  if (currency === 'GBX' || currency === 'GBp') return { code: 'GBP', factor: 0.01 }
  if (currency === 'ZAc') return { code: 'ZAR', factor: 0.01 }
  if (currency === 'ILA') return { code: 'ILS', factor: 0.01 }
  return { code: currency.toUpperCase(), factor: 1 }
}

async function rateToEur(deps: Deps, currency: string): Promise<number> {
  if (currency === 'EUR') return 1
  return cached(deps, `fx:${currency}`, FX_CACHE_SECONDS, async () => {
    const data = (await getJson(deps, `https://api.frankfurter.dev/v2/rate/${currency}/EUR`)) as {
      rate?: unknown
    }
    if (typeof data.rate !== 'number' || data.rate <= 0)
      throw new HttpError(502, `Sin tipo de cambio para ${currency}`)
    return data.rate
  })
}

// ── EODHD por ISIN ───────────────────────────────────────────────────────────

interface EodhdSearchItem {
  Code?: string
  Exchange?: string
  Name?: string
  Type?: string
  Currency?: string
  ISIN?: string | null
  isPrimary?: boolean
  previousClose?: number | null
  previousCloseDate?: string | null
}

/** Elige el listado: mismo ISIN con precio; prefiere EUR, luego el principal, luego el más reciente. */
export function pickListing(items: EodhdSearchItem[], isin: string): EodhdSearchItem | undefined {
  const usable = items.filter(
    (i) =>
      (i.ISIN ?? '').toUpperCase() === isin &&
      typeof i.previousClose === 'number' &&
      i.previousClose > 0 &&
      typeof i.previousCloseDate === 'string' &&
      typeof i.Currency === 'string',
  )
  const score = (i: EodhdSearchItem) => (i.Currency === 'EUR' ? 4 : 0) + (i.isPrimary ? 2 : 0)
  return usable.sort(
    (a, b) =>
      score(b) - score(a) || (b.previousCloseDate ?? '').localeCompare(a.previousCloseDate ?? ''),
  )[0]
}

export async function quoteIsin(isin: string, env: Env, deps: Deps): Promise<IsinQuote> {
  if (!env.EODHD_API_TOKEN) throw new HttpError(500, 'Falta EODHD_API_TOKEN en el servidor')
  return cached(deps, `isin:${isin}`, ISIN_CACHE_SECONDS, async () => {
    const url = `https://eodhd.com/api/search/${encodeURIComponent(isin)}?api_token=${encodeURIComponent(env.EODHD_API_TOKEN ?? '')}&fmt=json&limit=50`
    const items = await getJson(deps, url)
    if (!Array.isArray(items)) throw new HttpError(502, 'Respuesta inesperada de EODHD')
    const best = pickListing(items as EodhdSearchItem[], isin)
    if (!best) throw new HttpError(404, 'EODHD no tiene precio para este ISIN')
    const { code, factor } = normalizeCurrency(best.Currency ?? 'EUR')
    const rate = await rateToEur(deps, code)
    return {
      isin,
      symbol: `${best.Code}.${best.Exchange}`,
      name: best.Name ?? isin,
      priceEur: Math.round((best.previousClose ?? 0) * factor * rate * 1e6) / 1e6,
      date: (best.previousCloseDate ?? '').slice(0, 10),
      originalCurrency: best.Currency ?? code,
      source: 'eodhd',
    }
  })
}

// ── CoinGecko ────────────────────────────────────────────────────────────────

export async function quoteCrypto(ids: string[], env: Env, deps: Deps): Promise<CryptoQuote[]> {
  const sorted = [...new Set(ids)].sort()
  return cached(deps, `crypto:${sorted.join(',')}`, CRYPTO_CACHE_SECONDS, async () => {
    const base = 'https://api.coingecko.com/api/v3'
    const headers: Record<string, string> = env.COINGECKO_API_KEY
      ? { 'x-cg-demo-api-key': env.COINGECKO_API_KEY }
      : {}
    const data = (await getJson(
      deps,
      `${base}/simple/price?ids=${encodeURIComponent(sorted.join(','))}&vs_currencies=eur&include_last_updated_at=true`,
      headers,
    )) as Record<string, { eur?: number; last_updated_at?: number }>
    const today = (deps.now?.() ?? new Date()).toISOString().slice(0, 10)
    return sorted.flatMap((id) => {
      const q = data[id]
      if (!q || typeof q.eur !== 'number') return []
      const date = q.last_updated_at
        ? new Date(q.last_updated_at * 1000).toISOString().slice(0, 10)
        : today
      return [{ id, priceEur: q.eur, date, source: 'coingecko' as const }]
    })
  })
}

// ── Router ───────────────────────────────────────────────────────────────────

const ISIN_RE = /^[A-Z]{2}[A-Z0-9]{9}\d$/u
const COIN_ID_RE = /^[a-z0-9-]{1,80}$/u

export async function handle(request: Request, env: Env, deps: Deps): Promise<Response> {
  const origin = request.headers.get('Origin')
  const cors = corsHeaders(origin, env)
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  if (request.method !== 'GET') return json({ error: 'Método no permitido' }, 405, cors)

  const url = new URL(request.url)
  try {
    if (url.pathname === '/v1/health') {
      return json(
        {
          ok: true,
          eodhd: Boolean(env.EODHD_API_TOKEN),
          coingeckoKey: Boolean(env.COINGECKO_API_KEY),
        },
        200,
        cors,
      )
    }
    if (!env.APP_KEY || request.headers.get('X-Mailaif-Key') !== env.APP_KEY) {
      throw new HttpError(401, 'Clave de la app incorrecta')
    }
    const isinMatch = /^\/v1\/isin\/([^/]+)$/u.exec(url.pathname)
    if (isinMatch) {
      const isin = decodeURIComponent(isinMatch[1] ?? '').toUpperCase()
      if (!ISIN_RE.test(isin)) throw new HttpError(400, 'ISIN no válido')
      return json(await quoteIsin(isin, env, deps), 200, cors)
    }
    if (url.pathname === '/v1/crypto') {
      const ids = (url.searchParams.get('ids') ?? '')
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean)
      if (ids.length === 0 || ids.length > 50 || !ids.every((id) => COIN_ID_RE.test(id)))
        throw new HttpError(400, 'ids no válidos')
      return json({ quotes: await quoteCrypto(ids, env, deps) }, 200, cors)
    }
    if (url.pathname === '/v1/ping') return json({ ok: true }, 200, cors)
    throw new HttpError(404, 'Ruta no encontrada')
  } catch (err) {
    const status = err instanceof HttpError ? err.status : 500
    const message = err instanceof HttpError ? err.message : 'Error interno'
    return json({ error: message }, status, cors)
  }
}

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    const cache = (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default
    return handle(request, env, { fetch: (...args) => fetch(...args), cache })
  },
}
