/**
 * Settings Page
 * Configure application preferences
 * Phase 6 - Step 6.4: Page Placeholder
 */

import { Settings } from 'lucide-react';

export function SettingsPage() {
  return (
    <div>
      {/* Page Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <Settings className="w-6 h-6 text-blue-600" />
          <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        </div>
        <p className="text-gray-600">
          Configure application preferences.
        </p>
      </div>

      {/* Placeholder Content */}
      <div className="bg-white rounded-lg border border-gray-200 p-8">
        <div className="text-center py-12">
          <Settings className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            Settings Interface Coming Soon
          </h3>
          <p className="text-gray-500 max-w-md mx-auto">
            Backend configuration, calibration settings, and user preferences 
            will be available here.
          </p>
        </div>
      </div>
    </div>
  );
}
