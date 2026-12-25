/**
 * Top Navigation Bar Component
 * Displays page title, live backend status, and user placeholder
 * Phase 6 - Step 6.5: Backend Integration
 */

import { User, Wifi, WifiOff } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useBackendHealth } from '../../hooks/useBackendHealth';

// Map routes to page titles
const pageTitles: Record<string, string> = {
  '/': 'Dashboard',
  '/inspect/single': 'Single Inspection',
  '/inspect/batch': 'Batch Inspection',
  '/history': 'Inspection History',
  '/settings': 'Settings',
};

export function Topbar() {
  const location = useLocation();
  const pageTitle = pageTitles[location.pathname] || 'Industrial Defect Intelligence';
  
  // Get live backend health status
  const { isConnected, loading } = useBackendHealth();

  return (
    <header className="bg-white border-b border-gray-200 px-6 py-4">
      <div className="flex items-center justify-between">
        {/* Page Title */}
        <div>
          <h2 className="text-xl font-semibold text-gray-900">
            {pageTitle}
          </h2>
        </div>

        {/* Right Section: Status and User */}
        <div className="flex items-center gap-4">
          {/* Live Backend Status */}
          <div
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg transition-colors ${
              isConnected
                ? 'bg-green-50 border border-green-200'
                : loading
                ? 'bg-gray-100 border border-gray-200'
                : 'bg-red-50 border border-red-200'
            }`}
          >
            {isConnected ? (
              <Wifi className="w-4 h-4 text-green-600" />
            ) : (
              <WifiOff className="w-4 h-4 text-red-600" />
            )}
            <span className="text-sm">
              Backend:{' '}
              <span
                className={`font-medium ${
                  isConnected
                    ? 'text-green-700'
                    : loading
                    ? 'text-gray-600'
                    : 'text-red-700'
                }`}
              >
                {loading ? 'Connecting...' : isConnected ? 'Connected' : 'Disconnected'}
              </span>
            </span>
          </div>

          {/* User Placeholder */}
          <button
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg hover:bg-gray-100 transition-colors"
            aria-label="User menu"
          >
            <User className="w-5 h-5 text-gray-600" />
            <span className="text-sm font-medium text-gray-700">User</span>
          </button>
        </div>
      </div>
    </header>
  );
}
