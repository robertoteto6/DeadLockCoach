import { useCallback } from 'react';
import { useAchievements } from './useAchievements';
import { useSharedStorageState } from './useSharedStorageState';

const FAVORITES_KEY = 'deadlockcoach_favorites';
const NOTES_KEY = 'deadlockcoach_notes';
const CATEGORIES_KEY = 'deadlockcoach_categories';
const PLAYER_PROFILES_KEY = 'deadlockcoach_player_profiles';

const defaultFavorites = { heroes: [], builds: [], items: [] };
const defaultCategories = { heroes: {}, builds: {}, items: {} };

function normalizeFavorites(value) {
  const source = value && typeof value === "object" ? value : {};
  const normalizeIds = (ids) =>
    Array.isArray(ids)
      ? [...new Set(ids.filter((id) => ["string", "number"].includes(typeof id)))]
      : [];
  return {
    heroes: normalizeIds(source.heroes),
    builds: normalizeIds(source.builds),
    items: normalizeIds(source.items),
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

export function useFavorites() {
  const [favorites, setFavorites] = useSharedStorageState(
    FAVORITES_KEY,
    defaultFavorites,
    normalizeFavorites
  );
  const [notes, setNotes] = useSharedStorageState(NOTES_KEY, {}, (value) =>
    normalizeObjectMap(value, {})
  );
  const [categories, setCategories] = useSharedStorageState(
    CATEGORIES_KEY,
    defaultCategories,
    (value) => normalizeObjectMap(value, defaultCategories)
  );
  const [playerProfiles, setPlayerProfiles] = useSharedStorageState(
    PLAYER_PROFILES_KEY,
    [],
    normalizePlayerProfiles
  );
  const { trackFavorite } = useAchievements();

  const toggleGeneric = useCallback((field, id, trackOnAdd = false) => {
    const list = favorites[field] || [];
    const wasAdded = !list.some((item) => String(item) === String(id));
    setFavorites((prev) => {
      const current = prev[field] || [];
      const exists = current.some((item) => String(item) === String(id));
      return {
        ...prev,
        [field]: exists ? current.filter((item) => String(item) !== String(id)) : [...current, id],
      };
    });
    if (trackOnAdd && wasAdded) {
      trackFavorite();
    }
  }, [setFavorites, trackFavorite, favorites]);

  const toggleHero = useCallback((heroId) => toggleGeneric("heroes", heroId, true), [toggleGeneric]);
  const toggleBuild = useCallback((buildId) => toggleGeneric("builds", buildId, true), [toggleGeneric]);
  const toggleItem = useCallback((itemId) => toggleGeneric("items", itemId, true), [toggleGeneric]);

  const isFavorite = useCallback(
    (field, id) => favorites[field]?.some((item) => String(item) === String(id)) ?? false,
    [favorites]
  );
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
  }, [setNotes]);

  const getNote = useCallback((type, id) => notes[type]?.[id] || '', [notes]);

  const removeNote = useCallback((type, id) => {
    setNotes((prev) => ({
      ...prev,
      [type]: Object.fromEntries(
        Object.entries(prev[type] || {}).filter(([k]) => k !== String(id))
      ),
    }));
  }, [setNotes]);

  // Categories functionality
  const setCategory = useCallback((type, id, category) => {
    setCategories((prev) => ({
      ...prev,
      [type]: {
        ...prev[type],
        [id]: category,
      },
    }));
  }, [setCategories]);

  const getCategory = useCallback((type, id) => categories[type]?.[id] || null, [categories]);

  const removeCategory = useCallback((type, id) => {
    setCategories((prev) => ({
      ...prev,
      [type]: Object.fromEntries(
        Object.entries(prev[type] || {}).filter(([k]) => k !== String(id))
      ),
    }));
  }, [setCategories]);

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
    const wasAdded = !playerProfiles.some(
      (profile) => String(profile.accountId) === String(accountId)
    );
    setPlayerProfiles((prev) => {
      if (prev.some((profile) => String(profile.accountId) === String(accountId))) return prev;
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
    if (wasAdded) {
      trackFavorite();
    }
  }, [setPlayerProfiles, trackFavorite, playerProfiles]);

  const removePlayerProfile = useCallback((accountId) => {
    setPlayerProfiles((prev) =>
      prev.filter((profile) => String(profile.accountId) !== String(accountId))
    );
  }, [setPlayerProfiles]);

  const isPlayerFavorite = useCallback(
    (accountId) =>
      playerProfiles.some((profile) => String(profile.accountId) === String(accountId)),
    [playerProfiles]
  );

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
