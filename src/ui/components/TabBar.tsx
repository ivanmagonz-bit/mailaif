import type { LucideIcon } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import styles from './TabBar.module.css'

export interface TabItem {
  to: string
  label: string
  icon: LucideIcon
  /** Coincidencia exacta de ruta (para la pestaña raíz). */
  end?: boolean
}

interface TabBarProps {
  items: readonly TabItem[]
}

export function TabBar({ items }: TabBarProps) {
  return (
    <nav className={styles.bar} aria-label="Principal">
      <ul className={styles.list}>
        {items.map(({ to, label, icon: Icon, end }) => (
          <li key={to} className={styles.item}>
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`}
            >
              <Icon className={styles.icon} size={24} strokeWidth={1.8} aria-hidden />
              <span className={styles.label}>{label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
