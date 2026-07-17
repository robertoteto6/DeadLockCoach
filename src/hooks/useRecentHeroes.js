import { useCallback } from 'react';
import { useSharedStorageState } from './useSharedStorageState';

const RECENT_HEROES_KEY = 'deadlockcoach_recent_heroes';
const MAX_RECENT = 5;
const normalizeRecentHeroes = (value) =>
  Array.isArray(value)
    ? value.filter((hero) => hero && typeof hero === 'object' && hero.id !== undefined).slice(0, MAX_RECENT)
    : [];

export function useRecentHeroes() {
  const [recentHeroes, setRecentHeroes] = useSharedStorageState(
    RECENT_HEROES_KEY,
    [],
    normalizeRecentHeroes
  );

  const addRecentHero = useCallback((hero) => {
    if (!hero || hero.id === undefined) return;
    setRecentHeroes((prev) => {
      const filtered = prev.filter((item) => String(item.id) !== String(hero.id));
      return [{ ...hero }, ...filtered].slice(0, MAX_RECENT);
    });
  }, [setRecentHeroes]);

  const clearRecentHeroes = useCallback(() => {
    setRecentHeroes([]);
  }, [setRecentHeroes]);

  const removeRecentHero = useCallback((heroId) => {
    setRecentHeroes((prev) => prev.filter((item) => String(item.id) !== String(heroId)));
  }, [setRecentHeroes]);

  return {
    recentHeroes,
    addRecentHero,
    clearRecentHeroes,
    removeRecentHero,
  };
}
