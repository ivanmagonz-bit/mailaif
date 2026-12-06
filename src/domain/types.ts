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
