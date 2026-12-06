import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ActivosScreen } from '../screens/Activos/ActivosScreen'
import { AssetDetailScreen } from '../screens/Activos/AssetDetailScreen'
import { AssetFormScreen } from '../screens/Activos/AssetFormScreen'
import { LiabilityFormScreen } from '../screens/Activos/LiabilityFormScreen'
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
        <Route path="activos/nuevo" element={<AssetFormScreen />} />
        <Route path="activos/deudas/nueva" element={<LiabilityFormScreen />} />
        <Route path="activos/deudas/:id" element={<LiabilityFormScreen />} />
        <Route path="activos/:id" element={<AssetDetailScreen />} />
        <Route path="activos/:id/editar" element={<AssetFormScreen />} />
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
