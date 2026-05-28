import { useState, useCallback } from "react";
import { readStorageJSON, writeStorageJSON } from "../utils/shared";
import { useAchievements } from "./useAchievements";

const STORAGE_KEY = "deadlockcoach_filter_presets";
const TAGS_STORAGE_KEY = "deadlockcoach_custom_tags";

const asArray = (value) => (Array.isArray(value) ? value : []);

function normalizeTags(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).map(([itemId, tags]) => [itemId, asArray(tags).filter(Boolean)])
  );
}

/**
 * Hook for managing filter presets
 */
export function useFilterPresets() {
  const [presets, setPresets] = useState(() => asArray(readStorageJSON(STORAGE_KEY, [])));

  const addPreset = useCallback(
    (name, filters) => {
      setPresets((prev) => {
        const next = [
          ...prev,
          {
            id: Date.now().toString(),
            name,
            filters,
            createdAt: new Date().toISOString(),
          },
        ];
        writeStorageJSON(STORAGE_KEY, next);
        return next;
      });
    },
    []
  );

  const removePreset = useCallback(
    (id) => {
      setPresets((prev) => {
        const next = prev.filter((p) => p.id !== id);
        writeStorageJSON(STORAGE_KEY, next);
        return next;
      });
    },
    []
  );

  const applyPreset = useCallback(
    (id) => {
      return presets.find((p) => p.id === id)?.filters || null;
    },
    [presets]
  );

  const updatePreset = useCallback(
    (id, name, filters) => {
      setPresets((prev) => {
        const next = prev.map((p) =>
          p.id === id ? { ...p, name, filters, updatedAt: new Date().toISOString() } : p
        );
        writeStorageJSON(STORAGE_KEY, next);
        return next;
      });
    },
    []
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
  const [tags, setTags] = useState(() => normalizeTags(readStorageJSON(TAGS_STORAGE_KEY, {})));
  const { trackTagCreation } = useAchievements();

  const updateTags = useCallback((updater) => {
    setTags((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      writeStorageJSON(TAGS_STORAGE_KEY, next);
      return next;
    });
  }, []);

  const addTag = useCallback(
    (itemId, tag) => {
      updateTags((prev) => {
        const itemTags = prev[itemId] || [];
        if (itemTags.includes(tag)) return prev;
        return { ...prev, [itemId]: [...itemTags, tag] };
      });
      trackTagCreation();
    },
    [updateTags, trackTagCreation]
  );

  const removeTag = useCallback(
    (itemId, tag) => {
      updateTags((prev) => {
        const itemTags = prev[itemId] || [];
        return { ...prev, [itemId]: itemTags.filter((t) => t !== tag) };
      });
    },
    [updateTags]
  );

  const getItemTags = useCallback(
    (itemId) => tags[itemId] || [],
    [tags]
  );

  const getAllTags = useCallback(() => {
    return [...new Set(Object.values(tags).flat())];
  }, [tags]);

  const getItemsByTag = useCallback(
    (tag) => {
      return Object.entries(tags)
        .filter(([, itemTags]) => itemTags.includes(tag))
        .map(([itemId]) => itemId);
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
