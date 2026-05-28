import { useState, useEffect, useCallback, useRef } from 'react';
import { readStorageJSON, writeStorageJSON } from '../utils/shared';
import { useAchievements } from './useAchievements';

const FAVORITES_KEY = 'deadlockcoach_favorites';
const NOTES_KEY = 'deadlockcoach_notes';
const CATEGORIES_KEY = 'deadlockcoach_categories';
const PLAYER_PROFILES_KEY = 'deadlockcoach_player_profiles';

const defaultFavorites = { heroes: [], builds: [], items: [] };
const defaultCategories = { heroes: {}, builds: {}, items: {} };

function normalizeFavorites(value) {
  const source = value && typeof value === "object" ? value : {};
  return {
    heroes: Array.isArray(source.heroes) ? source.heroes : [],
    builds: Array.isArray(source.builds) ? source.builds : [],
    items: Array.isArray(source.items) ? source.items : [],
  };
}

function normalizeObjectMap(value, fallback) {
  const source = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  return { ...fallback, ...source };
}

function normalizePlayerProfiles(value) {
  return Array.isArray(value)
    ? value.filter((profile) => profile && typeof profile === "object" && profile.accountId)
    : [];
}

function useSyncStorage(key, state) {
  const isFirstRender = useRef(true);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    writeStorageJSON(key, state);
  }, [key, state]);
}

export function useFavorites() {
  const [favorites, setFavorites] = useState(() =>
    normalizeFavorites(readStorageJSON(FAVORITES_KEY, defaultFavorites))
  );
  const [notes, setNotes] = useState(() => normalizeObjectMap(readStorageJSON(NOTES_KEY, {}), {}));
  const [categories, setCategories] = useState(() =>
    normalizeObjectMap(readStorageJSON(CATEGORIES_KEY, defaultCategories), defaultCategories)
  );
  const [playerProfiles, setPlayerProfiles] = useState(() =>
    normalizePlayerProfiles(readStorageJSON(PLAYER_PROFILES_KEY, []))
  );
  const { trackFavorite } = useAchievements();

  useSyncStorage(FAVORITES_KEY, favorites);
  useSyncStorage(NOTES_KEY, notes);
  useSyncStorage(CATEGORIES_KEY, categories);
  useSyncStorage(PLAYER_PROFILES_KEY, playerProfiles);

  const toggleGeneric = useCallback((field, id, trackOnAdd = false) => {
    let isAdded = false;
    setFavorites((prev) => {
      const list = prev[field];
      const exists = list.includes(id);
      isAdded = !exists;
      return {
        ...prev,
        [field]: exists ? list.filter((item) => item !== id) : [...list, id],
      };
    });
    if (isAdded && trackOnAdd) {
      trackFavorite();
    }
  }, [trackFavorite]);

  const toggleHero = useCallback((heroId) => toggleGeneric("heroes", heroId, true), [toggleGeneric]);
  const toggleBuild = useCallback((buildId) => toggleGeneric("builds", buildId, true), [toggleGeneric]);
  const toggleItem = useCallback((itemId) => toggleGeneric("items", itemId, true), [toggleGeneric]);

  const isFavorite = useCallback((field, id) => favorites[field]?.includes(id) ?? false, [favorites]);
  const isHeroFavorite = useCallback((heroId) => isFavorite("heroes", heroId), [isFavorite]);
  const isBuildFavorite = useCallback((buildId) => isFavorite("builds", buildId), [isFavorite]);
  const isItemFavorite = useCallback((itemId) => isFavorite("items", itemId), [isFavorite]);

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
