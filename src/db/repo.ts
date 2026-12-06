import { isValidIsoDate, todayIso } from '../domain/dates'
import { parseUnits } from '../domain/decimal'
import { validateIsin } from '../domain/isin'
import { clampDayOfMonth } from '../domain/recurring'
import {
  type Asset,
  type Liability,
  type MonthlySnapshot,
  type PricePoint,
  type RecurringRule,
  type Transaction,
} from '../domain/types'
import { db as defaultDb, type MailaifDB } from './schema'

/**
 * Repositorio CRUD. Valida en el borde: lo que entra en IndexedDB cumple el modelo.
 * Todas las funciones aceptan otra base para los tests.
 */

export class ValidationError extends Error {
  readonly field?: string
  constructor(message: string, field?: string) {
    super(message)
    this.name = 'ValidationError'
    this.field = field
  }
}

const nowIso = () => new Date().toISOString()
const newId = () => crypto.randomUUID()

function assertCents(value: number, field: string, { allowZero = true } = {}): void {
  if (!Number.isSafeInteger(value) || value < 0 || (!allowZero && value === 0)) {
    throw new ValidationError('Importe no válido', field)
  }
}

function assertDate(date: string, field = 'date'): void {
  if (!isValidIsoDate(date)) throw new ValidationError('Fecha no válida', field)
}

/** Patrón de IBAN (2 letras + 2 dígitos + 11-30 alfanuméricos): se rechaza en textos libres. */
const IBAN_LIKE = /\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){2,7}\s?[A-Z0-9]{1,4}\b/iu

function assertNoAccountNumber(text: string | undefined, field: string): void {
  if (text && IBAN_LIKE.test(text)) {
    throw new ValidationError('No guardes IBAN ni números de cuenta', field)
  }
}

// ── Activos ──────────────────────────────────────────────────────────────────

export type AssetInput = Omit<Asset, 'id' | 'createdAt' | 'archived'> & { archived?: boolean }

export function validateAsset(input: AssetInput): AssetInput {
  const name = input.name.trim()
  if (!name) throw new ValidationError('Pon un nombre', 'name')
  if (name.length > 80) throw new ValidationError('Nombre demasiado largo', 'name')
  const institution = input.institution?.trim() || undefined
  assertNoAccountNumber(name, 'name')
  assertNoAccountNumber(institution, 'institution')
  let isin = input.isin?.trim() || undefined
  if (isin) {
    const r = validateIsin(isin)
    if (!r.ok) {
      throw new ValidationError(
        r.error === 'format'
          ? 'El ISIN tiene 12 caracteres: 2 letras y 10 más'
          : 'El ISIN no es correcto (dígito de control)',
        'isin',
      )
    }
    isin = r.isin
  }
  return {
    ...input,
    name,
    institution,
    isin,
    ticker: input.ticker?.trim().toUpperCase() || undefined,
    coingeckoId: input.coingeckoId?.trim().toLowerCase() || undefined,
  }
}

export async function createAsset(input: AssetInput, db: MailaifDB = defaultDb): Promise<Asset> {
  const asset: Asset = {
    ...validateAsset(input),
    archived: input.archived ?? false,
    id: newId(),
    createdAt: nowIso(),
  }
  await db.assets.add(asset)
  return asset
}

export async function updateAsset(
  id: string,
  input: AssetInput,
  db: MailaifDB = defaultDb,
): Promise<void> {
  const current = await db.assets.get(id)
  if (!current) throw new ValidationError('El activo no existe')
  await db.assets.put({
    ...current,
    ...validateAsset(input),
    archived: input.archived ?? current.archived,
  })
}

export async function setAssetArchived(
  id: string,
  archived: boolean,
  db: MailaifDB = defaultDb,
): Promise<void> {
  await db.assets.update(id, { archived })
}

