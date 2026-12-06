import {
  SCHEMA_VERSION,
  TABLE_NAMES,
  db as defaultDb,
  type MailaifDB,
  type MetaEntry,
} from '../db/schema'
import {
  ASSET_TYPES,
  FREQUENCIES,
  type CashflowEntry,
  type Category,
  type RecurringCashflow,
  LIABILITY_TYPES,
  TRANSACTION_KINDS,
  type Asset,
  type Liability,
  type MonthlySnapshot,
  type PricePoint,
  type RecurringRule,
  type Transaction,
} from '../domain/types'
import { decryptText, encryptText, PBKDF2_ITERATIONS, type EncryptedBlob } from './crypto'

/**
 * Copia de seguridad (F1.11). Archivo `.mailaif` = JSON versionado:
 *   { format, version, createdAt, encrypted: true,  ...EncryptedBlob }   (por defecto)
 *   { format, version, createdAt, encrypted: false, payload }              (con advertencia, D-08)
 * El contenido descifrado es siempre { version, createdAt, schemaVersion, data }.
 * Al importar se sustituyen todos los datos del dispositivo.
 */

export const BACKUP_FORMAT = 'mailaif-backup'
export const BACKUP_VERSION = 1
export const BACKUP_EXTENSION = '.mailaif'
export const LAST_BACKUP_KEY = 'lastBackupAt'

export interface BackupData {
  assets: Asset[]
  transactions: Transaction[]
  pricePoints: PricePoint[]
  liabilities: Liability[]
  snapshots: MonthlySnapshot[]
  recurringRules: RecurringRule[]
  meta: MetaEntry[]
  /** Desde el esquema 2 (Fase 3). Las copias anteriores no los traen. */
  categories: Category[]
  cashflow: CashflowEntry[]
  recurringCashflows: RecurringCashflow[]
}

export interface BackupPayload {
  version: number
  schemaVersion: number
  createdAt: string
  data: BackupData
}

type BackupFile =
  | ({
      format: typeof BACKUP_FORMAT
      version: number
      createdAt: string
      encrypted: true
    } & EncryptedBlob)
  | {
      format: typeof BACKUP_FORMAT
      version: number
      createdAt: string
      encrypted: false
      payload: BackupPayload
    }

export class BackupFormatError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'BackupFormatError'
  }
}

/** Meta que no viaja entre dispositivos (es propio de cada uno). */
const LOCAL_ONLY_META = new Set([LAST_BACKUP_KEY])

export async function collectData(database: MailaifDB = defaultDb): Promise<BackupData> {
  return database.transaction(
    'r',
    TABLE_NAMES.map((t) => database.table(t)),
    async () => ({
      assets: await database.assets.toArray(),
      transactions: await database.transactions.toArray(),
      pricePoints: await database.pricePoints.toArray(),
      liabilities: await database.liabilities.toArray(),
      snapshots: await database.snapshots.toArray(),
      recurringRules: await database.recurringRules.toArray(),
      meta: (await database.meta.toArray()).filter((m) => !LOCAL_ONLY_META.has(m.key)),
      categories: await database.categories.toArray(),
      cashflow: await database.cashflow.toArray(),
      recurringCashflows: await database.recurringCashflows.toArray(),
    }),
  )
}

export async function createBackup(
  options: { password?: string; iterations?: number; now?: Date },
  database: MailaifDB = defaultDb,
): Promise<string> {
  const createdAt = (options.now ?? new Date()).toISOString()
  const payload: BackupPayload = {
    version: BACKUP_VERSION,
    schemaVersion: SCHEMA_VERSION,
    createdAt,
    data: await collectData(database),
  }
  const header = { format: BACKUP_FORMAT, version: BACKUP_VERSION, createdAt } as const
  const file: BackupFile = options.password
    ? {
        ...header,
        encrypted: true,
        ...(await encryptText(
          JSON.stringify(payload),
          options.password,
          options.iterations ?? PBKDF2_ITERATIONS,
        )),
      }
    : { ...header, encrypted: false, payload }
  return JSON.stringify(file)
}

