import { useState, useEffect } from 'react';

const SEARCH_HISTORY_KEY = 'deadlock_search_history';
const MAX_HISTORY = 10;

export function useSearchHistory() {
  const [history, setHistory] = useState([]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(SEARCH_HISTORY_KEY);
      if (saved) {
        setHistory(JSON.parse(saved));
      }
    } catch (e) {
      console.error('Failed to load search history:', e);
    }
  }, []);

  const addToHistory = (query, result) => {
    if (!query.trim()) return;
    
    setHistory(prev => {
      const newHistory = [
        { query, result, timestamp: Date.now() },
        ...prev.filter(h => h.query.toLowerCase() !== query.toLowerCase())
      ].slice(0, MAX_HISTORY);
      
      try {
        localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(newHistory));
      } catch (e) {
        console.error('Failed to save search history:', e);
      }
      
      return newHistory;
    });
  };

  const clearHistory = () => {
    setHistory([]);
    try {
      localStorage.removeItem(SEARCH_HISTORY_KEY);
    } catch (e) {
      console.error('Failed to clear search history:', e);
    }
  };

  const removeFromHistory = (query) => {
    setHistory(prev => {
      const newHistory = prev.filter(h => h.query.toLowerCase() !== query.toLowerCase());
      try {
        localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(newHistory));
      } catch (e) {
        console.error('Failed to update search history:', e);
      }
      return newHistory;
    });
  };

  return { history, addToHistory, clearHistory, removeFromHistory };
}
