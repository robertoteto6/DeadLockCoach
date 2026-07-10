import { useSyncExternalStore } from "react";
import { writeStorageJSON } from "../utils/shared";

const stores = new Map();

function readRaw(key) {
  try {
    return typeof window !== "undefined" ? window.localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function parseRaw(raw, fallback) {
  if (raw === null) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function createStore(key, fallback, normalize) {
  let rawSnapshot;
  let snapshot;
  const listeners = new Set();

  const syncFromStorage = (forcedRaw) => {
    const nextRaw = forcedRaw === undefined ? readRaw(key) : forcedRaw;
    if (snapshot !== undefined && nextRaw === rawSnapshot) return;
    rawSnapshot = nextRaw;
    snapshot = normalize(parseRaw(nextRaw, fallback));
  };

  const emit = () => listeners.forEach((listener) => listener());
  const handleStorage = (event) => {
    if (event.key !== key) return;
    syncFromStorage(event.newValue);
    emit();
  };
  if (typeof window !== "undefined") window.addEventListener("storage", handleStorage);

  return {
    getSnapshot() {
      // Refresh after the last subscriber unmounts. This also makes tests and explicit
      // localStorage clearing start from the persisted source of truth.
      if (listeners.size === 0 || snapshot === undefined) syncFromStorage();
      return snapshot;
    },
    subscribe(listener) {
      syncFromStorage();
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    set(updater) {
      syncFromStorage();
      const nextValue = normalize(typeof updater === "function" ? updater(snapshot) : updater);
      if (Object.is(nextValue, snapshot)) return snapshot;
      snapshot = nextValue;
      try {
        rawSnapshot = JSON.stringify(nextValue);
      } catch {
        rawSnapshot = undefined;
      }
      writeStorageJSON(key, nextValue);
      emit();
      return nextValue;
    },
  };
}

export function useSharedStorageState(key, fallback, normalize = (value) => value) {
  let store = stores.get(key);
  if (!store) {
    store = createStore(key, fallback, normalize);
    stores.set(key, store);
  }

  const value = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  return [value, store.set];
}
