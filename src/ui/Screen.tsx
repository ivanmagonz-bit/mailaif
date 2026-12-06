import type { ReactNode } from 'react'
import styles from './Screen.module.css'

interface ScreenProps {
  title: string
  children: ReactNode
  /** Acción en la barra superior (derecha). */
  action?: ReactNode
}

/** Pantalla con título grande estilo iOS y márgenes seguros. */
export function Screen({ title, children, action }: ScreenProps) {
  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <h1 className={styles.title}>{title}</h1>
        {action ? <div className={styles.action}>{action}</div> : null}
      </header>
      <div className={styles.content}>{children}</div>
    </div>
  )
}
