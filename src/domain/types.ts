/**
 * Modelo de datos v1 (plan §3). Tipos puros: sin React ni Dexie, portables a Swift (Fase 4).
 * Importes en céntimos enteros de EUR. Unidades (participaciones, acciones, BTC) como string decimal.
 */

export const ASSET_TYPES = [
  'stock',
  'etf',
  'fund',
  'pension',
  'savings',
  'crypto',
  'real_estate',
  'other',
] as const
export type AssetType = (typeof ASSET_TYPES)[number]

export const LIABILITY_TYPES = ['mortgage', 'loan', 'other'] as const
export type LiabilityType = (typeof LIABILITY_TYPES)[number]

export const PRICE_SOURCES = ['manual', 'isin_api', 'coingecko'] as const
export type PriceSource = (typeof PRICE_SOURCES)[number]

export type ValuationMode = 'units' | 'balance'

export const TRANSACTION_KINDS = ['buy', 'sell', 'deposit', 'withdrawal'] as const
export type TransactionKind = (typeof TRANSACTION_KINDS)[number]

/** Fecha de calendario ISO "AAAA-MM-DD". */
export type IsoDate = string
/** Instante ISO completo "AAAA-MM-DDTHH:mm:ss.sssZ". */
export type IsoDateTime = string
/** Mes "AAAA-MM". */
export type MonthKey = string

export interface Asset {
  id: string
  name: string
  type: AssetType
  /** Texto libre, p. ej. "MyInvestor". Nunca IBAN ni número de cuenta. */
  institution?: string
  isin?: string
  ticker?: string
  coingeckoId?: string
  priceSource: PriceSource
  valuationMode: ValuationMode
  archived: boolean
  createdAt: IsoDateTime
}

export interface Transaction {
  id: string
  assetId: string
  kind: TransactionKind
  date: IsoDate
  /** Importe en EUR (positivo). En compras incluye lo invertido sin comisión. */
  amountCents: number
  /** Unidades (positivo) en modo units. */
  units?: string
  pricePerUnitCents?: number
  feeCents?: number
  note?: string
  recurringRuleId?: string
}

export interface PricePoint {
  id: string
  assetId: string
  date: IsoDate
  /** Precio por unidad (modo units). */
  priceCents?: number
  /** Saldo total (modo balance). */
  balanceCents?: number
  source: PriceSource
  fetchedAt: IsoDateTime
}

export interface Liability {
  id: string
  name: string
  type: LiabilityType
  /** Activo vinculado (p. ej. la vivienda de la hipoteca). */
  linkedAssetId?: string
  outstandingCents: number
  updatedAt: IsoDateTime
}

export interface MonthlySnapshot {
  /** Igual a `month`: una foto por mes. */
  id: MonthKey
  month: MonthKey
  totalAssetsCents: number
  totalLiabilitiesCents: number
  netWorthCents: number
  byType: Record<AssetType, number>
  /** true si se creó después del mes con los datos disponibles (deuda D-09). */
  retroactive?: boolean
  createdAt: IsoDateTime
}

export interface RecurringRule {
  id: string
  assetId: string
  amountCents: number
  /** 1-28 para que exista en todos los meses. */
  dayOfMonth: number
  active: boolean
  createdAt?: IsoDateTime
}

export const ASSET_TYPE_LABELS: Record<AssetType, string> = {
  stock: 'Acciones',
  etf: 'ETF',
  fund: 'Fondo de inversión',
  pension: 'Plan de pensiones',
  savings: 'Cuenta o ahorro',
  crypto: 'Criptomoneda',
  real_estate: 'Vivienda',
  other: 'Otro',
}

export const LIABILITY_TYPE_LABELS: Record<LiabilityType, string> = {
  mortgage: 'Hipoteca',
  loan: 'Préstamo',
  other: 'Otra deuda',
}

/** Grupos de la pantalla Activos (plan F1.3). */
export const ASSET_GROUPS = [
  { id: 'funds', label: 'Fondos y planes', types: ['fund', 'pension'] },
  { id: 'markets', label: 'Bolsa y cripto', types: ['stock', 'etf', 'crypto'] },
  { id: 'cash', label: 'Liquidez', types: ['savings'] },
  { id: 'property', label: 'Vivienda y otros', types: ['real_estate', 'other'] },
] as const satisfies readonly { id: string; label: string; types: readonly AssetType[] }[]

export type AssetGroupId = (typeof ASSET_GROUPS)[number]['id']

