import { useState, useEffect, useCallback } from 'react';

const FAVORITES_KEY = 'deadlockcoach_favorites';
const NOTES_KEY = 'deadlockcoach_notes';
const CATEGORIES_KEY = 'deadlockcoach_categories';
const PLAYER_PROFILES_KEY = 'deadlockcoach_player_profiles';

export function useFavorites() {
  const [favorites, setFavorites] = useState(() => {
    try {
      const saved = localStorage.getItem(FAVORITES_KEY);
      return saved ? JSON.parse(saved) : { heroes: [], builds: [], items: [] };
    } catch {
      return { heroes: [], builds: [], items: [] };
    }
  });

  const [notes, setNotes] = useState(() => {
    try {
      const saved = localStorage.getItem(NOTES_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [categories, setCategories] = useState(() => {
    try {
      const saved = localStorage.getItem(CATEGORIES_KEY);
      return saved ? JSON.parse(saved) : { heroes: {}, builds: {}, items: {} };
    } catch {
      return { heroes: {}, builds: {}, items: {} };
    }
  });

  const [playerProfiles, setPlayerProfiles] = useState(() => {
    try {
      const saved = localStorage.getItem(PLAYER_PROFILES_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    } catch (e) {
      console.error('Failed to save favorites:', e);
    }
  }, [favorites]);

  useEffect(() => {
    try {
      localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
    } catch (e) {
      console.error('Failed to save notes:', e);
    }
  }, [notes]);

  useEffect(() => {
    try {
      localStorage.setItem(CATEGORIES_KEY, JSON.stringify(categories));
    } catch (e) {
      console.error('Failed to save categories:', e);
    }
  }, [categories]);

  useEffect(() => {
    try {
      localStorage.setItem(PLAYER_PROFILES_KEY, JSON.stringify(playerProfiles));
    } catch (e) {
      console.error('Failed to save player profiles:', e);
    }
  }, [playerProfiles]);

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

  // Notes functionality
  const setNote = useCallback((type, id, note) => {
    setNotes(prev => ({
      ...prev,
      [type]: {
        ...prev[type],
        [id]: note
      }
    }));
  }, []);

  const getNote = useCallback((type, id) => {
    return notes[type]?.[id] || '';
  }, [notes]);

  const removeNote = useCallback((type, id) => {
    setNotes(prev => {
      const newNotes = { ...prev };
      if (newNotes[type]) {
        delete newNotes[type][id];
      }
      return newNotes;
    });
  }, []);

  // Categories functionality
  const setCategory = useCallback((type, id, category) => {
    setCategories(prev => ({
      ...prev,
      [type]: {
        ...prev[type],
        [id]: category
      }
    }));
  }, []);

  const getCategory = useCallback((type, id) => {
    return categories[type]?.[id] || null;
  }, [categories]);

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
    setPlayerProfiles(prev => {
      if (prev.some(p => p.accountId === accountId)) return prev;
      return [...prev, {
        accountId,
        playerName,
        avatarUrl,
        addedAt: new Date().toISOString()
      }];
    });
  }, []);

  const removePlayerProfile = useCallback((accountId) => {
    setPlayerProfiles(prev => prev.filter(p => p.accountId !== accountId));
  }, []);

  const isPlayerFavorite = useCallback((accountId) => {
    return playerProfiles.some(p => p.accountId === accountId);
  }, [playerProfiles]);

  const getPlayerProfiles = useCallback(() => {
    return playerProfiles;
  }, [playerProfiles]);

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
    getPlayerProfiles
  };
}