/** Borra el activo con sus movimientos, precios y reglas; desvincula pasivos. */
export async function deleteAsset(id: string, db: MailaifDB = defaultDb): Promise<void> {
  await db.transaction(
    'rw',
    [db.assets, db.transactions, db.pricePoints, db.recurringRules, db.liabilities],
    async () => {
      await db.transactions.where('assetId').equals(id).delete()
      await db.pricePoints.where('assetId').equals(id).delete()
      await db.recurringRules.where('assetId').equals(id).delete()
      await db.liabilities
        .where('linkedAssetId')
        .equals(id)
        .modify((l) => {
          delete l.linkedAssetId
        })
      await db.assets.delete(id)
    },
  )
}

// ── Movimientos ──────────────────────────────────────────────────────────────

export type TransactionInput = Omit<Transaction, 'id'>

export async function validateTransaction(
  input: TransactionInput,
  db: MailaifDB = defaultDb,
): Promise<TransactionInput> {
  const asset = await db.assets.get(input.assetId)
  if (!asset) throw new ValidationError('Elige un activo', 'assetId')
  assertDate(input.date)
  assertCents(input.amountCents, 'amountCents', { allowZero: false })
  if (input.feeCents !== undefined) assertCents(input.feeCents, 'feeCents')
  if (input.pricePerUnitCents !== undefined)
    assertCents(input.pricePerUnitCents, 'pricePerUnitCents', { allowZero: false })
  let units = input.units
  if (asset.valuationMode === 'units') {
    if (input.kind === 'deposit' || input.kind === 'withdrawal') {
      throw new ValidationError('Este activo se registra con compras y ventas', 'kind')
    }
    const parsed = units ? parseUnits(units) : null
    if (!parsed || parsed === '0') throw new ValidationError('Indica las unidades', 'units')
    units = parsed
  } else {
    if (input.kind === 'buy' || input.kind === 'sell') {
      throw new ValidationError('Este activo se registra con aportaciones y retiradas', 'kind')
    }
    units = undefined
  }
  return { ...input, units, note: input.note?.trim() || undefined }
}

export async function addTransaction(
  input: TransactionInput,
  db: MailaifDB = defaultDb,
): Promise<Transaction> {
  const tx: Transaction = { ...(await validateTransaction(input, db)), id: newId() }
  await db.transactions.add(tx)
  return tx
}

export async function updateTransaction(
  id: string,
  input: TransactionInput,
  db: MailaifDB = defaultDb,
): Promise<void> {
  if (!(await db.transactions.get(id))) throw new ValidationError('El movimiento no existe')
  await db.transactions.put({ ...(await validateTransaction(input, db)), id })
}

export async function deleteTransaction(id: string, db: MailaifDB = defaultDb): Promise<void> {
  await db.transactions.delete(id)
}

// ── Precios y saldos ─────────────────────────────────────────────────────────

export type PriceInput = Omit<PricePoint, 'id' | 'fetchedAt'> & { fetchedAt?: string }

/** Guarda un precio/saldo. Si ya hay uno manual ese día para el activo, lo sustituye. */
export async function setPrice(input: PriceInput, db: MailaifDB = defaultDb): Promise<PricePoint> {
  assertDate(input.date)
  if (input.priceCents === undefined && input.balanceCents === undefined) {
    throw new ValidationError('Indica un precio o un saldo')
  }
  if (input.priceCents !== undefined)
    assertCents(input.priceCents, 'priceCents', { allowZero: false })
  if (input.balanceCents !== undefined) assertCents(input.balanceCents, 'balanceCents')
  return db.transaction('rw', db.pricePoints, async () => {
    const sameDay = await db.pricePoints
      .where('[assetId+date]')
      .equals([input.assetId, input.date])
      .filter((p) => p.source === input.source)
      .toArray()
    await db.pricePoints.bulkDelete(sameDay.map((p) => p.id))
    const point: PricePoint = { ...input, id: newId(), fetchedAt: input.fetchedAt ?? nowIso() }
    await db.pricePoints.add(point)
    return point
  })
}

