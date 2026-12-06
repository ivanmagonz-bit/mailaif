import { HardDrive, Info, ShieldCheck } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Card, ListGroup, ListRow, SectionHeader, Sheet } from '../../ui/components'
import { Screen } from '../../ui/Screen'
import styles from './AjustesScreen.module.css'

function Badge({ color, children }: { color: string; children: ReactNode }) {
  return (
    <span className={styles.badge} style={{ background: color }}>
      {children}
    </span>
  )
}

export function AjustesScreen() {
  const [aboutOpen, setAboutOpen] = useState(false)

  return (
    <Screen title="Ajustes">
      <SectionHeader title="Datos" />
      <Card flush>
        <ListGroup>
          <ListRow
            leading={
              <Badge color="var(--color-type-savings)">
                <HardDrive size={16} aria-hidden />
              </Badge>
            }
            title="Copia de seguridad"
            value="Próximamente"
          />
          <ListRow
            leading={
              <Badge color="var(--color-positive-chart)">
                <ShieldCheck size={16} aria-hidden />
              </Badge>
            }
            title="Privacidad"
            subtitle="Tus datos solo se guardan en este dispositivo"
          />
        </ListGroup>
      </Card>

      <SectionHeader title="General" />
      <Card flush>
        <ListGroup>
          <ListRow
            leading={
              <Badge color="var(--color-text-secondary)">
                <Info size={16} aria-hidden />
              </Badge>
            }
            title="Acerca de Mailaif"
            onClick={() => setAboutOpen(true)}
          />
        </ListGroup>
      </Card>

      <Sheet open={aboutOpen} onClose={() => setAboutOpen(false)} title="Acerca de">
        <Card>
          <p className={styles.aboutTitle}>Mailaif</p>
          <p className={styles.aboutText}>Versión {__APP_VERSION__}</p>
          <p className={styles.aboutText}>
            Tu patrimonio de un vistazo. Sin cuentas, sin servidor: todo se queda en tu dispositivo.
          </p>
        </Card>
      </Sheet>
    </Screen>
  )
}
