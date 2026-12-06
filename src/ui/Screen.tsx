import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import styles from './Screen.module.css'

interface ScreenProps {
  title: string
  children: ReactNode
  /** Acción en la barra superior (derecha). */
  action?: ReactNode
  /** Muestra "Atrás" (vuelve en el historial, o a `fallback` si se entró directo). */
  back?: { label: string; fallback: string }
}

/** Pantalla con título grande estilo iOS y márgenes seguros. */
export function Screen({ title, children, action, back }: ScreenProps) {
  const navigate = useNavigate()
  const goBack = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) navigate(-1)
    else if (back) navigate(back.fallback, { replace: true })
  }
  return (
    <div className={styles.screen}>
      {back ? (
        <button type="button" className={styles.back} onClick={goBack}>
          <ChevronLeft size={24} aria-hidden />
          {back.label}
        </button>
      ) : null}
      <header className={styles.header}>
        <h1 className={styles.title}>{title}</h1>
        {action ? <div className={styles.action}>{action}</div> : null}
      </header>
      <div className={styles.content}>{children}</div>
    </div>
  )
}