/** Valores por defecto de cada tipo: cómo se valora y de dónde sale el precio. */
export function defaultsForType(type: AssetType): {
  valuationMode: ValuationMode
  priceSource: PriceSource
} {
  switch (type) {
    case 'stock':
    case 'etf':
    case 'fund':
      return { valuationMode: 'units', priceSource: 'manual' }
    case 'crypto':
      return { valuationMode: 'units', priceSource: 'manual' }
    case 'pension':
    case 'savings':
    case 'real_estate':
    case 'other':
      return { valuationMode: 'balance', priceSource: 'manual' }
  }
}

export function emptyByType(): Record<AssetType, number> {
  return Object.fromEntries(ASSET_TYPES.map((t) => [t, 0])) as Record<AssetType, number>
}

// ── Flujo de caja (Fase 3) ───────────────────────────────────────────────────

export type CashflowKind = 'income' | 'expense'

/** Categoría de ingreso o gasto. Las de serie viven en código; la tabla guarda propias y cambios. */
export interface Category {
  id: string
  name: string
  kind: CashflowKind
  archived?: boolean
}

/** Ingreso o gasto anotado a mano (F3.1). */
export interface CashflowEntry {
  id: string
  kind: CashflowKind
  date: IsoDate
  /** Siempre positivo; el signo lo da `kind`. */
  amountCents: number
  categoryId: string
  note?: string
  /** Cargo o ingreso recurrente que lo generó. */
  recurringId?: string
  /** Deuda amortizada con este pago (F3.4) y cuánto se le restó, para deshacerlo al borrar. */
  liabilityId?: string
  amortizedCents?: number
  createdAt: IsoDateTime
}

export const FREQUENCIES = ['monthly', 'quarterly', 'yearly'] as const
export type Frequency = (typeof FREQUENCIES)[number]

/** Cargo o ingreso que se repite: suscripciones, recibos del hogar, nómina, cuota de hipoteca. */
export interface RecurringCashflow {
  id: string
  name: string
  kind: CashflowKind
  categoryId: string
  amountCents: number
  frequency: Frequency
  /** 1-28 para que exista en todos los meses. */
  dayOfMonth: number
  /** Primer mes en que se cobra; fija el ritmo de los trimestrales y anuales. */
  startMonth: MonthKey
  /** Cuenta para el total de suscripciones. */
  subscription: boolean
  /** Hipoteca o préstamo que amortiza (F3.4) y parte de la cuota que va a capital. */
  liabilityId?: string
  principalCents?: number
  active: boolean
  createdAt: IsoDateTime
}

export const FREQUENCY_LABELS: Record<Frequency, string> = {
  monthly: 'Mensual',
  quarterly: 'Trimestral',
  yearly: 'Anual',
}

/** Categorías de serie, con id estable para que las copias y los cambios de nombre casen. */
export const DEFAULT_CATEGORIES: readonly Category[] = [
  { id: 'inc-salary', name: 'Nómina', kind: 'income' },
  { id: 'inc-extra', name: 'Extras y bonus', kind: 'income' },
  { id: 'inc-rent', name: 'Alquiler cobrado', kind: 'income' },
  { id: 'inc-returns', name: 'Intereses y dividendos', kind: 'income' },
  { id: 'inc-other', name: 'Otros ingresos', kind: 'income' },
  { id: 'exp-home', name: 'Hipoteca o alquiler', kind: 'expense' },
  { id: 'exp-utilities', name: 'Luz, agua y gas', kind: 'expense' },
  { id: 'exp-telecom', name: 'Internet y móvil', kind: 'expense' },
  { id: 'exp-community', name: 'Comunidad', kind: 'expense' },
  { id: 'exp-insurance', name: 'Seguros', kind: 'expense' },
  { id: 'exp-subscriptions', name: 'Suscripciones', kind: 'expense' },
  { id: 'exp-groceries', name: 'Supermercado', kind: 'expense' },
  { id: 'exp-eating-out', name: 'Restaurantes', kind: 'expense' },
  { id: 'exp-transport', name: 'Transporte', kind: 'expense' },
  { id: 'exp-health', name: 'Salud', kind: 'expense' },
  { id: 'exp-leisure', name: 'Ocio y viajes', kind: 'expense' },
  { id: 'exp-shopping', name: 'Compras', kind: 'expense' },
  { id: 'exp-education', name: 'Educación', kind: 'expense' },
  { id: 'exp-taxes', name: 'Impuestos', kind: 'expense' },
  { id: 'exp-other', name: 'Otros gastos', kind: 'expense' },
]
