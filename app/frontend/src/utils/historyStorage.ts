/**
 * Local Browser Inspection History Storage
 * Persists single and batch inspection results in localStorage.
 */

import type {
  BatchPredictionResponse,
  ErrorResponse,
  PredictionResponse,
} from '../types/api';

export const HISTORY_STORAGE_KEY = 'idc_inspection_history_v1';
const MAX_HISTORY_ENTRIES = 100;

export type HistorySource = 'single' | 'batch';

export interface HistoryEntry {
  id: string;
  timestamp: string;
  source: HistorySource;
  filename: string;
  category: string;
  status: 'ok' | 'error';
  prediction: PredictionResponse | null;
  error: ErrorResponse | null;
}

function readRawHistory(): HistoryEntry[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function stripHeavyPayloads(entry: HistoryEntry): HistoryEntry {
  if (!entry.prediction) return entry;
  return {
    ...entry,
    prediction: {
      ...entry.prediction,
      heatmap: null,
      post_processed_heatmap: null,
      binary_mask: null,
      post_processed_mask: null,
    },
  };
}

function writeHistory(entries: HistoryEntry[]): boolean {
  const trimmed = entries.slice(0, MAX_HISTORY_ENTRIES);
  try {
    window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(trimmed));
    return true;
  } catch {
    // Fallback for localStorage quota limits: drop base64 heatmaps/masks on older entries first.
    const compacted = trimmed.map((entry, idx) =>
      idx === 0 ? entry : stripHeavyPayloads(entry)
    );
    try {
      window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(compacted));
      return true;
    } catch {
      const metadataOnly = trimmed.map(stripHeavyPayloads);
      try {
        window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(metadataOnly));
        return true;
      } catch {
        return false;
      }
    }
  }
}

export function getHistory(): HistoryEntry[] {
  return readRawHistory();
}

export function addSingleHistoryEntry(
  filename: string,
  prediction: PredictionResponse
): HistoryEntry {
  const entry: HistoryEntry = {
    id: prediction.prediction_id || `single-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    timestamp: new Date().toISOString(),
    source: 'single',
    filename,
    category: prediction.category,
    status: 'ok',
    prediction,
    error: null,
  };
  const current = readRawHistory();
  writeHistory([entry, ...current]);
  return entry;
}

export function addBatchHistoryEntries(
  category: string,
  batch: BatchPredictionResponse
): HistoryEntry[] {
  const now = new Date().toISOString();
  const newEntries: HistoryEntry[] = batch.results.map((item, idx) => ({
    id:
      item.prediction?.prediction_id ||
      `batch-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 8)}`,
    timestamp: now,
    source: 'batch',
    filename: item.filename,
    category: item.prediction?.category || category,
    status: item.status,
    prediction: item.prediction,
    error: item.error,
  }));
  const current = readRawHistory();
  writeHistory([...newEntries, ...current]);
  return newEntries;
}

export function deleteHistoryEntry(id: string): HistoryEntry[] {
  const next = readRawHistory().filter((entry) => entry.id !== id);
  writeHistory(next);
  return next;
}

export function clearHistory(): void {
  try {
    window.localStorage.removeItem(HISTORY_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
