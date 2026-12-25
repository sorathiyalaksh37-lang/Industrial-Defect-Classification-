/**
 * Industrial Defect Classification - Root Application Component
 * Phase 6 - Step 6.2: Temporary placeholder for verification
 */

import { CheckCircle } from 'lucide-react';
import { API_CONFIG } from './config/constants';

function App() {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="max-w-2xl w-full bg-white rounded-lg shadow-lg p-8">
        <div className="flex items-center justify-center mb-6">
          <CheckCircle className="w-16 h-16 text-green-600" />
        </div>
        
        <h1 className="text-3xl font-bold text-gray-900 text-center mb-4">
          Industrial Defect Classification
        </h1>
        
        <p className="text-lg text-gray-600 text-center mb-8">
          Frontend Application - Phase 6
        </p>

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 mb-6">
          <h2 className="text-xl font-semibold text-blue-900 mb-4">
            ✓ Frontend Initialization Complete
          </h2>
          <ul className="space-y-2 text-blue-800">
            <li>✓ React {import.meta.env.MODE === 'development' ? '(Development)' : '(Production)'}</li>
            <li>✓ Vite Build Tool</li>
            <li>✓ TypeScript Configuration</li>
            <li>✓ Tailwind CSS 4</li>
            <li>✓ Axios HTTP Client</li>
            <li>✓ React Router</li>
            <li>✓ Recharts</li>
            <li>✓ Lucide Icons</li>
          </ul>
        </div>

        <div className="bg-gray-50 border border-gray-200 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-3">
            Backend Configuration
          </h3>
          <div className="space-y-2 text-sm font-mono text-gray-700">
            <div className="flex justify-between">
              <span className="text-gray-500">API Base URL:</span>
              <span className="font-semibold">{API_CONFIG.baseURL}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Timeout:</span>
              <span className="font-semibold">{API_CONFIG.timeout}ms</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Max Upload:</span>
              <span className="font-semibold">{API_CONFIG.maxUploadSizeMB}MB</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Max Batch:</span>
              <span className="font-semibold">{API_CONFIG.maxBatchSize}</span>
            </div>
          </div>
        </div>

        <div className="mt-6 text-center text-sm text-gray-500">
          Phase 6 - Step 6.2: Project initialization and base configuration complete.
          <br />
          Ready for Step 6.3: API client implementation.
        </div>
      </div>
    </div>
  );
}

export default App;
