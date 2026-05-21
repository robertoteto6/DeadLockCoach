export function asArray(value) {
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.data)) return value.data;
  return [];
}

export function getMatchCount(entry) {
  return Number(entry?.matches ?? entry?.matches_played ?? 0);
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function formatPercent(value, digits = 1) {
  return Number.isFinite(value) ? `${value.toFixed(digits)}%` : "—";
}

export function formatCompactNumber(value) {
  return Number.isFinite(value) ? Math.round(value).toLocaleString() : "—";
}

export function readStorage(key, fallback = "") {
  if (typeof window === "undefined") return fallback;

  try {
    return window.localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

export function writeStorage(key, value) {
  if (typeof window === "undefined") return;

  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage failures
  }
}

/**
 * Read JSON value from localStorage.
 * @param {string} key
 * @param {*} fallback - default value if key missing or parse fails
 * @returns {*} parsed value
 */
export function readStorageJSON(key, fallback = null) {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw !== null ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Write JSON value to localStorage.
 * @param {string} key
 * @param {*} value - will be JSON.stringify'd
 */
export function writeStorageJSON(key, value) {
  if (typeof window === "undefined") return;
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage failures
  }
}