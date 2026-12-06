import {
  Bitcoin,
  Building2,
  CandlestickChart,
  Home,
  Landmark,
  PiggyBank,
  Shapes,
  Umbrella,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import type { AssetType } from '../../domain/types'
import styles from './TypeBadge.module.css'
import { TYPE_COLORS } from './typeColors'

const ICONS: Record<AssetType | 'debt', LucideIcon> = {
  real_estate: Home,
  fund: PiggyBank,
  stock: CandlestickChart,
  etf: Building2,
  pension: Umbrella,
  savings: Wallet,
  crypto: Bitcoin,
  other: Shapes,
  debt: Landmark,
}

export function TypeBadge({ type }: { type: AssetType | 'debt' }) {
  const Icon = ICONS[type]
  return (
    <span className={styles.badge} style={{ background: TYPE_COLORS[type] }} aria-hidden>
      <Icon size={17} strokeWidth={2} />
    </span>
  )
}
