import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import MainLayout from '../layouts/MainLayout'
import DashboardPage from '../../pages/dashboard'
import OverviewPage from '../../pages/overview'
import MaterialLibraryPage from '../../pages/material-library'
import MaterialRecommendationsPage from '../../pages/material-recommendations'
import KpiProgressPage from '../../pages/kpi-progress'
import AccountOperationsPage from '../../pages/account-operations'

function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<MainLayout />}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/overview" element={<OverviewPage />} />
          <Route path="/material-library" element={<MaterialLibraryPage />} />
          <Route
            path="/material-recommendations"
            element={<MaterialRecommendationsPage />}
          />
          <Route path="/kpi-progress" element={<KpiProgressPage />} />
          <Route path="/account-operations" element={<AccountOperationsPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default AppRouter
