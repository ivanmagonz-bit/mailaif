import { getMeta, setMeta, setPrice } from '../db/repo'
import { db as defaultDb, type MailaifDB } from '../db/schema'
import { todayIso } from '../domain/dates'
import { fetchedToday } from '../domain/prices'
import { getPriceServer, type PriceServerConfig } from './client'
import { PROVIDERS, type PriceProvider } from './providers'

export const LAST_REFRESH_KEY = 'lastPriceRefresh'

export interface RefreshSummary {
  updated: number
  skipped: number
  failed: { assetId: string; name: string; error: string }[]
  notConfigured?: boolean
}

/**
 * Orquestador (F2.1): pide precio a cada proveedor para sus activos, como mucho una vez al día por
 * activo salvo `force`, y guarda los resultados. El precio manual sigue mandando si es más reciente
 * (F2.6): el valor usa siempre el punto con fecha más nueva, sea cual sea la fuente.
 */
export async function refreshPrices(
  options: {
    force?: boolean
    assetIds?: readonly string[]
    config?: PriceServerConfig | null
    fetcher?: typeof fetch
    providers?: readonly PriceProvider[]
    today?: string
  } = {},
  database: MailaifDB = defaultDb,
): Promise<RefreshSummary> {
  const config = options.config === undefined ? await getPriceServer() : options.config
  if (!config) return { updated: 0, skipped: 0, failed: [], notConfigured: true }
  const today = options.today ?? todayIso()
  const [assets, points] = await Promise.all([
    database.assets.toArray(),
    database.pricePoints.toArray(),
  ])
  const summary: RefreshSummary = { updated: 0, skipped: 0, failed: [] }

  for (const provider of options.providers ?? PROVIDERS) {
    const mine = assets.filter(
      (a) =>
        !a.archived &&
        provider.canPrice(a) &&
        (!options.assetIds || options.assetIds.includes(a.id)),
    )
    const due = mine.filter((a) => options.force || !fetchedToday(a.id, points, today))
    summary.skipped += mine.length - due.length
    if (due.length === 0) continue
    const results = await provider.fetch(due, config, options.fetcher)
    for (const r of results) {
      if (r.ok) {
        await setPrice(
          {
            assetId: r.assetId,
            date: r.date > today ? today : r.date,
            priceCents: r.priceCents,
            source: r.source,
          },
          database,
        )
        summary.updated++
      } else {
        summary.failed.push({
          assetId: r.assetId,
          name: assets.find((a) => a.id === r.assetId)?.name ?? '',
          error: r.error,
        })
      }
    }
  }
  if (!options.assetIds) await setMeta(LAST_REFRESH_KEY, today, database)
  return summary
}

/** Actualización automática al abrir la app: solo si hay servidor y no se hizo hoy. */
export async function autoRefreshIfDue(
  database: MailaifDB = defaultDb,
): Promise<RefreshSummary | null> {
  const last = await getMeta<string>(LAST_REFRESH_KEY, database)
  if (last === todayIso()) return null
  const config = await getPriceServer()
  if (!config) return null
  return refreshPrices({ config }, database)
}
