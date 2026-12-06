import { Card, ListGroup, ListRow, SectionHeader } from '../../ui/components'
import { Screen } from '../../ui/Screen'
import { formatCents } from '../../domain/money'
import styles from './PatrimonioScreen.module.css'

export function PatrimonioScreen() {
  return (
    <Screen title="Patrimonio">
      <Card aria-labelledby="neto-label">
        <p id="neto-label" className={styles.label}>
          Patrimonio neto
        </p>
        <p className={`${styles.hero} tabular`}>{formatCents(0)}</p>
        <p className={styles.hint}>
          Añade tus activos y deudas para ver aquí tu patrimonio y su evolución.
        </p>
      </Card>

      <SectionHeader title="Por tipo" />
      <Card flush>
        <ListGroup label="Desglose por tipo">
          <ListRow title="Activos" value={formatCents(0)} />
          <ListRow title="Deudas" value={formatCents(0)} />
        </ListGroup>
      </Card>
    </Screen>
  )
}
