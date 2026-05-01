import { useState, useEffect, useCallback } from 'react';

const FAVORITES_KEY = 'deadlockcoach_favorites';

export function useFavorites() {
  const [favorites, setFavorites] = useState(() => {
    try {
      const saved = localStorage.getItem(FAVORITES_KEY);
      return saved ? JSON.parse(saved) : { heroes: [], builds: [], items: [] };
    } catch {
      return { heroes: [], builds: [], items: [] };
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    } catch (e) {
      console.error('Failed to save favorites:', e);
    }
  }, [favorites]);

  const toggleHero = useCallback((heroId) => {
    setFavorites(prev => ({
      ...prev,
      heroes: prev.heroes.includes(heroId)
        ? prev.heroes.filter(id => id !== heroId)
        : [...prev.heroes, heroId]
    }));
  }, []);

  const toggleBuild = useCallback((buildId) => {
    setFavorites(prev => ({
      ...prev,
      builds: prev.builds.includes(buildId)
        ? prev.builds.filter(id => id !== buildId)
        : [...prev.builds, buildId]
    }));
  }, []);

  const isHeroFavorite = useCallback((heroId) => {
    return favorites.heroes.includes(heroId);
  }, [favorites.heroes]);

  const isBuildFavorite = useCallback((buildId) => {
    return favorites.builds.includes(buildId);
  }, [favorites.builds]);

  const toggleItem = useCallback((itemId) => {
    setFavorites(prev => ({
      ...prev,
      items: prev.items.includes(itemId)
        ? prev.items.filter(id => id !== itemId)
        : [...prev.items, itemId]
    }));
  }, []);

  const isItemFavorite = useCallback((itemId) => {
    return favorites.items.includes(itemId);
  }, [favorites.items]);

  return {
    favorites,
    toggleHero,
    toggleBuild,
    toggleItem,
    isHeroFavorite,
    isBuildFavorite,
    isItemFavorite
  };
}
