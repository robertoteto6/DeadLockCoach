import { useState, useEffect, useCallback } from 'react';
import { useAchievements } from './useAchievements';

const FAVORITES_KEY = 'deadlockcoach_favorites';
const NOTES_KEY = 'deadlockcoach_notes';
const CATEGORIES_KEY = 'deadlockcoach_categories';
const PLAYER_PROFILES_KEY = 'deadlockcoach_player_profiles';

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

const defaultFavorites = { heroes: [], builds: [], items: [] };
const defaultCategories = { heroes: {}, builds: {}, items: {} };

export function useFavorites() {
  const [favorites, setFavorites] = useState(() => readStorage(FAVORITES_KEY, defaultFavorites));
  const [notes, setNotes] = useState(() => readStorage(NOTES_KEY, {}));
  const [categories, setCategories] = useState(() => readStorage(CATEGORIES_KEY, defaultCategories));
  const [playerProfiles, setPlayerProfiles] = useState(() => readStorage(PLAYER_PROFILES_KEY, []));
  const { trackFavorite } = useAchievements();

  useEffect(() => {
    writeStorage(FAVORITES_KEY, favorites);
  }, [favorites]);

  useEffect(() => {
    writeStorage(NOTES_KEY, notes);
  }, [notes]);

  useEffect(() => {
    writeStorage(CATEGORIES_KEY, categories);
  }, [categories]);

  useEffect(() => {
    writeStorage(PLAYER_PROFILES_KEY, playerProfiles);
  }, [playerProfiles]);

  const toggleHero = useCallback((heroId) => {
    let isAdded = false;
    setFavorites((prev) => {
      const exists = prev.heroes.includes(heroId);
      isAdded = !exists;
      return {
        ...prev,
        heroes: exists ? prev.heroes.filter((id) => id !== heroId) : [...prev.heroes, heroId],
      };
    });
    if (isAdded) {
      trackFavorite();
    }
  }, [trackFavorite]);

  const toggleBuild = useCallback((buildId) => {
    let isAdded = false;
    setFavorites((prev) => {
      const exists = prev.builds.includes(buildId);
      isAdded = !exists;
      return {
        ...prev,
        builds: exists ? prev.builds.filter((id) => id !== buildId) : [...prev.builds, buildId],
      };
    });
    if (isAdded) {
      trackFavorite();
    }
  }, [trackFavorite]);

  const isHeroFavorite = useCallback((heroId) => favorites.heroes.includes(heroId), [favorites.heroes]);

  const isBuildFavorite = useCallback((buildId) => {
    return favorites.builds.includes(buildId);
  }, [favorites.builds]);

  const toggleItem = useCallback((itemId) => {
    let isAdded = false;
    setFavorites((prev) => {
      const exists = prev.items.includes(itemId);
      isAdded = !exists;
      return {
        ...prev,
        items: exists ? prev.items.filter((id) => id !== itemId) : [...prev.items, itemId],
      };
    });
    if (isAdded) {
      trackFavorite();
    }
  }, [trackFavorite]);

  const isItemFavorite = useCallback((itemId) => favorites.items.includes(itemId), [favorites.items]);

  // Notes functionality
  const setNote = useCallback((type, id, note) => {
    setNotes((prev) => ({
      ...prev,
      [type]: {
        ...prev[type],
        [id]: note,
      },
    }));
  }, []);

  const getNote = useCallback((type, id) => notes[type]?.[id] || '', [notes]);

  const removeNote = useCallback((type, id) => {
    setNotes((prev) => {
      const nextNotes = { ...prev };
      if (nextNotes[type]) {
        delete nextNotes[type][id];
      }
      return nextNotes;
    });
  }, []);

  // Categories functionality
  const setCategory = useCallback((type, id, category) => {
    setCategories((prev) => ({
      ...prev,
      [type]: {
        ...prev[type],
        [id]: category,
      },
    }));
  }, []);

  const getCategory = useCallback((type, id) => categories[type]?.[id] || null, [categories]);

  const removeCategory = useCallback((type, id) => {
    setCategories(prev => {
      const newCategories = { ...prev };
      if (newCategories[type]) {
        delete newCategories[type][id];
      }
      return newCategories;
    });
  }, []);

  const getAllCategories = useCallback((type) => {
    const cats = new Set();
    Object.values(categories[type] || {}).forEach(cat => {
      if (cat) cats.add(cat);
    });
    return Array.from(cats);
  }, [categories]);

  const getFavoritesByCategory = useCallback((type, category) => {
    return (favorites[type] || []).filter(id => categories[type]?.[id] === category);
  }, [favorites, categories]);

  // Player profiles functionality
  const addPlayerProfile = useCallback((accountId, playerName, avatarUrl) => {
    let isAdded = false;
    setPlayerProfiles((prev) => {
      if (prev.some((profile) => profile.accountId === accountId)) return prev;
      isAdded = true;
      return [
        ...prev,
        {
          accountId,
          playerName,
          avatarUrl,
          addedAt: new Date().toISOString(),
        },
      ];
    });
    if (isAdded) {
      trackFavorite();
    }
  }, [trackFavorite]);

  const removePlayerProfile = useCallback((accountId) => {
    setPlayerProfiles((prev) => prev.filter((profile) => profile.accountId !== accountId));
  }, []);

  const isPlayerFavorite = useCallback((accountId) => playerProfiles.some((profile) => profile.accountId === accountId), [playerProfiles]);

  const getPlayerProfiles = useCallback(() => playerProfiles, [playerProfiles]);

  return {
    favorites,
    toggleHero,
    toggleBuild,
    toggleItem,
    isHeroFavorite,
    isBuildFavorite,
    isItemFavorite,
    // Notes
    notes,
    setNote,
    getNote,
    removeNote,
    // Categories
    categories,
    setCategory,
    getCategory,
    removeCategory,
    getAllCategories,
    getFavoritesByCategory,
    // Player profiles
    playerProfiles,
    addPlayerProfile,
    removePlayerProfile,
    isPlayerFavorite,
    getPlayerProfiles,
  };
}
