import { useLiveQuery } from 'dexie-react-hooks'
import {
  Download,
  HardDrive,
  LineChart,
  Tags,
  Info,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { getMeta } from '../../db/repo'
import { db } from '../../db/schema'
import { formatDate } from '../../domain/dates'
import { LAST_BACKUP_KEY, wipeAllData } from '../../backup/backup'
import {
  daysSince,
  getStorageStatus,
  isStandalone,
  requestPersistence,
  type StorageStatus,
} from '../../backup/storage'
import { Card, ConfirmSheet, ListGroup, ListRow, SectionHeader, Sheet } from '../../ui/components'
import { Screen } from '../../ui/Screen'
import { ExportSheet } from './ExportSheet'
import { ImportSheet } from './ImportSheet'
import { PriceServerSheet } from './PriceServerSheet'
import { getPriceServer } from '../../prices/client'
import { LAST_REFRESH_KEY } from '../../prices/refresh'
import styles from './AjustesScreen.module.css'

function Badge({ color, children }: { color: string; children: ReactNode }) {
  return (
    <span className={styles.badge} style={{ background: color }}>
      {children}
    </span>
  )
}

const mb = (b?: number) =>
  b === undefined
    ? '—'
    : `${(b / 1_048_576).toLocaleString('es-ES', { maximumFractionDigits: 1 })} MB`

export function AjustesScreen() {
  const [sheet, setSheet] = useState<'export' | 'import' | 'about' | 'wipe' | 'prices' | null>(null)
  const [storage, setStorage] = useState<StorageStatus | null>(null)
  const lastBackup = useLiveQuery(() => getMeta<string>(LAST_BACKUP_KEY), [])
  const counts = useLiveQuery(
    async () => ({ assets: await db.assets.count(), snapshots: await db.snapshots.count() }),
    [],
  )
  const priceServer = useLiveQuery(
    async () => ({ config: await getPriceServer(), last: await getMeta<string>(LAST_REFRESH_KEY) }),
    [],
  )
  const days = daysSince(lastBackup)
  const backupStale = (counts?.assets ?? 0) > 0 && (days === null || days > 7)

  useEffect(() => {
    getStorageStatus().then(setStorage, () => setStorage({ supported: false, persisted: false }))
  }, [])

  const askPersist = async () => {
    await requestPersistence()
    setStorage(await getStorageStatus())
  }

  return (
    <Screen title="Ajustes">
      <SectionHeader title="Copia de seguridad" />
      <Card flush>
        <ListGroup>
          <ListRow
            leading={
              <Badge color="var(--color-type-savings)">
                <Download size={16} aria-hidden />
              </Badge>
            }
            title="Exportar copia"
            subtitle={
              lastBackup ? (
                <span className={backupStale ? styles.warn : undefined}>
                  Última: {formatDate(lastBackup.slice(0, 10))}
                  {days !== null && days > 0
                    ? ` (hace ${days} ${days === 1 ? 'día' : 'días'})`
                    : ' (hoy)'}
                </span>
              ) : (
                <span className={backupStale ? styles.warn : undefined}>
                  Nunca has hecho una copia
                </span>
              )
            }
            onClick={() => setSheet('export')}
          />
          <ListRow
            leading={
              <Badge color="var(--color-type-fund)">
                <Upload size={16} aria-hidden />
              </Badge>
            }
            title="Importar copia"
            subtitle="Sustituye los datos de este dispositivo"
            onClick={() => setSheet('import')}
          />
        </ListGroup>
      </Card>
      <p className={styles.footnote}>
        Tus datos solo están en este dispositivo. Exporta una copia cifrada cada semana y úsala para
        pasar los datos del ordenador al iPhone.
      </p>

      <SectionHeader title="Ingresos y gastos" />
      <Card flush>
        <ListGroup>
          <ListRow
            leading={
              <Badge color="var(--color-type-savings)">
                <Tags size={16} aria-hidden />
              </Badge>
            }
            title="Categorías"
            subtitle="Renombra, archiva o crea las tuyas"
            to="/ajustes/categorias"
          />
        </ListGroup>
      </Card>

      <SectionHeader title="Precios" />
      <Card flush>
        <ListGroup>
          <ListRow
            leading={
              <Badge color="var(--color-type-stock)">
                <LineChart size={16} aria-hidden />
              </Badge>
            }
            title="Precios automáticos"
            subtitle={
              priceServer?.config
                ? `Activados${priceServer.last ? ` · última actualización ${formatDate(priceServer.last)}` : ''}`
                : 'Sin configurar: los precios son manuales'
            }
            onClick={() => setSheet('prices')}
          />
        </ListGroup>
      </Card>

      <SectionHeader title="Almacenamiento" />
      <Card flush>
        <ListGroup>
          <ListRow
            leading={
              <Badge color="var(--color-positive-chart)">
                <ShieldCheck size={16} aria-hidden />
              </Badge>
            }
            title="Almacenamiento persistente"
            subtitle={
              !storage
                ? 'Comprobando…'
                : !storage.supported
                  ? 'Este navegador no lo permite'
                  : storage.persisted
                    ? 'Activado: el navegador no borrará tus datos'
                    : 'No concedido todavía'
            }
            value={
              storage && storage.supported && !storage.persisted ? (
                <span className={styles.link}>Pedir</span>
              ) : undefined
            }
            onClick={storage && storage.supported && !storage.persisted ? askPersist : undefined}
            chevron={false}
          />
          <ListRow
            leading={
              <Badge color="var(--color-text-secondary)">
                <HardDrive size={16} aria-hidden />
              </Badge>
            }
            title="Espacio usado"
            value={mb(storage?.usageBytes)}
          />
          <ListRow
            leading={
              <Badge color="var(--color-accent)">
                <Info size={16} aria-hidden />
              </Badge>
            }
            title="Modo de uso"
            subtitle={
              isStandalone() ? 'App instalada' : 'En el navegador: instálala para no perder datos'
            }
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
            onClick={() => setSheet('about')}
          />
          <ListRow
            leading={
              <Badge color="var(--color-type-debt)">
                <Trash2 size={16} aria-hidden />
              </Badge>
            }
            title={<span className={styles.danger}>Borrar todos los datos</span>}
            onClick={() => setSheet('wipe')}
            chevron={false}
          />
        </ListGroup>
      </Card>

      <ExportSheet open={sheet === 'export'} onClose={() => setSheet(null)} />
      <ImportSheet open={sheet === 'import'} onClose={() => setSheet(null)} />
      <PriceServerSheet open={sheet === 'prices'} onClose={() => setSheet(null)} />
      <ConfirmSheet
        open={sheet === 'wipe'}
        title="Borrar todos los datos"
        message={`Se borrarán ${counts?.assets ?? 0} activos, sus movimientos y ${counts?.snapshots ?? 0} fotos mensuales de este dispositivo. Haz antes una copia si quieres conservarlos.`}
        confirmLabel="Borrar todo"
        onConfirm={async () => {
          await wipeAllData()
          setSheet(null)
        }}
        onCancel={() => setSheet(null)}
      />
      <Sheet open={sheet === 'about'} onClose={() => setSheet(null)} title="Acerca de">
        <Card>
          <p className={styles.aboutTitle}>Mailaif</p>
          <p className={styles.aboutText}>Versión {__APP_VERSION__}</p>
          <p className={styles.aboutText}>
            Tu patrimonio de un vistazo. Sin cuentas, sin servidor: todo se queda en tu dispositivo.
          </p>
          <p className={styles.aboutText}>
            La rentabilidad usa coste medio ponderado y es informativa; para la declaración de la
            renta se aplica FIFO.
          </p>
        </Card>
      </Sheet>
    </Screen>
  )
}
