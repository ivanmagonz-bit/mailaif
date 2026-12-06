import { ChartPie, Layers, PlusCircle, Settings } from 'lucide-react'
import { Outlet } from 'react-router-dom'
import { TabBar, type TabItem } from '../ui/components'

const tabs: readonly TabItem[] = [
  { to: '/', label: 'Patrimonio', icon: ChartPie, end: true },
  { to: '/activos', label: 'Activos', icon: Layers },
  { to: '/anadir', label: 'Añadir', icon: PlusCircle },
  { to: '/ajustes', label: 'Ajustes', icon: Settings },
]

export function AppLayout() {
  return (
    <>
      <main>
        <Outlet />
      </main>
      <TabBar items={tabs} />
    </>
  )
}
