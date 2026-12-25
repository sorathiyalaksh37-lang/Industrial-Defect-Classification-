/**
 * Batch Results Table Component
 * Display batch prediction results with sorting and filtering
 * Phase 6 - Step 6.7: Batch Processing
 */

import { useState, useMemo } from 'react';
import { CheckCircle, XCircle, AlertTriangle, ChevronDown, ChevronUp, Download, Eye } from 'lucide-react';
import { Badge } from '../common/Badge';
import type { BatchPredictionItem } from '../../types/api';

interface BatchResultsTableProps {
  /**
   * Batch prediction results.
   */
  results: BatchPredictionItem[];

  /**
   * Callback when user wants to view details of a result.
   */
  onViewDetails?: (item: BatchPredictionItem, index: number) => void;

  /**
   * Export results to CSV.
   */
  onExportCSV?: () => void;

  /**
   * Export results to JSON.
   */
  onExportJSON?: () => void;
}

type SortField = 'filename' | 'status' | 'score' | 'decision';
type SortOrder = 'asc' | 'desc';
type FilterStatus = 'all' | 'ok' | 'error';
type FilterDecision = 'all' | 'normal' | 'anomalous' | 'uncalibrated';

/**
 * Display batch prediction results in sortable, filterable table.
 */
export function BatchResultsTable({
  results,
  onViewDetails,
  onExportCSV,
  onExportJSON,
}: BatchResultsTableProps) {
  const [sortField, setSortField] = useState<SortField>('filename');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [filterDecision, setFilterDecision] = useState<FilterDecision>('all');

  /**
   * Handle column header click for sorting.
   */
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  /**
   * Filter and sort results.
   */
  const filteredAndSortedResults = useMemo(() => {
    let filtered = [...results];

    // Apply status filter
    if (filterStatus !== 'all') {
      filtered = filtered.filter((item) => item.status === filterStatus);
    }

    // Apply decision filter
    if (filterDecision !== 'all') {
      filtered = filtered.filter((item) => {
        if (item.status === 'error') return false;
        if (filterDecision === 'normal') return item.prediction?.is_anomalous === false;
        if (filterDecision === 'anomalous') return item.prediction?.is_anomalous === true;
        if (filterDecision === 'uncalibrated') return item.prediction?.is_anomalous === null;
        return true;
      });
    }

    // Apply sorting
    filtered.sort((a, b) => {
      let aValue: any;
      let bValue: any;

      switch (sortField) {
        case 'filename':
          aValue = a.filename.toLowerCase();
          bValue = b.filename.toLowerCase();
          break;
        case 'status':
          aValue = a.status;
          bValue = b.status;
          break;
        case 'score':
          aValue = a.prediction?.anomaly_score ?? -1;
          bValue = b.prediction?.anomaly_score ?? -1;
          break;
        case 'decision':
          aValue = a.prediction?.is_anomalous === true ? 2 : a.prediction?.is_anomalous === false ? 0 : 1;
          bValue = b.prediction?.is_anomalous === true ? 2 : b.prediction?.is_anomalous === false ? 0 : 1;
          break;
      }

      if (aValue < bValue) return sortOrder === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });

    return filtered;
  }, [results, sortField, sortOrder, filterStatus, filterDecision]);

  /**
   * Get decision badge for a result item.
   */
  const getDecisionBadge = (item: BatchPredictionItem) => {
    if (item.status === 'error') {
      return <Badge variant="error">Error</Badge>;
    }

    const isAnomalous = item.prediction?.is_anomalous;
    if (isAnomalous === true) {
      return <Badge variant="error">Anomalous</Badge>;
    }
    if (isAnomalous === false) {
      return <Badge variant="success">Normal</Badge>;
    }
    return <Badge variant="neutral">Uncalibrated</Badge>;
  };

  /**
   * Render sort indicator.
   */
  const SortIndicator = ({ field }: { field: SortField }) => {
    if (sortField !== field) return null;
    return sortOrder === 'asc' ? (
      <ChevronUp className="w-4 h-4" />
    ) : (
      <ChevronDown className="w-4 h-4" />
    );
  };

  return (
    <div className="bg-white rounded-lg border border-gray-200">
      {/* Header with Filters and Export */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex flex-wrap items-center justify-between gap-4">
          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Status Filter */}
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as FilterStatus)}
              className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="all">All Status</option>
              <option value="ok">Success Only</option>
              <option value="error">Errors Only</option>
            </select>

            {/* Decision Filter */}
            <select
              value={filterDecision}
              onChange={(e) => setFilterDecision(e.target.value as FilterDecision)}
              className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="all">All Decisions</option>
              <option value="normal">Normal Only</option>
              <option value="anomalous">Anomalous Only</option>
              <option value="uncalibrated">Uncalibrated Only</option>
            </select>

            <span className="text-sm text-gray-600">
              Showing {filteredAndSortedResults.length} of {results.length} results
            </span>
          </div>

          {/* Export Buttons */}
          <div className="flex items-center gap-2">
            {onExportCSV && (
              <button
                onClick={onExportCSV}
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              >
                <Download className="w-4 h-4" />
                Export CSV
              </button>
            )}
            {onExportJSON && (
              <button
                onClick={onExportJSON}
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              >
                <Download className="w-4 h-4" />
                Export JSON
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th
                onClick={() => handleSort('filename')}
                className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider cursor-pointer hover:bg-gray-100 transition-colors"
              >
                <div className="flex items-center gap-1">
                  Filename
                  <SortIndicator field="filename" />
                </div>
              </th>
              <th
                onClick={() => handleSort('status')}
                className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider cursor-pointer hover:bg-gray-100 transition-colors"
              >
                <div className="flex items-center gap-1">
                  Status
                  <SortIndicator field="status" />
                </div>
              </th>
              <th
                onClick={() => handleSort('decision')}
                className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider cursor-pointer hover:bg-gray-100 transition-colors"
              >
                <div className="flex items-center gap-1">
                  Decision
                  <SortIndicator field="decision" />
                </div>
              </th>
              <th
                onClick={() => handleSort('score')}
                className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider cursor-pointer hover:bg-gray-100 transition-colors"
              >
                <div className="flex items-center gap-1">
                  Anomaly Score
                  <SortIndicator field="score" />
                </div>
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                Details
              </th>
              {onViewDetails && (
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                  Actions
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {filteredAndSortedResults.length > 0 ? (
              filteredAndSortedResults.map((item, index) => (
                <tr key={`${item.filename}-${index}`} className="hover:bg-gray-50 transition-colors">
                  {/* Filename */}
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      {item.status === 'ok' ? (
                        <CheckCircle className="w-4 h-4 text-green-600 flex-shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
                      )}
                      <span className="text-sm font-medium text-gray-900 truncate max-w-xs">
                        {item.filename}
                      </span>
                    </div>
                  </td>

                  {/* Status */}
                  <td className="px-4 py-3">
                    <Badge variant={item.status === 'ok' ? 'success' : 'error'}>
                      {item.status}
                    </Badge>
                  </td>

                  {/* Decision */}
                  <td className="px-4 py-3">{getDecisionBadge(item)}</td>

                  {/* Anomaly Score */}
                  <td className="px-4 py-3">
                    {item.prediction ? (
                      <span className="text-sm font-mono text-gray-900">
                        {item.prediction.anomaly_score.toFixed(4)}
                      </span>
                    ) : (
                      <span className="text-sm text-gray-400">N/A</span>
                    )}
                  </td>

                  {/* Details */}
                  <td className="px-4 py-3">
                    {item.status === 'error' && item.error ? (
                      <span className="text-xs text-red-600">{item.error.message}</span>
                    ) : item.prediction ? (
                      <span className="text-xs text-gray-600">
                        {item.prediction.inference_ms.toFixed(0)}ms on {item.prediction.device.toUpperCase()}
                      </span>
                    ) : null}
                  </td>

                  {/* Actions */}
                  {onViewDetails && (
                    <td className="px-4 py-3">
                      {item.status === 'ok' && (
                        <button
                          onClick={() => onViewDetails(item, index)}
                          className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-700 font-medium"
                        >
                          <Eye className="w-4 h-4" />
                          View
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={onViewDetails ? 6 : 5} className="px-4 py-8 text-center">
                  <AlertTriangle className="w-12 h-12 text-gray-300 mx-auto mb-2" />
                  <p className="text-sm text-gray-500">No results match the current filters</p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
