import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ActivosScreen } from '../screens/Activos/ActivosScreen'
import { AssetDetailScreen } from '../screens/Activos/AssetDetailScreen'
import { AssetFormScreen } from '../screens/Activos/AssetFormScreen'
import { LiabilityFormScreen } from '../screens/Activos/LiabilityFormScreen'
import { AjustesScreen } from '../screens/Ajustes/AjustesScreen'
import { CategoriesScreen } from '../screens/Ajustes/CategoriesScreen'
import { AportacionScreen } from '../screens/Aportacion/AportacionScreen'
import { EntryFormScreen } from '../screens/Mes/EntryFormScreen'
import { MesScreen } from '../screens/Mes/MesScreen'
import { RecurrentesScreen } from '../screens/Mes/RecurrentesScreen'
import { RecurringFormScreen } from '../screens/Mes/RecurringFormScreen'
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
        <Route path="mes" element={<MesScreen />} />
        <Route path="mes/nuevo" element={<EntryFormScreen />} />
        <Route path="mes/recurrentes" element={<RecurrentesScreen />} />
        <Route path="mes/recurrentes/nuevo" element={<RecurringFormScreen />} />
        <Route path="mes/recurrentes/:id" element={<RecurringFormScreen />} />
        <Route path="mes/:id" element={<EntryFormScreen />} />
        <Route path="anadir" element={<AportacionScreen />} />
        <Route path="ajustes" element={<AjustesScreen />} />
        <Route path="ajustes/categorias" element={<CategoriesScreen />} />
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
