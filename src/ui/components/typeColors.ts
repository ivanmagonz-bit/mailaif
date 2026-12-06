import type { AssetType } from '../../domain/types'

export const TYPE_COLORS: Record<AssetType | 'debt', string> = {
  real_estate: 'var(--color-type-real-estate)',
  fund: 'var(--color-type-fund)',
  stock: 'var(--color-type-stock)',
  etf: 'var(--color-type-stock)',
  pension: 'var(--color-type-pension)',
  savings: 'var(--color-type-savings)',
  crypto: 'var(--color-type-crypto)',
  other: 'var(--color-text-secondary)',
  debt: 'var(--color-type-debt)',
}