export interface BackupInfo {
  createdAt: string
  encrypted: boolean
}

export function inspectBackup(text: string): BackupInfo {
  let file: unknown
  try {
    file = JSON.parse(text)
  } catch {
    throw new BackupFormatError('El archivo no es una copia de Mailaif')
  }
  const f = file as Partial<BackupFile>
  if (
    !f ||
    f.format !== BACKUP_FORMAT ||
    typeof f.createdAt !== 'string' ||
    typeof f.encrypted !== 'boolean'
  ) {
    throw new BackupFormatError('El archivo no es una copia de Mailaif')
  }
  if (typeof f.version !== 'number' || f.version > BACKUP_VERSION) {
    throw new BackupFormatError('La copia es de una versión más nueva de Mailaif: actualiza la app')
  }
  return { createdAt: f.createdAt, encrypted: f.encrypted }
}

export async function readBackup(text: string, password?: string): Promise<BackupPayload> {
  inspectBackup(text)
  const file = JSON.parse(text) as BackupFile
  let payload: unknown
  if (file.encrypted) {
    if (!password) throw new BackupFormatError('Esta copia necesita contraseña')
    payload = JSON.parse(await decryptText(file, password))
  } else {
    payload = file.payload
  }
  return migratePayload(validatePayload(payload))
}

// ── Validación y migraciones ──────────────────────────────────────────────────

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
const isStr = (v: unknown): v is string => typeof v === 'string' && v.length > 0
const isInt = (v: unknown): v is number => Number.isSafeInteger(v)
const optStr = (v: unknown) => v === undefined || typeof v === 'string'
const optInt = (v: unknown) => v === undefined || isInt(v)

function checkArray<T>(
  value: unknown,
  name: string,
  check: (x: Record<string, unknown>) => boolean,
): T[] {
  if (!Array.isArray(value)) throw new BackupFormatError(`Copia dañada: falta "${name}"`)
  value.forEach((x, i) => {
    if (!isObj(x) || !check(x))
      throw new BackupFormatError(`Copia dañada: elemento ${i + 1} de "${name}" no válido`)
  })
  return value as T[]
}

const isKind = (v: unknown) => v === 'income' || v === 'expense'

/** Tablas añadidas en esquemas posteriores: si faltan (copia antigua), vacías. */
function optionalArray<T>(
  value: unknown,
  name: string,
  check: (x: Record<string, unknown>) => boolean,
): T[] {
  return value === undefined ? [] : checkArray<T>(value, name, check)
}

