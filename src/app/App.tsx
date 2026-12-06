import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ActivosScreen } from '../screens/Activos/ActivosScreen'
import { AjustesScreen } from '../screens/Ajustes/AjustesScreen'
import { AportacionScreen } from '../screens/Aportacion/AportacionScreen'
import { PatrimonioScreen } from '../screens/Patrimonio/PatrimonioScreen'
import { AppLayout } from './AppLayout'

// BASE_URL termina en "/", React Router espera el basename sin ella.
const basename = import.meta.env.BASE_URL.replace(/\/$/u, '') || '/'

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<PatrimonioScreen />} />
        <Route path="activos" element={<ActivosScreen />} />
        <Route path="anadir" element={<AportacionScreen />} />
        <Route path="ajustes" element={<AjustesScreen />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

export function App() {
  return (
    <BrowserRouter basename={basename}>
      <AppRoutes />
    </BrowserRouter>
  )
}