export async function deletePrice(id: string, db: MailaifDB = defaultDb): Promise<void> {
  await db.pricePoints.delete(id)
}

// ── Pasivos ──────────────────────────────────────────────────────────────────

export type LiabilityInput = Omit<Liability, 'id' | 'updatedAt'>

function validateLiability(input: LiabilityInput): LiabilityInput {
  const name = input.name.trim()
  if (!name) throw new ValidationError('Pon un nombre', 'name')
  assertNoAccountNumber(name, 'name')
  assertCents(input.outstandingCents, 'outstandingCents')
  return { ...input, name, linkedAssetId: input.linkedAssetId || undefined }
}

export async function createLiability(
  input: LiabilityInput,
  db: MailaifDB = defaultDb,
): Promise<Liability> {
  const l: Liability = { ...validateLiability(input), id: newId(), updatedAt: nowIso() }
  await db.liabilities.add(l)
  return l
}

export async function updateLiability(
  id: string,
  input: LiabilityInput,
  db: MailaifDB = defaultDb,
): Promise<void> {
  if (!(await db.liabilities.get(id))) throw new ValidationError('La deuda no existe')
  await db.liabilities.put({ ...validateLiability(input), id, updatedAt: nowIso() })
}

export async function deleteLiability(id: string, db: MailaifDB = defaultDb): Promise<void> {
  await db.liabilities.delete(id)
}

// ── Reglas recurrentes ───────────────────────────────────────────────────────

export type RecurringRuleInput = Omit<RecurringRule, 'id' | 'createdAt'>

export async function createRecurringRule(
  input: RecurringRuleInput,
  db: MailaifDB = defaultDb,
): Promise<RecurringRule> {
  assertCents(input.amountCents, 'amountCents', { allowZero: false })
  const rule: RecurringRule = {
    ...input,
    dayOfMonth: clampDayOfMonth(input.dayOfMonth),
    id: newId(),
    createdAt: nowIso(),
  }
  await db.recurringRules.add(rule)
  return rule
}

export async function updateRecurringRule(
  id: string,
  changes: Partial<RecurringRuleInput>,
  db: MailaifDB = defaultDb,
): Promise<void> {
  const patch = { ...changes }
  if (patch.dayOfMonth !== undefined) patch.dayOfMonth = clampDayOfMonth(patch.dayOfMonth)
  if (patch.amountCents !== undefined)
    assertCents(patch.amountCents, 'amountCents', { allowZero: false })
  await db.recurringRules.update(id, patch)
}

export async function deleteRecurringRule(id: string, db: MailaifDB = defaultDb): Promise<void> {
  await db.recurringRules.delete(id)
}

// ── Fotos mensuales ──────────────────────────────────────────────────────────

/** Guarda fotos nuevas sin sobrescribir las existentes (son inmutables). */
export async function addSnapshots(
  snaps: readonly MonthlySnapshot[],
  db: MailaifDB = defaultDb,
): Promise<number> {
  return db.transaction('rw', db.snapshots, async () => {
    const existing = new Set((await db.snapshots.toCollection().primaryKeys()) as string[])
    const fresh = snaps.filter((s) => !existing.has(s.id))
    await db.snapshots.bulkAdd(fresh)
    return fresh.length
  })
}

/** Borrar una foto es la única forma de rehacerla (acción explícita del usuario). */
export async function deleteSnapshot(month: string, db: MailaifDB = defaultDb): Promise<void> {
  await db.snapshots.delete(month)
}

// ── Meta ─────────────────────────────────────────────────────────────────────

export async function getMeta<T>(key: string, db: MailaifDB = defaultDb): Promise<T | undefined> {
  return (await db.meta.get(key))?.value as T | undefined
}

export async function setMeta(
  key: string,
  value: unknown,
  db: MailaifDB = defaultDb,
): Promise<void> {
  await db.meta.put({ key, value })
}

export { todayIso }
