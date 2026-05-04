import { useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'deadlockcoach_filter_presets';

/**
 * Hook for managing filter presets
 */
export function useFilterPresets() {
  const [presets, setPresets] = useState([]);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        setPresets(JSON.parse(saved));
      } catch (e) {
        console.error('Failed to load filter presets:', e);
      }
    }
  }, []);

  const savePresets = useCallback((newPresets) => {
    setPresets(newPresets);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newPresets));
  }, []);

  const addPreset = useCallback((name, filters) => {
    const newPreset = {
      id: Date.now().toString(),
      name,
      filters,
      createdAt: new Date().toISOString(),
    };
    savePresets([...presets, newPreset]);
  }, [presets, savePresets]);

  const removePreset = useCallback((id) => {
    savePresets(presets.filter(p => p.id !== id));
  }, [presets, savePresets]);

  const applyPreset = useCallback((id) => {
    const preset = presets.find(p => p.id === id);
    return preset?.filters || null;
  }, [presets]);

  const updatePreset = useCallback((id, name, filters) => {
    savePresets(presets.map(p => 
      p.id === id ? { ...p, name, filters, updatedAt: new Date().toISOString() } : p
    ));
  }, [presets, savePresets]);

  return {
    presets,
    addPreset,
    removePreset,
    applyPreset,
    updatePreset,
  };
}

const TAGS_STORAGE_KEY = 'deadlockcoach_custom_tags';

/**
 * Hook for managing custom tags on heroes/items
 */
export function useCustomTags() {
  const [tags, setTags] = useState({});

  useEffect(() => {
    const saved = localStorage.getItem(TAGS_STORAGE_KEY);
    if (saved) {
      try {
        setTags(JSON.parse(saved));
      } catch (e) {
        console.error('Failed to load custom tags:', e);
      }
    }
  }, []);

  const saveTags = useCallback((newTags) => {
    setTags(newTags);
    localStorage.setItem(TAGS_STORAGE_KEY, JSON.stringify(newTags));
  }, []);

  const addTag = useCallback((itemId, tag) => {
    const itemTags = tags[itemId] || [];
    if (!itemTags.includes(tag)) {
      saveTags({
        ...tags,
        [itemId]: [...itemTags, tag],
      });
    }
  }, [tags, saveTags]);

  const removeTag = useCallback((itemId, tag) => {
    const itemTags = tags[itemId] || [];
    saveTags({
      ...tags,
      [itemId]: itemTags.filter(t => t !== tag),
    });
  }, [tags, saveTags]);

  const getItemTags = useCallback((itemId) => {
    return tags[itemId] || [];
  }, [tags]);

  const getAllTags = useCallback(() => {
    const allTags = new Set();
    Object.values(tags).forEach(itemTags => {
      itemTags.forEach(tag => allTags.add(tag));
    });
    return Array.from(allTags);
  }, [tags]);

  const getItemsByTag = useCallback((tag) => {
    const items = [];
    Object.entries(tags).forEach(([itemId, itemTags]) => {
      if (itemTags.includes(tag)) {
        items.push(itemId);
      }
    });
    return items;
  }, [tags]);

  return {
    tags,
    addTag,
    removeTag,
    getItemTags,
    getAllTags,
    getItemsByTag,
  };
}
