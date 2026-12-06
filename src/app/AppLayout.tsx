import { ChartPie, Layers, PlusCircle, Settings } from 'lucide-react'
import { useEffect } from 'react'
import { Outlet } from 'react-router-dom'
import { TabBar, type TabItem } from '../ui/components'
import { closePendingMonths } from './startup'

const tabs: readonly TabItem[] = [
  { to: '/', label: 'Patrimonio', icon: ChartPie, end: true },
  { to: '/activos', label: 'Activos', icon: Layers },
  { to: '/anadir', label: 'Añadir', icon: PlusCircle },
  { to: '/ajustes', label: 'Ajustes', icon: Settings },
]

export function AppLayout() {
  // Al abrir (y al volver a la app) cierra los meses pasados que falten.
  useEffect(() => {
    const run = () => {
      closePendingMonths().catch((err: unknown) =>
        console.error('No se pudieron cerrar los meses', err),
      )
    }
    run()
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
