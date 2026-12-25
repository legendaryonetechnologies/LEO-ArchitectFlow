import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { DashboardPage } from './pages/DashboardPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { ProjectDetailPage } from './pages/ProjectDetailPage';
import { DrawingsPage } from './pages/DrawingsPage';
import { DeliverablesPage } from './pages/DeliverablesPage';
import { ApprovalsPage } from './pages/ApprovalsPage';
import { SiteVisitsPage } from './pages/SiteVisitsPage';
import { FeesPage } from './pages/FeesPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

export function App() {
  return (
    <BrowserRouter>
      <AppShell>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/projects/:id" element={<ProjectDetailPage />} />
          <Route path="/drawings" element={<DrawingsPage />} />
          <Route path="/drawings/:id" element={<DrawingsPage />} />
          <Route path="/deliverables" element={<DeliverablesPage />} />
          <Route path="/deliverables/:id" element={<DeliverablesPage />} />
          <Route path="/approvals" element={<ApprovalsPage />} />
          <Route path="/approvals/:id" element={<ApprovalsPage />} />
          <Route path="/site-visits" element={<SiteVisitsPage />} />
          <Route path="/site-visits/:id" element={<SiteVisitsPage />} />
          <Route path="/fees" element={<FeesPage />} />
          <Route path="/fees/:id" element={<FeesPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </BrowserRouter>
  );
}

export default App;
