import { useState, useCallback } from "react";
import { useAchievements } from "./useAchievements";

const STORAGE_KEY = "deadlockcoach_filter_presets";
const TAGS_STORAGE_KEY = "deadlockcoach_custom_tags";

function readJsonStorage(key, fallback) {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch (e) {
    console.error(`Failed to load ${key}:`, e);
    return fallback;
  }
}

/**
 * Hook for managing filter presets
 */
export function useFilterPresets() {
  const [presets, setPresets] = useState(() => readJsonStorage(STORAGE_KEY, []));

  const savePresets = useCallback((newPresets) => {
    setPresets(newPresets);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newPresets));
    } catch (e) {
      console.error('Failed to save filter presets:', e);
    }
  }, []);

  const addPreset = useCallback(
    (name, filters) => {
      const newPreset = {
        id: Date.now().toString(),
        name,
        filters,
        createdAt: new Date().toISOString(),
      };
      savePresets([...presets, newPreset]);
    },
    [presets, savePresets]
  );

  const removePreset = useCallback(
    (id) => {
      savePresets(presets.filter((p) => p.id !== id));
    },
    [presets, savePresets]
  );

  const applyPreset = useCallback(
    (id) => {
      const preset = presets.find((p) => p.id === id);
      return preset?.filters || null;
    },
    [presets]
  );

  const updatePreset = useCallback(
    (id, name, filters) => {
      savePresets(
        presets.map((p) =>
          p.id === id ? { ...p, name, filters, updatedAt: new Date().toISOString() } : p
        )
      );
    },
    [presets, savePresets]
  );

  return {
    presets,
    addPreset,
    removePreset,
    applyPreset,
    updatePreset,
  };
}

/**
 * Hook for managing custom tags on heroes/items
 */
export function useCustomTags() {
  const [tags, setTags] = useState(() => readJsonStorage(TAGS_STORAGE_KEY, {}));
  const { trackTagCreation } = useAchievements();

  const saveTags = useCallback((newTags) => {
    setTags(newTags);
    try {
      localStorage.setItem(TAGS_STORAGE_KEY, JSON.stringify(newTags));
    } catch (e) {
      console.error('Failed to save custom tags:', e);
    }
  }, []);

  const addTag = useCallback(
    (itemId, tag) => {
      const itemTags = tags[itemId] || [];
      if (!itemTags.includes(tag)) {
        saveTags({
          ...tags,
          [itemId]: [...itemTags, tag],
        });
        trackTagCreation();
      }
    },
    [tags, saveTags, trackTagCreation]
  );

  const removeTag = useCallback(
    (itemId, tag) => {
      const itemTags = tags[itemId] || [];
      saveTags({
        ...tags,
        [itemId]: itemTags.filter((t) => t !== tag),
      });
    },
    [tags, saveTags]
  );

  const getItemTags = useCallback(
    (itemId) => {
      return tags[itemId] || [];
    },
    [tags]
  );

  const getAllTags = useCallback(() => {
    const allTags = new Set();
    Object.values(tags).forEach((itemTags) => {
      itemTags.forEach((tag) => allTags.add(tag));
    });
    return Array.from(allTags);
  }, [tags]);

  const getItemsByTag = useCallback(
    (tag) => {
      const items = [];
      Object.entries(tags).forEach(([itemId, itemTags]) => {
        if (itemTags.includes(tag)) {
          items.push(itemId);
        }
      });
      return items;
    },
    [tags]
  );

  return {
    tags,
    addTag,
    removeTag,
    getItemTags,
    getAllTags,
    getItemsByTag,
  };
}
