import { addSnapshots } from '../db/repo'
import { db, type MailaifDB } from '../db/schema'
import { monthOf, previousMonth, todayIso } from '../domain/dates'
import { buildSnapshot, pendingSnapshotMonths } from '../domain/snapshots'

/**
 * Al abrir la app: crea las fotos de los meses ya cerrados que falten (F1.9, D-09).
 * La del mes anterior cuenta como normal; las más antiguas se marcan como retroactivas.
 * Devuelve cuántas fotos se han creado.
 */
export async function closePendingMonths(
  database: MailaifDB = db,
  today = todayIso(),
): Promise<number> {
  const [assets, transactions, prices, liabilities, existing] = await Promise.all([
    database.assets.toArray(),
    database.transactions.toArray(),
    database.pricePoints.toArray(),
    database.liabilities.toArray(),
    database.snapshots.toCollection().primaryKeys() as Promise<string[]>,
  ])
  const dates = [...transactions.map((t) => t.date), ...prices.map((p) => p.date)].sort()
  const months = pendingSnapshotMonths({ today, existing, firstDataDate: dates[0] })
  if (months.length === 0) return 0
  const lastClosed = previousMonth(monthOf(today))
  const now = new Date().toISOString()
  const snaps = months.map((month) =>
    buildSnapshot({
      month,
      assets,
      transactions,
      prices,
      liabilities,
      now,
      retroactive: month !== lastClosed,
    }),
  )
  return addSnapshots(snaps, database)
}

/** "Cerrar mes" manual: foto del mes en curso con los valores de hoy. */
export async function closeCurrentMonth(
  database: MailaifDB = db,
  today = todayIso(),
): Promise<boolean> {
  const [assets, transactions, prices, liabilities] = await Promise.all([
    database.assets.toArray(),
    database.transactions.toArray(),
    database.pricePoints.toArray(),
    database.liabilities.toArray(),
  ])
  const snap = buildSnapshot({
    month: monthOf(today),
    assets,
    transactions: transactions.filter((t) => t.date <= today),
    prices: prices.filter((p) => p.date <= today),
    liabilities,
    now: new Date().toISOString(),
  })
  return (await addSnapshots([snap], database)) === 1
}
