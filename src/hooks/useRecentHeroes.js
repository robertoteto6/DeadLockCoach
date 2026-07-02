import { useState, useEffect, useCallback } from 'react';
import { readStorageJSON, writeStorageJSON } from '../utils/shared';

const RECENT_HEROES_KEY = 'deadlockcoach_recent_heroes';
const MAX_RECENT = 5;

export function useRecentHeroes() {
  const [recentHeroes, setRecentHeroes] = useState(() => {
    const saved = readStorageJSON(RECENT_HEROES_KEY, []);
    return Array.isArray(saved) ? saved : [];
  });

  useEffect(() => {
    writeStorageJSON(RECENT_HEROES_KEY, recentHeroes);
  }, [recentHeroes]);

  const addRecentHero = useCallback((hero) => {
    if (!hero || hero.id === undefined) return;
    setRecentHeroes((prev) => {
      const filtered = prev.filter((item) => item.id !== hero.id);
      return [{ ...hero }, ...filtered].slice(0, MAX_RECENT);
    });
  }, []);

  const clearRecentHeroes = useCallback(() => {
    setRecentHeroes([]);
  }, []);

  const removeRecentHero = useCallback((heroId) => {
    setRecentHeroes((prev) => prev.filter((item) => item.id !== heroId));
  }, []);

  return {
    recentHeroes,
    addRecentHero,
    clearRecentHeroes,
    removeRecentHero,
  };
}
