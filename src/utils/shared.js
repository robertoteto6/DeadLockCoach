import { compareNames, formatNumber, t } from "../i18n";

const ARRAY_WRAPPER_KEYS = [
  "data",
  "items",
  "heroes",
  "stats",
  "patches",
  "matches",
  "leaderboard",
  "results",
];

/**
 * Normalize API payloads that wrap lists or use id-keyed maps into a plain array.
 * @param {*} value
 * @returns {Array}
 */
export function asArray(value) {
  if (Array.isArray(value)) return value;
  if (!value || typeof value !== "object") return [];

  for (const key of ARRAY_WRAPPER_KEYS) {
    if (Array.isArray(value[key])) return value[key];
  }

  // Id/name-keyed entity maps (e.g. { "1": { id: 1, name: "Haze" }, ... })
  const values = Object.values(value);
  if (
    values.length > 0 &&
    values.every(
      (entry) =>
        entry &&
        typeof entry === "object" &&
        !Array.isArray(entry) &&
        ("id" in entry || "name" in entry || "hero_id" in entry || "item_id" in entry)
    )
  ) {
    return values;
  }

  return [];
}

/**
 * Normalize heroes/items payloads into a list of named entities, sorted by name.
 * @param {*} value
 * @returns {Array}
 */
export function asNamedEntityList(value) {
  return asArray(value)
    .filter((entry) => entry && entry.name && entry.id != null)
    .filter((entry) => entry.disabled !== true && entry.in_development !== true)
    .sort((a, b) => compareNames(a.name, b.name));
}

/**
 * Build an id → entity map from an API list/map payload.
 * @param {*} value
 * @param {string} [idKey="id"]
 * @returns {Record<string|number, object>}
 */
export function asIdMap(value, idKey = "id") {
  const map = {};
  asArray(value).forEach((entry) => {
    if (entry && entry[idKey] != null) map[entry[idKey]] = entry;
  });
  return map;
}

export function getMatchCount(entry) {
  return Number(entry?.matches ?? entry?.matches_played ?? 0);
}

export const ITEM_CATEGORY_IDS = {
  weapon: "weapon",
  vitality: "vitality",
  spirit: "spirit",
  0: "weapon",
  1: "vitality",
  2: "spirit",
};

export const ITEM_CATEGORY_LABELS = {
  get weapon() {
    return t("items.categories.weapon");
  },
  get vitality() {
    return t("items.categories.vitality");
  },
  get spirit() {
    return t("items.categories.spirit");
  },
};

/**
 * Normalize an item's slot category, which may arrive as a string
 * ("weapon" | "vitality" | "spirit") or a number (0 | 1 | 2).
 * @param {object|null|undefined} item
 * @returns {"weapon"|"vitality"|"spirit"}
 */
