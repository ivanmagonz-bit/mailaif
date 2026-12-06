import { useState } from 'react'
import {
  AmountInput,
  Button,
  Card,
  SegmentedControl,
  type SegmentOption,
} from '../../ui/components'
import { Screen } from '../../ui/Screen'
import styles from './AportacionScreen.module.css'

type Kind = 'buy' | 'sell' | 'update'

const kinds: readonly SegmentOption<Kind>[] = [
  { value: 'buy', label: 'Compra' },
  { value: 'sell', label: 'Venta' },
  { value: 'update', label: 'Actualizar valor' },
]

/** Esqueleto de la pantalla de aportación. El guardado llega en F1.6. */
export function AportacionScreen() {
  const [kind, setKind] = useState<Kind>('buy')
  const [amount, setAmount] = useState<number | null>(null)

  return (
    <Screen title="Añadir">
      <SegmentedControl
        label="Tipo de movimiento"
        options={kinds}
        value={kind}
        onChange={setKind}
      />
      <Card className={styles.form}>
        <AmountInput
          label={kind === 'update' ? 'Valor actual' : 'Importe'}
          value={amount}
          onChange={setAmount}
          large
        />
      </Card>
      <Button block disabled className={styles.submit}>
        Guardar
      </Button>
      <p className={styles.note}>Podrás guardar movimientos cuando existan activos (Fase 1).</p>
    </Screen>
  )
}
