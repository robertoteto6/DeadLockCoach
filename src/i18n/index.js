const STORAGE_KEY = "deadlockcoach_locale";
export const LOCALES = ["es", "en"];
export const DEFAULT_LOCALE = "es";

const listeners = new Set();
let currentLocale = null;

function readSavedLocale() {
  try {
    if (typeof window === "undefined") return null;
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return LOCALES.includes(saved) ? saved : null;
  } catch {
    return null;
  }
}

function detectBrowserLocale() {
  try {
    const language = typeof navigator !== "undefined" ? navigator.language || "" : "";
    const normalized = language.toLowerCase();
    if (normalized.startsWith("en")) return "en";
    if (normalized.startsWith("es")) return "es";
  } catch {
    /* ignore */
  }
  return DEFAULT_LOCALE;
}

export function detectLocale() {
  return readSavedLocale() || detectBrowserLocale();
}

export function getLocale() {
  if (!currentLocale) currentLocale = detectLocale();
  return currentLocale;
}

export function getDateLocale() {
  return getLocale() === "en" ? "en-US" : "es-ES";
}

export function isLocale(value) {
  return LOCALES.includes(value);
}

function notify(locale) {
  listeners.forEach((listener) => {
    try {
      listener(locale);
    } catch {
      /* ignore subscriber errors */
    }
  });
}

export function subscribeLocale(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setLocale(nextLocale) {
  if (!isLocale(nextLocale) || nextLocale === getLocale()) return getLocale();
  currentLocale = nextLocale;
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, nextLocale);
    }
  } catch {
    /* ignore quota / private mode */
  }
  if (typeof document !== "undefined") {
    document.documentElement.lang = nextLocale;
  }
  notify(nextLocale);
  return nextLocale;
}

function lookup(dictionary, key) {
  if (!dictionary || !key) return undefined;
  return key.split(".").reduce((acc, part) => {
    if (acc == null || typeof acc !== "object") return undefined;
    return acc[part];
  }, dictionary);
}

function interpolate(template, vars) {
  if (typeof template !== "string" || !vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name) =>
    Object.hasOwn(vars, name) && vars[name] != null ? String(vars[name]) : match
  );
}

let dictionaries = { es: {}, en: {} };

export function registerDictionaries(next) {
  dictionaries = { ...dictionaries, ...next };
}

export function t(key, vars, locale = getLocale()) {
  const active = isLocale(locale) ? locale : getLocale();
  const value =
    lookup(dictionaries[active], key) ??
    lookup(dictionaries.es, key) ??
    lookup(dictionaries.en, key);
  if (value == null) return key;
  if (typeof value === "string") return interpolate(value, vars);
  return value;
}

export function hasMessage(key, locale = getLocale()) {
  const active = isLocale(locale) ? locale : getLocale();
  return (
    lookup(dictionaries[active], key) != null ||
    lookup(dictionaries.es, key) != null ||
    lookup(dictionaries.en, key) != null
  );
}

export function formatDate(value, options) {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(getDateLocale(), options);
}

export function formatTime(value, options) {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleTimeString(getDateLocale(), options);
}

export function formatNumber(value, options) {
  if (!Number.isFinite(Number(value))) return "—";
  return Number(value).toLocaleString(getDateLocale(), options);
}

export function formatRelativeTime(timestamp, now = Date.now()) {
  const seconds = Math.max(0, Math.floor((now - Number(timestamp)) / 1000));
  if (seconds < 60) return t("time.secondsAgo", { count: seconds });
  if (seconds < 3600) return t("time.minutesAgo", { count: Math.floor(seconds / 60) });
  return t("time.hoursAgo", { count: Math.floor(seconds / 3600) });
}

export function compareNames(a, b) {
  return String(a).localeCompare(String(b), getDateLocale(), { sensitivity: "base" });
}

export { STORAGE_KEY as LOCALE_STORAGE_KEY };

// Side-effect import lives in register.js / I18nProvider / test setup so this
// module stays cycle-free and can be used from utils and the API layer.
