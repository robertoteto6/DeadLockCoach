import { useState, useEffect, useCallback } from 'react';
import { readStorageJSON, writeStorageJSON } from '../utils/shared';

const SEARCH_HISTORY_KEY = 'deadlockcoach_search_history';
const MAX_HISTORY = 10;

const normalizeHistory = (value) => (
  Array.isArray(value)
    ? value
      .filter((item) => item && typeof item.query === 'string')
      .map((item) => ({
        query: item.query,
        result: item.result && typeof item.result === 'object' ? item.result : null,
        timestamp: Number.isFinite(item.timestamp) ? item.timestamp : Date.now(),
      }))
      .slice(0, MAX_HISTORY)
    : []
);

export function useSearchHistory() {
  const [history, setHistory] = useState(() => normalizeHistory(readStorageJSON(SEARCH_HISTORY_KEY, [])));

  useEffect(() => {
    writeStorageJSON(SEARCH_HISTORY_KEY, history);
  }, [history]);

  const addToHistory = useCallback((query, result) => {
    if (!query.trim()) return;

    setHistory((prev) => [
      { query, result, timestamp: Date.now() },
      ...normalizeHistory(prev).filter((item) => item.query.toLowerCase() !== query.toLowerCase()),
    ].slice(0, MAX_HISTORY));
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
  }, []);

  const removeFromHistory = useCallback((query) => {
    setHistory((prev) => normalizeHistory(prev).filter((item) => item.query.toLowerCase() !== query.toLowerCase()));
  }, []);

  return { history, addToHistory, clearHistory, removeFromHistory };
}
