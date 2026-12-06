import { eurToCents } from '../domain/prices'
import type { Asset, IsoDate, PriceSource } from '../domain/types'
import { fetchCryptoQuotes, fetchIsinQuote, type PriceServerConfig } from './client'

/** Resultado de pedir precio para un activo. */
export type QuoteResult =
  | { assetId: string; ok: true; priceCents: number; date: IsoDate; source: PriceSource }
  | { assetId: string; ok: false; error: string }

/** Interfaz común de proveedores de precios (F2.1). */
export interface PriceProvider {
  source: Exclude<PriceSource, 'manual'>
  canPrice(asset: Asset): boolean
  fetch(assets: Asset[], config: PriceServerConfig, fetcher?: typeof fetch): Promise<QuoteResult[]>
}

const message = (err: unknown) => (err instanceof Error ? err.message : 'Error desconocido')

export const isinProvider: PriceProvider = {
  source: 'isin_api',
  canPrice: (a) => a.priceSource === 'isin_api' && Boolean(a.isin) && a.valuationMode === 'units',
  async fetch(assets, config, fetcher) {
    // Uno a uno y en serie: cada ISIN es 1 llamada del plan gratuito (20/día).
    const out: QuoteResult[] = []
    for (const a of assets) {
      try {
        const q = await fetchIsinQuote(config, a.isin ?? '', fetcher)
        const cents = eurToCents(q.priceEur)
        out.push(
          cents === null
            ? { assetId: a.id, ok: false, error: 'Precio no válido' }
            : { assetId: a.id, ok: true, priceCents: cents, date: q.date, source: 'isin_api' },
        )
      } catch (err) {
        out.push({ assetId: a.id, ok: false, error: message(err) })
        // Si se agotó el cupo, no tiene sentido seguir gastando intentos.
        if (err instanceof Error && 'status' in err && (err as { status: number }).status === 429) {
          for (const rest of assets.slice(assets.indexOf(a) + 1))
            out.push({ assetId: rest.id, ok: false, error: message(err) })
          break
        }
      }
    }
    return out
  },
}

export const coingeckoProvider: PriceProvider = {
  source: 'coingecko',
  canPrice: (a) =>
    a.priceSource === 'coingecko' && Boolean(a.coingeckoId) && a.valuationMode === 'units',
  async fetch(assets, config, fetcher) {
    try {
      const quotes = await fetchCryptoQuotes(
        config,
        [...new Set(assets.map((a) => a.coingeckoId ?? ''))],
        fetcher,
      )
      const byId = new Map(quotes.map((q) => [q.id, q]))
      return assets.map((a): QuoteResult => {
        const q = byId.get(a.coingeckoId ?? '')
        const cents = q ? eurToCents(q.priceEur) : null
        return q && cents !== null
          ? { assetId: a.id, ok: true, priceCents: cents, date: q.date, source: 'coingecko' }
          : { assetId: a.id, ok: false, error: 'CoinGecko no conoce ese id' }
      })
    } catch (err) {
      return assets.map((a) => ({ assetId: a.id, ok: false, error: message(err) }))
    }
  },
}

export const PROVIDERS: readonly PriceProvider[] = [isinProvider, coingeckoProvider]
