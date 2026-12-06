import type { CashflowKind, Category } from '../../domain/types'

/** Opciones de categoría del tipo pedido; incluye la actual aunque esté archivada. */
export function categoryOptions(categories: readonly Category[], kind: CashflowKind, current = '') {
  return categories
    .filter((c) => c.kind === kind && (!c.archived || c.id === current))
    .map((c) => ({ value: c.id, label: c.name }))
}
