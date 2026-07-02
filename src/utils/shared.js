export function asArray(value) {
  if (Array.isArray(value)) return value;
  if (!value || typeof value !== "object") return [];
  for (const key of ["data", "items", "heroes", "stats", "patches", "matches", "leaderboard", "results"]) {
    if (Array.isArray(value[key])) return value[key];
  }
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

const URL_OBJECTS_TO_REVOKE = new Set();

export function downloadBlob(content, filename, mimeType = "text/csv;charset=utf-8;") {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.setAttribute("href", url);
  link.setAttribute("download", filename);
  link.style.visibility = "hidden";

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  URL_OBJECTS_TO_REVOKE.add(url);
  setTimeout(() => {
    URL_OBJECTS_TO_REVOKE.delete(url);
    URL.revokeObjectURL(url);
  }, 60000);
}

export function downloadJSON(data, filename) {
  downloadBlob(JSON.stringify(data, null, 2), filename, "application/json;charset=utf-8;");
}

export function phaseLabel(phase) {
  if (phase === "mid") return "Mitad de partida";
  if (phase === "late") return "Final de partida";
  return "Inicio de partida";
}