function validatePayload(raw: unknown): BackupPayload {
  if (!isObj(raw) || !isObj(raw.data) || typeof raw.version !== 'number')
    throw new BackupFormatError('Copia dañada')
  const d = raw.data
  return {
    version: raw.version,
    schemaVersion: typeof raw.schemaVersion === 'number' ? raw.schemaVersion : 1,
    createdAt: String(raw.createdAt),
    data: {
      assets: checkArray<Asset>(
        d.assets,
        'assets',
        (a) =>
          isStr(a.id) &&
          isStr(a.name) &&
          (ASSET_TYPES as readonly unknown[]).includes(a.type) &&
          (a.valuationMode === 'units' || a.valuationMode === 'balance'),
      ),
      transactions: checkArray<Transaction>(
        d.transactions,
        'transactions',
        (t) =>
          isStr(t.id) &&
          isStr(t.assetId) &&
          isStr(t.date) &&
          isInt(t.amountCents) &&
          (TRANSACTION_KINDS as readonly unknown[]).includes(t.kind) &&
          optStr(t.units) &&
          optInt(t.feeCents),
      ),
      pricePoints: checkArray<PricePoint>(
        d.pricePoints,
        'pricePoints',
        (p) =>
          isStr(p.id) &&
          isStr(p.assetId) &&
          isStr(p.date) &&
          optInt(p.priceCents) &&
          optInt(p.balanceCents),
      ),
      liabilities: checkArray<Liability>(
        d.liabilities,
        'liabilities',
        (l) =>
          isStr(l.id) &&
          isStr(l.name) &&
          isInt(l.outstandingCents) &&
          (LIABILITY_TYPES as readonly unknown[]).includes(l.type),
      ),
      snapshots: checkArray<MonthlySnapshot>(
        d.snapshots,
        'snapshots',
        (s) => isStr(s.id) && isStr(s.month) && isInt(s.netWorthCents),
      ),
      recurringRules: checkArray<RecurringRule>(
        d.recurringRules,
        'recurringRules',
        (r) => isStr(r.id) && isStr(r.assetId) && isInt(r.amountCents) && isInt(r.dayOfMonth),
      ),
      meta: d.meta === undefined ? [] : checkArray<MetaEntry>(d.meta, 'meta', (m) => isStr(m.key)),
      categories: optionalArray<Category>(
        d.categories,
        'categories',
        (c) => isStr(c.id) && isStr(c.name) && isKind(c.kind),
      ),
      cashflow: optionalArray<CashflowEntry>(
        d.cashflow,
        'cashflow',
        (e) =>
          isStr(e.id) &&
          isKind(e.kind) &&
          isStr(e.date) &&
          isInt(e.amountCents) &&
          isStr(e.categoryId) &&
          optInt(e.amortizedCents),
      ),
      recurringCashflows: optionalArray<RecurringCashflow>(
        d.recurringCashflows,
        'recurringCashflows',
        (r) =>
          isStr(r.id) &&
          isStr(r.name) &&
          isKind(r.kind) &&
          isInt(r.amountCents) &&
          isInt(r.dayOfMonth) &&
          isStr(r.startMonth) &&
          (FREQUENCIES as readonly unknown[]).includes(r.frequency) &&
          optInt(r.principalCents),
      ),
    },
  }
}

/**
 * Punto único para adaptar copias antiguas al esquema actual (D-07).
 * v1 → v2: solo faltan las tablas de flujo de caja, que `validatePayload` ya deja vacías.
 */
function migratePayload(payload: BackupPayload): BackupPayload {
  if (payload.schemaVersion > SCHEMA_VERSION) {
    throw new BackupFormatError('La copia es de una versión más nueva de Mailaif: actualiza la app')
  }
  return { ...payload, schemaVersion: SCHEMA_VERSION }
}

/** Sustituye todos los datos del dispositivo por los de la copia, de forma atómica. */
export async function restoreBackup(
  payload: BackupPayload,
  database: MailaifDB = defaultDb,
): Promise<void> {
  const keepLocal = await database.meta
    .where('key')
    .anyOf([...LOCAL_ONLY_META])
    .toArray()
  await database.transaction(
    'rw',
    TABLE_NAMES.map((t) => database.table(t)),
    async () => {
      await Promise.all(TABLE_NAMES.map((t) => database.table(t).clear()))
      const d = payload.data
      await database.assets.bulkAdd(d.assets)
      await database.transactions.bulkAdd(d.transactions)
      await database.pricePoints.bulkAdd(d.pricePoints)
      await database.liabilities.bulkAdd(d.liabilities)
      await database.snapshots.bulkAdd(d.snapshots)
      await database.recurringRules.bulkAdd(d.recurringRules)
      await database.categories.bulkAdd(d.categories)
      await database.cashflow.bulkAdd(d.cashflow)
      await database.recurringCashflows.bulkAdd(d.recurringCashflows)
      await database.meta.bulkPut([
        ...d.meta.filter((m) => !LOCAL_ONLY_META.has(m.key)),
        ...keepLocal,
      ])
    },
  )
}

export async function wipeAllData(database: MailaifDB = defaultDb): Promise<void> {
  await database.transaction(
    'rw',
    TABLE_NAMES.map((t) => database.table(t)),
    async () => {
      await Promise.all(TABLE_NAMES.map((t) => database.table(t).clear()))
    },
  )
}

export function backupFileName(now = new Date()): string {
  const d = now.toISOString().slice(0, 10)
  return `mailaif-${d}${BACKUP_EXTENSION}`
}
