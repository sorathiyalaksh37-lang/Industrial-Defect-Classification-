/**
 * Quick Actions Component
 * Navigation cards for primary inspection workflows
 * Phase 6 - Step 6.5: Dashboard Component
 */

import { Search, Layers, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export function QuickActions() {
  return (
    <div>
      <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Single Inspection */}
        <Link
          to="/inspect/single"
          className="group p-6 bg-gradient-to-br from-blue-50 to-blue-100 hover:from-blue-100 hover:to-blue-200 border border-blue-200 rounded-lg transition-all duration-200 hover:shadow-md"
        >
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-blue-600 rounded-lg">
                  <Search className="w-6 h-6 text-white" />
                </div>
                <h4 className="text-lg font-semibold text-gray-900">
                  Single Inspection
                </h4>
              </div>
              <p className="text-sm text-gray-700 mb-4">
                Upload one product image for AI-powered defect detection and analysis
              </p>
              <div className="flex items-center gap-2 text-sm font-medium text-blue-700 group-hover:text-blue-900">
                Start inspection
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          </div>
        </Link>

        {/* Batch Inspection */}
        <Link
          to="/inspect/batch"
          className="group p-6 bg-gradient-to-br from-purple-50 to-purple-100 hover:from-purple-100 hover:to-purple-200 border border-purple-200 rounded-lg transition-all duration-200 hover:shadow-md"
        >
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-purple-600 rounded-lg">
                  <Layers className="w-6 h-6 text-white" />
                </div>
                <h4 className="text-lg font-semibold text-gray-900">
                  Batch Inspection
                </h4>
              </div>
              <p className="text-sm text-gray-700 mb-4">
                Process multiple product images simultaneously for efficient quality control
              </p>
              <div className="flex items-center gap-2 text-sm font-medium text-purple-700 group-hover:text-purple-900">
                Start batch
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          </div>
        </Link>
      </div>
    </div>
  );
}
