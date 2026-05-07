import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import MainLayout from '../layouts/MainLayout'
import DashboardPage from '../../pages/dashboard/index'
import OverviewPage from '../../pages/overview/index'
import MaterialLibraryPage from '../../pages/material-library/index'
import MaterialRecommendationsPage from '../../pages/material-recommendations/index'
import MaterialRecommendationDiagnosisPage from '../../pages/material-recommendations/MaterialRecommendationDiagnosisPage'
import KpiProgressPage from '../../pages/kpi-progress/index'
import KpiTargetsPage from '../../pages/kpi-targets/index'
import AccountOperationsPage from '../../pages/account-operations/index'
import DataImportPage from '../../pages/data-import/index'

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
          <Route
            path="/material-recommendations/:entryId"
            element={<MaterialRecommendationDiagnosisPage />}
          />
          <Route path="/data-import" element={<DataImportPage />} />
          <Route path="/kpi-targets" element={<KpiTargetsPage />} />
          <Route path="/kpi-progress" element={<KpiProgressPage />} />
          <Route path="/account-operations" element={<AccountOperationsPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default AppRouter
