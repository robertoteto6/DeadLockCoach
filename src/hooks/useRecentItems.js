import { useState, useEffect } from 'react';

const RECENT_ITEMS_KEY = 'recentItems';
const MAX_RECENT_ITEMS = 5;

export function useRecentItems() {
  const [recentItems, setRecentItems] = useState([]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(RECENT_ITEMS_KEY);
      if (saved) {
        setRecentItems(JSON.parse(saved));
      }
    } catch (e) {
      console.error('Failed to load recent items:', e);
    }
  }, []);

  const addRecentItem = (item) => {
    setRecentItems(prev => {
      const filtered = prev.filter(i => i.id !== item.id);
      const updated = [item, ...filtered].slice(0, MAX_RECENT_ITEMS);
      
      try {
        localStorage.setItem(RECENT_ITEMS_KEY, JSON.stringify(updated));
      } catch (e) {
        console.error('Failed to save recent items:', e);
      }
      
      return updated;
    });
  };

  const removeRecentItem = (itemId) => {
    setRecentItems(prev => {
      const updated = prev.filter(i => i.id !== itemId);
      
      try {
        localStorage.setItem(RECENT_ITEMS_KEY, JSON.stringify(updated));
      } catch (e) {
        console.error('Failed to save recent items:', e);
      }
      
      return updated;
    });
  };

  return { recentItems, addRecentItem, removeRecentItem };
}
