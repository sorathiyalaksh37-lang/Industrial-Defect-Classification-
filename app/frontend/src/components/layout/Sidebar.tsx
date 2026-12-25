/**
 * Sidebar Navigation Component
 * Professional industrial SaaS sidebar with responsive behavior
 * Phase 6 - Step 6.4: Core Dashboard Layout
 */

import { 
  LayoutDashboard, 
  Search, 
  Layers, 
  History, 
  Settings,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { useState } from 'react';
import { NavLink } from 'react-router-dom';

interface NavigationItem {
  path: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const navigationItems: NavigationItem[] = [
  { path: '/', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/inspect/single', label: 'Single Inspection', icon: Search },
  { path: '/inspect/batch', label: 'Batch Inspection', icon: Layers },
  { path: '/history', label: 'Inspection History', icon: History },
  { path: '/settings', label: 'Settings', icon: Settings },
];

export function Sidebar() {
  const [isCollapsed, setIsCollapsed] = useState(false);

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`
          hidden lg:flex lg:flex-col
          bg-slate-900 text-white
          border-r border-slate-800
          transition-all duration-300 ease-in-out
          ${isCollapsed ? 'w-20' : 'w-64'}
        `}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-800">
          {!isCollapsed && (
            <div className="flex-1">
              <h1 className="text-lg font-semibold text-white">
                Industrial Defect Intelligence
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                AI-Powered Quality Inspection
              </p>
            </div>
          )}
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? (
              <ChevronRight className="w-5 h-5" />
            ) : (
              <ChevronLeft className="w-5 h-5" />
            )}
          </button>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 px-3 py-6 space-y-1">
          {navigationItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) => `
                flex items-center gap-3 px-3 py-2.5 rounded-lg
                transition-colors duration-150
                ${isActive 
                  ? 'bg-blue-600 text-white' 
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }
                ${isCollapsed ? 'justify-center' : ''}
              `}
            >
              <item.icon className="w-5 h-5 flex-shrink-0" />
              {!isCollapsed && (
                <span className="text-sm font-medium">{item.label}</span>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Footer */}
        {!isCollapsed && (
          <div className="px-6 py-4 border-t border-slate-800">
            <div className="text-xs text-slate-400">
              <p>Phase 6 - Step 6.4</p>
              <p className="mt-1">Dashboard Layout</p>
            </div>
          </div>
        )}
      </aside>

      {/* Mobile Sidebar - Placeholder for future implementation */}
      <div className="lg:hidden">
        {/* Mobile drawer will be implemented in responsive refinement */}
      </div>
    </>
  );
}
