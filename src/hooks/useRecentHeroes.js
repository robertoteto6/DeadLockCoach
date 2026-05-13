import { useState, useEffect, useCallback } from 'react';

const RECENT_HEROES_KEY = 'deadlockcoach_recent_heroes';
const MAX_RECENT = 5;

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

export function useRecentHeroes() {
  const [recentHeroes, setRecentHeroes] = useState(() => readStorage(RECENT_HEROES_KEY, []));

  useEffect(() => {
    writeStorage(RECENT_HEROES_KEY, recentHeroes);
  }, [recentHeroes]);

  const addRecentHero = useCallback((hero) => {
    setRecentHeroes((prev) => {
      const filtered = prev.filter((item) => item.id !== hero.id);
      return [hero, ...filtered].slice(0, MAX_RECENT);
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
