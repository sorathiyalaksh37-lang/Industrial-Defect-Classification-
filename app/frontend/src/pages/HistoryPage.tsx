/**
 * Inspection History Page
 * Displays locally persisted single and batch inspection results with full details.
 */

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  History,
  Search,
  Trash2,
  Eye,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Download,
  Layers,
  Image as ImageIcon,
} from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { PredictionResult } from '../components/inspection/PredictionResult';
import {
  clearHistory,
  deleteHistoryEntry,
  getHistory,
  type HistoryEntry,
} from '../utils/historyStorage';

type DecisionFilter = 'all' | 'normal' | 'anomalous' | 'uncalibrated' | 'error';
type SourceFilter = 'all' | 'single' | 'batch';

export function HistoryPage() {
  const [entries, setEntries] = useState<HistoryEntry[]>(() => getHistory());
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    const initial = getHistory();
    return initial.length > 0 ? initial[0].id : null;
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [decisionFilter, setDecisionFilter] = useState<DecisionFilter>('all');
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');

  const stats = useMemo(() => {
    let normal = 0;
    let anomalous = 0;
    let other = 0;
    for (const entry of entries) {
      if (entry.status === 'error' || entry.prediction?.is_anomalous === null) {
        other += 1;
      } else if (entry.prediction?.is_anomalous === true) {
        anomalous += 1;
      } else if (entry.prediction?.is_anomalous === false) {
        normal += 1;
      }
    }
    return { total: entries.length, normal, anomalous, other };
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((entry) => {
      if (sourceFilter !== 'all' && entry.source !== sourceFilter) return false;
      if (decisionFilter === 'normal' && entry.prediction?.is_anomalous !== false) return false;
      if (decisionFilter === 'anomalous' && entry.prediction?.is_anomalous !== true) return false;
      if (
        decisionFilter === 'uncalibrated' &&
        (entry.status === 'error' || entry.prediction?.is_anomalous !== null)
      ) {
        return false;
      }
      if (decisionFilter === 'error' && entry.status !== 'error') return false;
      if (q) {
        const hay = `${entry.filename} ${entry.category} ${entry.prediction?.prediction_id ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, searchQuery, decisionFilter, sourceFilter]);

  const selectedEntry = useMemo(
    () => filteredEntries.find((e) => e.id === selectedId) ?? filteredEntries[0] ?? null,
    [filteredEntries, selectedId]
  );

  const handleDelete = (id: string) => {
    const next = deleteHistoryEntry(id);
    setEntries(next);
    if (selectedId === id) {
      setSelectedId(next[0]?.id ?? null);
    }
  };

  const handleClearAll = () => {
    if (entries.length === 0) return;
    if (!window.confirm('Clear all saved inspection history from this browser?')) return;
    clearHistory();
    setEntries([]);
    setSelectedId(null);
  };

  const handleExportEntryJSON = (entry: HistoryEntry) => {
    const blob = new Blob([JSON.stringify(entry, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `inspection_${entry.category}_${entry.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderBadge = (entry: HistoryEntry) => {
    if (entry.status === 'error') {
      return (
        <Badge variant="error">
          <XCircle className="w-3 h-3 mr-1" />
          Error
        </Badge>
      );
    }
    if (entry.prediction?.is_anomalous === true) {
      return (
        <Badge variant="error">
          <XCircle className="w-3 h-3 mr-1" />
          Anomalous
        </Badge>
      );
    }
    if (entry.prediction?.is_anomalous === false) {
      return (
        <Badge variant="success">
          <CheckCircle className="w-3 h-3 mr-1" />
          Normal
        </Badge>
      );
    }
    return (
      <Badge variant="neutral">
        <AlertTriangle className="w-3 h-3 mr-1" />
        Uncalibrated
      </Badge>
    );
  };

  return (
    <div>
      {/* Page Header */}
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <History className="w-6 h-6 text-blue-600" />
            <h1 className="text-2xl font-bold text-gray-900">Inspection History</h1>
          </div>
          <p className="text-gray-600">
            Review saved single and batch inspection results with scores, thresholds, model metadata, and visualizations.
          </p>
        </div>
        {entries.length > 0 && (
          <button
            onClick={handleClearAll}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            Clear History
          </button>
        )}
      </div>

      {/* Summary Cards */}
      {entries.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <p className="text-xs text-gray-500 mb-1">Total Saved Scans</p>
            <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <p className="text-xs text-gray-500 mb-1">Normal</p>
            <p className="text-2xl font-bold text-green-700">{stats.normal}</p>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <p className="text-xs text-gray-500 mb-1">Anomalous</p>
            <p className="text-2xl font-bold text-red-700">{stats.anomalous}</p>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <p className="text-xs text-gray-500 mb-1">Uncalibrated / Error</p>
            <p className="text-2xl font-bold text-gray-700">{stats.other}</p>
          </div>
        </div>
      )}

      {entries.length === 0 ? (
        <div className="bg-white rounded-lg border border-gray-200 p-10 text-center">
          <History className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No Saved Inspections Yet</h3>
          <p className="text-gray-500 max-w-lg mx-auto mb-6">
            Inspection history is now stored locally in your browser. Any single or batch scan you run
            will automatically appear here with complete details. Scans run before this update were not stored.
          </p>
          <div className="flex items-center justify-center gap-3">
            <Link
              to="/inspect/single"
              className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
            >
              Run Single Inspection
            </Link>
            <Link
              to="/inspect/batch"
              className="px-4 py-2 bg-white text-gray-700 text-sm font-medium border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Run Batch Inspection
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Left Panel: Filters & List */}
          <div className="xl:col-span-5 space-y-4">
            <div className="bg-white rounded-lg border border-gray-200 p-4 space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search filename, category, or ID..."
                  className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={decisionFilter}
                  onChange={(e) => setDecisionFilter(e.target.value as DecisionFilter)}
                  className="px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white"
                >
                  <option value="all">All Decisions</option>
                  <option value="normal">Normal</option>
                  <option value="anomalous">Anomalous</option>
                  <option value="uncalibrated">Uncalibrated</option>
                  <option value="error">Error</option>
                </select>
                <select
                  value={sourceFilter}
                  onChange={(e) => setSourceFilter(e.target.value as SourceFilter)}
                  className="px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white"
                >
                  <option value="all">All Sources</option>
                  <option value="single">Single</option>
                  <option value="batch">Batch</option>
                </select>
              </div>
            </div>

            <div className="bg-white rounded-lg border border-gray-200 divide-y divide-gray-200 max-h-[680px] overflow-y-auto">
              {filteredEntries.length === 0 ? (
                <div className="p-8 text-center text-sm text-gray-500">
                  No inspections match the current filters.
                </div>
              ) : (
                filteredEntries.map((entry) => {
                  const isSelected = selectedEntry?.id === entry.id;
                  return (
                    <div
                      key={entry.id}
                      onClick={() => setSelectedId(entry.id)}
                      className={`p-4 cursor-pointer transition-colors ${
                        isSelected ? 'bg-blue-50 border-l-4 border-l-blue-600' : 'hover:bg-gray-50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-1.5">
                        <p className="text-sm font-medium text-gray-900 truncate">{entry.filename}</p>
                        {renderBadge(entry)}
                      </div>
                      <div className="flex items-center justify-between text-xs text-gray-600">
                        <div className="flex items-center gap-2">
                          <span className="capitalize font-medium">{entry.category}</span>
                          <span className="text-gray-300">•</span>
                          <span className="inline-flex items-center gap-1 capitalize">
                            {entry.source === 'batch' ? (
                              <Layers className="w-3 h-3" />
                            ) : (
                              <ImageIcon className="w-3 h-3" />
                            )}
                            {entry.source}
                          </span>
                          {entry.prediction && (
                            <>
                              <span className="text-gray-300">•</span>
                              <span>Score: {entry.prediction.anomaly_score.toFixed(4)}</span>
                            </>
                          )}
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(entry.id);
                          }}
                          className="p-1 text-gray-400 hover:text-red-600 rounded"
                          title="Delete entry"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-[11px] text-gray-400 mt-1">
                        {new Date(entry.timestamp).toLocaleString()}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Panel: Full Inspection Details */}
          <div className="xl:col-span-7 space-y-4">
            {selectedEntry ? (
              <>
                <div className="bg-white rounded-lg border border-gray-200 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-gray-900">{selectedEntry.filename}</h2>
                    <p className="text-xs text-gray-500">
                      {new Date(selectedEntry.timestamp).toLocaleString()} • {selectedEntry.source.toUpperCase()} • Category: {selectedEntry.category}
                    </p>
                  </div>
                  <button
                    onClick={() => handleExportEntryJSON(selectedEntry)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export JSON
                  </button>
                </div>

                {selectedEntry.prediction ? (
                  <>
                    <PredictionResult result={selectedEntry.prediction} />

                    {/* Model Metadata */}
                    <div className="bg-white rounded-lg border border-gray-200 p-6">
                      <h3 className="text-sm font-semibold text-gray-900 mb-3">Model Metadata</h3>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                        <div className="p-3 bg-gray-50 rounded-lg">
                          <p className="text-gray-500">Backbone</p>
                          <p className="font-medium text-gray-900">{selectedEntry.prediction.model_info.backbone}</p>
                        </div>
                        <div className="p-3 bg-gray-50 rounded-lg">
                          <p className="text-gray-500">Weights</p>
                          <p className="font-medium text-gray-900">{selectedEntry.prediction.model_info.weights}</p>
                        </div>
                        <div className="p-3 bg-gray-50 rounded-lg">
                          <p className="text-gray-500">Feature Layers</p>
                          <p className="font-medium text-gray-900">
                            {selectedEntry.prediction.model_info.feature_layers.join(', ')}
                          </p>
                        </div>
                        <div className="p-3 bg-gray-50 rounded-lg">
                          <p className="text-gray-500">Feature Dim</p>
                          <p className="font-medium text-gray-900">{selectedEntry.prediction.model_info.feature_dim}</p>
                        </div>
                        <div className="p-3 bg-gray-50 rounded-lg">
                          <p className="text-gray-500">Memory Bank Shape</p>
                          <p className="font-medium text-gray-900">
                            {selectedEntry.prediction.model_info.memory_bank_shape.join(' × ')}
                          </p>
                        </div>
                        <div className="p-3 bg-gray-50 rounded-lg">
                          <p className="text-gray-500">Gaussian Sigma</p>
                          <p className="font-medium text-gray-900">{selectedEntry.prediction.model_info.gaussian_sigma}</p>
                        </div>
                      </div>
                    </div>

                    {/* Saved Visual Outputs */}
                    {(selectedEntry.prediction.heatmap ||
                      selectedEntry.prediction.post_processed_heatmap ||
                      selectedEntry.prediction.binary_mask ||
                      selectedEntry.prediction.post_processed_mask) && (
                      <div className="bg-white rounded-lg border border-gray-200 p-6">
                        <h3 className="text-sm font-semibold text-gray-900 mb-3">Saved Visual Outputs</h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {selectedEntry.prediction.heatmap && (
                            <div>
                              <p className="text-xs font-medium text-gray-600 mb-1">Anomaly Heatmap</p>
                              <img
                                src={`data:${selectedEntry.prediction.heatmap.mime_type};base64,${selectedEntry.prediction.heatmap.data_base64}`}
                                alt="Anomaly Heatmap"
                                className="w-full rounded-lg border border-gray-200"
                              />
                            </div>
                          )}
                          {selectedEntry.prediction.post_processed_heatmap && (
                            <div>
                              <p className="text-xs font-medium text-gray-600 mb-1">Post-Processed Heatmap</p>
                              <img
                                src={`data:${selectedEntry.prediction.post_processed_heatmap.mime_type};base64,${selectedEntry.prediction.post_processed_heatmap.data_base64}`}
                                alt="Post-Processed Heatmap"
                                className="w-full rounded-lg border border-gray-200"
                              />
                            </div>
                          )}
                          {selectedEntry.prediction.binary_mask && (
                            <div>
                              <p className="text-xs font-medium text-gray-600 mb-1">Binary Defect Mask</p>
                              <img
                                src={`data:${selectedEntry.prediction.binary_mask.mime_type};base64,${selectedEntry.prediction.binary_mask.data_base64}`}
                                alt="Binary Defect Mask"
                                className="w-full rounded-lg border border-gray-200"
                              />
                            </div>
                          )}
                          {selectedEntry.prediction.post_processed_mask && (
                            <div>
                              <p className="text-xs font-medium text-gray-600 mb-1">Post-Processed Mask</p>
                              <img
                                src={`data:${selectedEntry.prediction.post_processed_mask.mime_type};base64,${selectedEntry.prediction.post_processed_mask.data_base64}`}
                                alt="Post-Processed Mask"
                                className="w-full rounded-lg border border-gray-200"
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-sm text-red-800">
                    <p className="font-semibold mb-1">{selectedEntry.error?.error_code || 'ERROR'}</p>
                    <p>{selectedEntry.error?.message || 'Inspection failed for this image.'}</p>
                    {selectedEntry.error?.request_id && (
                      <p className="text-xs mt-2 font-mono text-red-700">
                        Request ID: {selectedEntry.error.request_id}
                      </p>
                    )}
                  </div>
                )}
              </>
            ) : (
              <div className="bg-white rounded-lg border border-gray-200 p-12 text-center text-gray-500">
                <Eye className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                Select an inspection record to view its complete details.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
