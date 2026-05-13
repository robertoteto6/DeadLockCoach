import { useState, useEffect, useCallback } from 'react';

const SEARCH_HISTORY_KEY = 'deadlock_search_history';
const MAX_HISTORY = 10;

const readStorage = (key, fallback) => {
  if (typeof window === 'undefined') return fallback;

  try {
    const saved = window.localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch {
    return fallback;
  }
};

const writeStorage = (key, value) => {
  if (typeof window === 'undefined') return;

  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage failures so the app keeps working.
  }
};

export function useSearchHistory() {
  const [history, setHistory] = useState(() => readStorage(SEARCH_HISTORY_KEY, []));

  useEffect(() => {
    writeStorage(SEARCH_HISTORY_KEY, history);
  }, [history]);

  const addToHistory = useCallback((query, result) => {
    if (!query.trim()) return;

    setHistory((prev) => [
      { query, result, timestamp: Date.now() },
      ...prev.filter((item) => item.query.toLowerCase() !== query.toLowerCase()),
    ].slice(0, MAX_HISTORY));
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
  }, []);

  const removeFromHistory = useCallback((query) => {
    setHistory((prev) => prev.filter((item) => item.query.toLowerCase() !== query.toLowerCase()));
  }, []);

  return { history, addToHistory, clearHistory, removeFromHistory };
}
