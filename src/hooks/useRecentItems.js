import { useState, useEffect, useCallback } from 'react';
import { readStorageJSON, writeStorageJSON } from '../utils/shared';

const RECENT_ITEMS_KEY = 'deadlockcoach_recent_items';
const MAX_RECENT_ITEMS = 5;

export function useRecentItems() {
  const [recentItems, setRecentItems] = useState(() => {
    const saved = readStorageJSON(RECENT_ITEMS_KEY, []);
    return Array.isArray(saved) ? saved : [];
  });

  useEffect(() => {
    writeStorageJSON(RECENT_ITEMS_KEY, recentItems);
  }, [recentItems]);

  const addRecentItem = useCallback((item) => {
    if (!item || item.id === undefined) return;
    setRecentItems((prev) => {
      const filtered = prev.filter((entry) => entry.id !== item.id);
      return [{ ...item }, ...filtered].slice(0, MAX_RECENT_ITEMS);
    });
  }, []);

  const removeRecentItem = useCallback((itemId) => {
    setRecentItems((prev) => prev.filter((entry) => entry.id !== itemId));
  }, []);

  return { recentItems, addRecentItem, removeRecentItem };
}
