import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import styles from './ListRow.module.css'

interface ListRowProps {
  title: ReactNode
  subtitle?: ReactNode
  /** Icono o insignia de color a la izquierda. */
  leading?: ReactNode
  /** Valor a la derecha (importe, estado…). */
  value?: ReactNode
  /** Texto secundario bajo el valor (p. ej. rentabilidad). */
  valueDetail?: ReactNode
  /** Muestra el chevron de navegación. Por defecto, si hay `to` u `onClick`. */
  chevron?: boolean
  to?: string
  onClick?: () => void
}

export function ListRow({
  title,
  subtitle,
  leading,
  value,
  valueDetail,
  chevron,
  to,
  onClick,
}: ListRowProps) {
  const interactive = Boolean(to ?? onClick)
  const showChevron = chevron ?? interactive

  const content = (
    <>
      {leading ? <span className={styles.leading}>{leading}</span> : null}
      <span className={styles.body}>
        <span className={styles.main}>
          <span className={styles.title}>{title}</span>
          {subtitle ? <span className={styles.subtitle}>{subtitle}</span> : null}
        </span>
        {value !== undefined || valueDetail !== undefined ? (
          <span className={styles.trailing}>
            {value !== undefined ? <span className={styles.value}>{value}</span> : null}
            {valueDetail !== undefined ? (
              <span className={styles.valueDetail}>{valueDetail}</span>
            ) : null}
          </span>
        ) : null}
        {showChevron ? <ChevronRight className={styles.chevron} size={18} aria-hidden /> : null}
      </span>
    </>
  )

  if (to) {
    return (
      <li className={styles.item}>
        <Link to={to} className={`${styles.row} ${styles.interactive}`}>
          {content}
        </Link>
      </li>
    )
  }
  if (onClick) {
    return (
      <li className={styles.item}>
        <button type="button" onClick={onClick} className={`${styles.row} ${styles.interactive}`}>
          {content}
        </button>
      </li>
    )
  }
  return (
    <li className={styles.item}>
      <div className={styles.row}>{content}</div>
    </li>
  )
}

/** Contenedor de filas: aplica los separadores interiores. */
export function ListGroup({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <ul className={styles.group} aria-label={label}>
      {children}
    </ul>
  )
}
