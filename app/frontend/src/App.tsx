/**
 * Industrial Defect Classification - Root Application Component
 * Phase 6 - Step 6.4: React Router Integration
 */

import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import {
  DashboardPage,
  SingleInspectionPage,
  BatchInspectionPage,
  HistoryPage,
  SettingsPage,
  NotFoundPage,
} from './pages';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="inspect/single" element={<SingleInspectionPage />} />
          <Route path="inspect/batch" element={<BatchInspectionPage />} />
          <Route path="history" element={<HistoryPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
