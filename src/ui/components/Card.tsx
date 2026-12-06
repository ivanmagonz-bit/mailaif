import type { HTMLAttributes, ReactNode } from 'react'
import styles from './Card.module.css'

interface CardProps extends HTMLAttributes<HTMLElement> {
  children: ReactNode
  /** Sin relleno interior: para tarjetas que contienen filas de lista. */
  flush?: boolean
}

export function Card({ children, flush = false, className, ...rest }: CardProps) {
  const classes = [styles.card, flush ? styles.flush : '', className ?? '']
    .filter(Boolean)
    .join(' ')
  return (
    <section className={classes} {...rest}>
      {children}
    </section>
  )
}
