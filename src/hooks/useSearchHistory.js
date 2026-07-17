import { useCallback } from 'react';
import { useSharedStorageState } from './useSharedStorageState';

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
  const [history, setHistory] = useSharedStorageState(SEARCH_HISTORY_KEY, [], normalizeHistory);

  const addToHistory = useCallback((query, result) => {
    const normalizedQuery = typeof query === 'string' ? query.trim() : '';
    if (!normalizedQuery) return;

    setHistory((prev) => [
      { query: normalizedQuery, result, timestamp: Date.now() },
      ...normalizeHistory(prev).filter((item) => item.query.toLowerCase() !== normalizedQuery.toLowerCase()),
    ].slice(0, MAX_HISTORY));
  }, [setHistory]);

  const clearHistory = useCallback(() => {
    setHistory([]);
  }, [setHistory]);

  const removeFromHistory = useCallback((query) => {
    if (typeof query !== 'string') return;
    setHistory((prev) => normalizeHistory(prev).filter((item) => item.query.toLowerCase() !== query.toLowerCase()));
  }, [setHistory]);

  return { history, addToHistory, clearHistory, removeFromHistory };
}
