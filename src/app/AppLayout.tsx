import { ChartPie, Layers, PlusCircle, Settings } from 'lucide-react'
import { useEffect } from 'react'
import { Outlet } from 'react-router-dom'
import { TabBar, type TabItem } from '../ui/components'
import { requestPersistence } from '../backup/storage'
import { autoRefreshIfDue } from '../prices/refresh'
import { closePendingMonths } from './startup'

const tabs: readonly TabItem[] = [
  { to: '/', label: 'Patrimonio', icon: ChartPie, end: true },
  { to: '/activos', label: 'Activos', icon: Layers },
  { to: '/anadir', label: 'Añadir', icon: PlusCircle },
  { to: '/ajustes', label: 'Ajustes', icon: Settings },
]

export function AppLayout() {
  // Al abrir (y al volver a la app): precios del día y cierre de meses pasados que falten.
  useEffect(() => {
    const run = () => {
      // Primero los precios del día (si hay servidor) y luego el cierre de meses pendientes.
      autoRefreshIfDue()
        .catch((err: unknown) => console.warn('No se pudieron actualizar los precios', err))
        .finally(() => {
          closePendingMonths().catch((err: unknown) =>
            console.error('No se pudieron cerrar los meses', err),
          )
        })
    }
    run()
    // Pide al navegador que no borre los datos por falta de espacio o inactividad (D-02).
    requestPersistence().catch(() => undefined)
    const onVisible = () => document.visibilityState === 'visible' && run()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])

  return (
    <>
      <main>
        <Outlet />
      </main>
      <TabBar items={tabs} />
    </>
  )
}
