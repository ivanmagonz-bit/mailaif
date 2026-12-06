import { getMeta, setMeta } from '../db/repo'

/**
 * Cliente del servidor de precios propio (worker/). La URL y la clave se guardan solo en este
 * dispositivo (tabla meta) y viajan en las copias de seguridad cifradas.
 */

export const PRICE_SERVER_KEY = 'priceServer'

export interface PriceServerConfig {
  url: string
  key: string
}

export interface IsinQuote {
  isin: string
  symbol: string
  name: string
  priceEur: number
  date: string
  originalCurrency: string
}

export interface CryptoQuote {
  id: string
  priceEur: number
  date: string
}

export class PriceServerError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'PriceServerError'
    this.status = status
  }
}

export async function getPriceServer(): Promise<PriceServerConfig | null> {
  const c = await getMeta<PriceServerConfig>(PRICE_SERVER_KEY)
  return c?.url && c.key ? c : null
}

export async function savePriceServer(config: PriceServerConfig | null): Promise<void> {
  await setMeta(
    PRICE_SERVER_KEY,
    config ? { url: normalizeUrl(config.url), key: config.key.trim() } : null,
  )
}

export function normalizeUrl(url: string): string {
  let u = url.trim().replace(/\/+$/u, '')
  if (u && !/^https?:\/\//u.test(u)) u = `https://${u}`
  return u
}

async function call<T>(
  config: PriceServerConfig,
  path: string,
  fetcher: typeof fetch = fetch,
): Promise<T> {
  let res: Response
  try {
    res = await fetcher(`${config.url}${path}`, {
      headers: { 'X-Mailaif-Key': config.key },
      cache: 'no-store',
    })
  } catch {
    throw new PriceServerError(0, 'No se pudo conectar con el servidor de precios')
  }
  const body = (await res.json().catch(() => ({}))) as { error?: string }
  if (!res.ok) throw new PriceServerError(res.status, body.error ?? `Error ${res.status}`)
  return body as T
}

export function fetchIsinQuote(
  config: PriceServerConfig,
  isin: string,
  fetcher?: typeof fetch,
): Promise<IsinQuote> {
  return call<IsinQuote>(config, `/v1/isin/${encodeURIComponent(isin)}`, fetcher)
}

export async function fetchCryptoQuotes(
  config: PriceServerConfig,
  ids: string[],
  fetcher?: typeof fetch,
): Promise<CryptoQuote[]> {
  return (
    await call<{ quotes: CryptoQuote[] }>(
      config,
      `/v1/crypto?ids=${encodeURIComponent(ids.join(','))}`,
      fetcher,
    )
  ).quotes
}

export async function pingPriceServer(
  config: PriceServerConfig,
  fetcher?: typeof fetch,
): Promise<void> {
  await call(config, '/v1/ping', fetcher)
}
