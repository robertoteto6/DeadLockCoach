import { useState, useEffect, useCallback } from 'react';

const RECENT_ITEMS_KEY = 'recentItems';
const MAX_RECENT_ITEMS = 5;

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

export function useRecentItems() {
  const [recentItems, setRecentItems] = useState(() => readStorage(RECENT_ITEMS_KEY, []));

  useEffect(() => {
    writeStorage(RECENT_ITEMS_KEY, recentItems);
  }, [recentItems]);

  const addRecentItem = useCallback((item) => {
    setRecentItems((prev) => {
      const filtered = prev.filter((entry) => entry.id !== item.id);
      return [item, ...filtered].slice(0, MAX_RECENT_ITEMS);
    });
  }, []);

  const removeRecentItem = useCallback((itemId) => {
    setRecentItems((prev) => prev.filter((entry) => entry.id !== itemId));
  }, []);

  return { recentItems, addRecentItem, removeRecentItem };
}
