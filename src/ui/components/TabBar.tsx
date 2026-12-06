import type { LucideIcon } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import styles from './TabBar.module.css'

export interface TabItem {
  to: string
  label: string
  icon: LucideIcon
  /** Coincidencia exacta de ruta (para la pestaña raíz). */
  end?: boolean
  /** Número de avisos pendientes en la pestaña. */
  badge?: number
}

interface TabBarProps {
  items: readonly TabItem[]
}

export function TabBar({ items }: TabBarProps) {
  return (
    <nav className={styles.bar} aria-label="Principal">
      <ul className={styles.list}>
        {items.map(({ to, label, icon: Icon, end, badge }) => (
          <li key={to} className={styles.item}>
            <NavLink
              to={to}
              end={end}
              aria-label={badge ? `${label}, ${badge} pendientes` : undefined}
              className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`}
            >
              <span className={styles.iconWrap}>
                <Icon className={styles.icon} size={24} strokeWidth={1.8} aria-hidden />
                {badge ? (
                  <span className={styles.badge} aria-hidden>
                    {badge > 9 ? '9+' : badge}
                  </span>
                ) : null}
              </span>
              <span className={styles.label}>{label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
