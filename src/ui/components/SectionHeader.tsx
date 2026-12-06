import type { ReactNode } from 'react'
import styles from './SectionHeader.module.css'

interface SectionHeaderProps {
  title: string
  /** Acción opcional a la derecha, p. ej. un botón "Ver todo". */
  action?: ReactNode
  id?: string
}

export function SectionHeader({ title, action, id }: SectionHeaderProps) {
  return (
    <div className={styles.header}>
      <h2 className={styles.title} id={id}>
        {title}
      </h2>
      {action ? <div className={styles.action}>{action}</div> : null}
    </div>
  )
}
