import { useState, useEffect, useCallback } from 'react';

const RECENT_HEROES_KEY = 'deadlockcoach_recent_heroes';
const MAX_RECENT = 5;

export function useRecentHeroes() {
  const [recentHeroes, setRecentHeroes] = useState(() => {
    try {
      const saved = localStorage.getItem(RECENT_HEROES_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(RECENT_HEROES_KEY, JSON.stringify(recentHeroes));
    } catch (e) {
      console.error('Failed to save recent heroes:', e);
    }
  }, [recentHeroes]);

  const addRecentHero = useCallback((hero) => {
    setRecentHeroes(prev => {
      // Remove if already exists
      const filtered = prev.filter(h => h.id !== hero.id);
      // Add to beginning and limit to MAX_RECENT
      return [hero, ...filtered].slice(0, MAX_RECENT);
    });
  }, []);

  const clearRecentHeroes = useCallback(() => {
    setRecentHeroes([]);
  }, []);

  const removeRecentHero = useCallback((heroId) => {
    setRecentHeroes(prev => prev.filter(h => h.id !== heroId));
  }, []);

  return {
    recentHeroes,
    addRecentHero,
    clearRecentHeroes,
    removeRecentHero
  };
}
