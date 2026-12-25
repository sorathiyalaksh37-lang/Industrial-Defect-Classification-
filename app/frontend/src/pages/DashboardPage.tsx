/**
 * Dashboard Page
 * Live dashboard with backend integration, system status, and quick actions
 * Phase 6 - Step 6.5: Dashboard Backend Integration
 */

import { Activity } from 'lucide-react';
import { useBackendHealth } from '../hooks/useBackendHealth';
import { useCategories } from '../hooks/useCategories';
import { SystemHealthCard } from '../components/dashboard/SystemHealthCard';
import { ModelStatusCard } from '../components/dashboard/ModelStatusCard';
import { SupportedCategories } from '../components/dashboard/SupportedCategories';
import { CalibrationMethods } from '../components/dashboard/CalibrationMethods';
import { QuickActions } from '../components/dashboard/QuickActions';

export function DashboardPage() {
  // Fetch backend health (polls every 30 seconds)
  const healthData = useBackendHealth();

  // Fetch supported categories (once on mount)
  const categoriesData = useCategories();

  return (
    <div>
      {/* Page Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <Activity className="w-6 h-6 text-blue-600" />
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        </div>
        <p className="text-gray-600">
          Monitor inspection activity and system performance.
        </p>
      </div>

      {/* Dashboard Grid */}
      <div className="space-y-6">
        {/* Quick Actions */}
        <QuickActions />

        {/* System Status Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SystemHealthCard healthData={healthData} />
          <ModelStatusCard health={healthData.health} />
        </div>

        {/* Categories */}
        <SupportedCategories categoriesData={categoriesData} />

        {/* Calibration Methods */}
        <CalibrationMethods categories={categoriesData.categories} />
      </div>
    </div>
  );
}
