import { useCallback } from 'react';
import { useSharedStorageState } from './useSharedStorageState';

const RECENT_ITEMS_KEY = 'deadlockcoach_recent_items';
const MAX_RECENT_ITEMS = 5;
const normalizeRecentItems = (value) =>
  Array.isArray(value)
    ? value.filter((item) => item && typeof item === 'object' && item.id !== undefined).slice(0, MAX_RECENT_ITEMS)
    : [];

export function useRecentItems() {
  const [recentItems, setRecentItems] = useSharedStorageState(
    RECENT_ITEMS_KEY,
    [],
    normalizeRecentItems
  );

  const addRecentItem = useCallback((item) => {
    if (!item || item.id === undefined) return;
    setRecentItems((prev) => {
      const filtered = prev.filter((entry) => String(entry.id) !== String(item.id));
      return [{ ...item }, ...filtered].slice(0, MAX_RECENT_ITEMS);
    });
  }, [setRecentItems]);

  const removeRecentItem = useCallback((itemId) => {
    setRecentItems((prev) => prev.filter((entry) => String(entry.id) !== String(itemId)));
  }, [setRecentItems]);

  return { recentItems, addRecentItem, removeRecentItem };
}