export function getItemCategory(item) {
  const slot = item?.item_slot_type;
  return ITEM_CATEGORY_IDS[slot] || "spirit";
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function formatPercent(value, digits = 1) {
  return Number.isFinite(value) ? `${value.toFixed(digits)}%` : "—";
}

export function formatCompactNumber(value) {
  return Number.isFinite(value) ? formatNumber(Math.round(value)) : "—";
}

/**
 * Normalize an epoch timestamp that may be in seconds or milliseconds.
 * @param {number|string} value
 * @returns {number}
 */
export function normalizeTimestamp(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return num > 1e12 ? num : num * 1000;
}

/**
 * Convert an API timestamp (seconds or ms) to a Date.
 * @param {number|string} value
 * @returns {Date|null}
 */
export function timestampToDate(value) {
  const ms = normalizeTimestamp(value);
  return ms > 0 ? new Date(ms) : null;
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

/**
 * Read JSON from the canonical key, migrating a legacy key once if present.
 * Keeps user preferences when storage keys are renamed/prefixed.
 * @param {string} key - preferred key (usually `deadlockcoach_*`)
 * @param {string|string[]} legacyKeys - previous key(s) to migrate from
 * @param {*} fallback
 * @returns {*}
 */
export function readStorageJSONMigrated(key, legacyKeys = [], fallback = null) {
  const primary = readStorageJSON(key, null);
  if (primary !== null && primary !== undefined) return primary;

  const candidates = Array.isArray(legacyKeys) ? legacyKeys : [legacyKeys];
  for (const legacyKey of candidates) {
    if (!legacyKey || legacyKey === key) continue;
    const legacyValue = readStorageJSON(legacyKey, null);
    if (legacyValue !== null && legacyValue !== undefined) {
      writeStorageJSON(key, legacyValue);
      try {
        if (typeof window !== "undefined") window.localStorage.removeItem(legacyKey);
      } catch {
        /* ignore */
      }
      return legacyValue;
    }
  }

  return fallback;
}

/**
 * Sanitize a value for CSV output: quotes embedded quotes and prefixes with '
 * when the value starts with a formula token to prevent spreadsheet injection.
 * @param {*} value
 * @returns {string}
 */
export function csvCell(value) {
  const stringValue = String(value ?? "");
  const sanitized = /^[=+\-@]/.test(stringValue) ? `'${stringValue}` : stringValue;
  return `"${sanitized.replace(/"/g, '""')}"`;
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

/**
 * Map an elapsed match time (seconds) to a game phase.
 * Single source of truth for the early/mid/late thresholds.
 * @param {number} elapsedSeconds
 * @returns {"early"|"mid"|"late"}
 */
export function getGamePhaseFromElapsed(elapsedSeconds) {
  if (elapsedSeconds < 300) return "early";
  if (elapsedSeconds < 900) return "mid";
  return "late";
}

/**
 * Prefer wall-clock elapsed time from startTime; fall back to a frozen duration snapshot.
 * @param {object|null|undefined} matchData
 * @returns {number}
 */
export function getMatchElapsedSeconds(matchData) {
  const startTime = Number(matchData?.startTime ?? matchData?.start_time);
  if (Number.isFinite(startTime) && startTime > 1e9) {
    return Math.max(0, Math.floor(Date.now() / 1000 - startTime));
  }
  return Math.max(
    0,
    Number(matchData?.duration ?? matchData?.duration_s ?? matchData?.duration_seconds) || 0
  );
}

export function phaseLabel(phase) {
  if (phase === "mid") return t("phases.mid");
  if (phase === "late") return t("phases.late");
  return t("phases.early");
}

/**
 * Normalize Deadlock team identifiers from API payloads.
 * @param {*} team
 * @returns {"amber"|"sapphire"|null}
 */
export function normalizeTeam(team) {
  if (
    team === "amber" ||
    team === 0 ||
    team === "0" ||
    team === 2 ||
    team === "2" ||
    team === "Team0"
  ) {
    return "amber";
  }
  if (
    team === "sapphire" ||
    team === 1 ||
    team === "1" ||
    team === 3 ||
    team === "3" ||
    team === "Team1"
  ) {
    return "sapphire";
  }
  return null;
}

/**
 * Resolve a player's team from common API field shapes.
 * @param {object|null|undefined} player
 * @returns {"amber"|"sapphire"|null}
 */
export function resolvePlayerTeam(player) {
  if (!player || typeof player !== "object") return null;
  return (
    normalizeTeam(player.team) ??
    normalizeTeam(player.team_parsed) ??
    normalizeTeam(player.team_id) ??
    null
  );
}

export function isAmberPlayer(player) {
  return resolvePlayerTeam(player) === "amber";
}

/**
 * Resolve whether the local player won a match-history row.
 * Prefers explicit won flags, then compares team vs winning team.
 * @param {object|null|undefined} match
 * @returns {boolean|null}
 */
export function isPlayerMatchWin(match) {
  if (!match || typeof match !== "object") return null;

  if (typeof match.won === "boolean") return match.won;
  if (typeof match.player_won === "boolean") return match.player_won;
  if (typeof match.win === "boolean") return match.win;

  const outcome = match.match_outcome ?? match.outcome;
  if (typeof outcome === "string") {
    const lower = outcome.toLowerCase();
    if (["win", "won", "victory", "victoria"].includes(lower)) return true;
    if (["loss", "lost", "defeat", "derrota"].includes(lower)) return false;
  }

  const team = match.player_team ?? match.team;
  const result = match.match_result ?? match.winning_team ?? match.winner;
  if (team == null || result === null || result === undefined || result === "") return null;

  const normalizedTeam = normalizeTeam(team);
  const normalizedResult = normalizeTeam(result);
  if (normalizedTeam && normalizedResult) return normalizedTeam === normalizedResult;

  return String(team) === String(result);
}

export function isSapphirePlayer(player) {
  return resolvePlayerTeam(player) === "sapphire";
}

/**
 * Format match duration as m:ss (or h:mm:ss when over an hour).
 * @param {number|string|null|undefined} seconds
 * @returns {string}
 */
export function formatDuration(seconds) {
  if (seconds === null || seconds === undefined || seconds === "") return "—";
  const totalSeconds = Math.max(0, Math.floor(Number(seconds) || 0));
  const hours = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}:${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  }
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

/**
 * @returns {boolean}
 */
export function prefersReducedMotion() {
  try {
    return (
      typeof window !== "undefined" &&
      (window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
        document.documentElement.classList.contains("reduce-motion"))
    );
  } catch {
    return false;
  }
}

/**
 * Smooth scroll helper that falls back to instant when reduced motion is preferred.
 * @param {ScrollToOptions & { top?: number, left?: number }} [options]
 */
export function scrollToPosition(options = {}) {
  if (typeof window === "undefined") return;
  const { top = 0, left = 0, behavior } = options;
  const resolvedBehavior =
    behavior || (prefersReducedMotion() ? "auto" : "smooth");
  window.scrollTo({ top, left, behavior: resolvedBehavior });
}