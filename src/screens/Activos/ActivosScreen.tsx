import { Layers } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Card } from '../../ui/components'
import { Screen } from '../../ui/Screen'
import styles from './ActivosScreen.module.css'

export function ActivosScreen() {
  return (
    <Screen title="Activos">
      <Card className={styles.empty}>
        <Layers size={40} strokeWidth={1.5} className={styles.icon} aria-hidden />
        <h2 className={styles.title}>Aún no hay activos</h2>
        <p className={styles.text}>
          Fondos, acciones, cuentas, cripto, vivienda y deudas aparecerán aquí.
        </p>
        <Link to="/anadir" className={styles.link}>
          Añadir el primero
        </Link>
      </Card>
    </Screen>
  )
}
