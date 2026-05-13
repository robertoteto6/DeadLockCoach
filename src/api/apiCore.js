// ── Deadlock API Core ──
// Shared fetch infrastructure: caching, deduplication, retry, offline fallback.

import { ApiError } from "./ApiError";

export const API_BASE = "https://api.deadlock-api.com";
export const ASSETS_BASE = "https://assets.deadlock-api.com";

const CACHE_KEY_PREFIX = "deadlockcoach_cache_";
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes
const URL_REGISTRY_KEY = "deadlockcoach_cache_registry";

const hasStorage = typeof window !== "undefined" && window.localStorage;

let _apiVersion = null;
let _versionFetchPromise = null;

export async function getApiVersion() {
  if (_apiVersion) return _apiVersion;
  if (_versionFetchPromise) return _versionFetchPromise;

  _versionFetchPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE}/v1/info`, { headers: { Accept: "application/json" } });
      if (res.ok) {
        const info = await res.json();
        _apiVersion = info?.version || info?.patch || "unknown";
        return _apiVersion;
      }
    } catch {
      /* ignore */
    }
    _apiVersion = "unknown";
    return _apiVersion;
  })();

  return _versionFetchPromise;
}

export function setApiVersion(version) {
  _apiVersion = version;
}

function simpleHash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(31, h) + str.charCodeAt(i);
    h = h | 0;
  }
  return (h >>> 0).toString(16);
}

export function getCacheKey(url) {
  const ver = _apiVersion || "unknown";
  return CACHE_KEY_PREFIX + ver + "_" + simpleHash(url);
}

export function getCachedData(key) {
  if (!hasStorage) return null;
  try {
    const cached = localStorage.getItem(key);
    if (!cached) return null;

    const entry = JSON.parse(cached);
    if (Date.now() - entry.timestamp < CACHE_TTL) {
      return entry.data;
    }

    localStorage.removeItem(key);
    _removeRegistryEntry(key);
    return null;
  } catch (e) {
    console.error("Failed to read from cache:", e);
    return null;
  }
}

function setCachedData(key, data, url) {
  if (!hasStorage) return;
  try {
    const entry = { data, timestamp: Date.now() };
    localStorage.setItem(key, JSON.stringify(entry));
    if (url) _registerUrlMapping(url, key);
  } catch (e) {
    console.error("Failed to write to cache:", e);
    try {
      clearExpiredCache();
      localStorage.setItem(key, JSON.stringify({ data, timestamp: Date.now() }));
      if (url) _registerUrlMapping(url, key);
    } catch (e2) {
      console.error("Failed to write to cache after cleanup:", e2);
    }
  }
}

function _registerUrlMapping(url, cacheKey) {
  if (!hasStorage) return;
  try {
    const registry = JSON.parse(localStorage.getItem(URL_REGISTRY_KEY) || "{}");
    registry[cacheKey] = { url, timestamp: Date.now() };
    localStorage.setItem(URL_REGISTRY_KEY, JSON.stringify(registry));
  } catch {
    /* ignore */
  }
}

function _removeRegistryEntry(cacheKey) {
  if (!hasStorage) return;
  try {
    const registry = JSON.parse(localStorage.getItem(URL_REGISTRY_KEY) || "{}");
    delete registry[cacheKey];
    localStorage.setItem(URL_REGISTRY_KEY, JSON.stringify(registry));
  } catch {
    /* ignore */
  }
}

function clearExpiredCache() {
  if (!hasStorage) return;
  try {
    const keys = Object.keys(localStorage);
    keys.forEach((key) => {
      if (key.startsWith(CACHE_KEY_PREFIX)) {
        try {
          const cached = localStorage.getItem(key);
          if (cached) {
            const entry = JSON.parse(cached);
            if (Date.now() - entry.timestamp >= CACHE_TTL) {
              localStorage.removeItem(key);
              _removeRegistryEntry(key);
            }
          }
        } catch {
          localStorage.removeItem(key);
          _removeRegistryEntry(key);
        }
      }
    });
  } catch (e) {
    console.error("Failed to clear expired cache:", e);
  }
}

export function getCacheTimestamp(url) {
  if (!hasStorage) return null;
  try {
    const cached = localStorage.getItem(getCacheKey(url));
    if (!cached) return null;
    const entry = JSON.parse(cached);
    return entry?.timestamp || null;
  } catch {
    return null;
  }
}

export function isOnline() {
  return typeof navigator !== "undefined" ? navigator.onLine : false;
}

export function getAllCachedData() {
  if (!hasStorage) return {};
  try {
    const cachedData = {};
    const registry = JSON.parse(localStorage.getItem(URL_REGISTRY_KEY) || "{}");
    const keys = Object.keys(localStorage);
    keys.forEach((key) => {
      if (key.startsWith(CACHE_KEY_PREFIX)) {
        try {
          const cached = localStorage.getItem(key);
          if (cached) {
            const entry = JSON.parse(cached);
            const urlKey = registry[key]?.url || key.replace(CACHE_KEY_PREFIX, "");
            cachedData[urlKey] = entry.data;
          }
        } catch {
          /* skip */
        }
      }
    });
    return cachedData;
  } catch (e) {
    console.error("Failed to get all cached data:", e);
    return {};
  }
}

export function invalidateCache(matchPattern) {
  if (!hasStorage) return 0;
  let count = 0;
  try {
    const registry = JSON.parse(localStorage.getItem(URL_REGISTRY_KEY) || "{}");
    const toRemove = [];
    Object.entries(registry).forEach(([cacheKey, { url }]) => {
      if (url.includes(matchPattern)) {
        toRemove.push(cacheKey);
      }
    });
    toRemove.forEach((cacheKey) => {
      localStorage.removeItem(cacheKey);
      delete registry[cacheKey];
      count++;
    });
    localStorage.setItem(URL_REGISTRY_KEY, JSON.stringify(registry));
  } catch (e) {
    console.error("Failed to invalidate cache:", e);
  }
  return count;
}

export function clearAllCache() {
  if (!hasStorage) return;
  try {
    const keys = Object.keys(localStorage);
    keys.forEach((key) => {
      if (key.startsWith(CACHE_KEY_PREFIX)) {
        localStorage.removeItem(key);
      }
    });
    localStorage.removeItem(URL_REGISTRY_KEY);
  } catch (e) {
    console.error("Failed to clear cache:", e);
  }
}

const pendingRequests = new Map();

export async function apiFetch(url, options = {}, retryCount = 0) {
  const MAX_RETRIES = 3;
  const RETRY_DELAY_BASE = 1000;

  const { skipCache, ...fetchOptions } = options;
  const cacheKey = getCacheKey(url);

  if (!skipCache) {
    const cached = getCachedData(cacheKey);
    if (cached) return cached;
  }

  if (!skipCache && pendingRequests.has(url)) {
    return pendingRequests.get(url);
  }

  const requestPromise = (async () => {
    try {
      const response = await fetch(url, {
        ...fetchOptions,
        headers: {
          Accept: "application/json",
          ...fetchOptions.headers,
        },
      });

      if (!response.ok) {
        if ((response.status >= 500 || response.status === 429) && retryCount < MAX_RETRIES) {
          const delay = RETRY_DELAY_BASE * Math.pow(2, retryCount);
          console.warn(`Retry ${retryCount + 1}/${MAX_RETRIES} for ${url} after ${delay}ms`);
          await new Promise((resolve) => setTimeout(resolve, delay));
          return apiFetch(url, options, retryCount + 1);
        }

        let errorMessage = "Error al conectar con la API";

        if (response.status === 404) {
          errorMessage = "Recurso no encontrado";
        } else if (response.status === 429) {
          errorMessage = "Demasiadas solicitudes. Por favor, espera unos minutos.";
        } else if (response.status === 500) {
          errorMessage = "Error del servidor. Inténtalo de nuevo más tarde.";
        } else if (response.status >= 400 && response.status < 500) {
          errorMessage = `Error de solicitud (${response.status})`;
        } else {
          errorMessage = `Error: ${response.status} ${response.statusText}`;
        }

        throw new ApiError(errorMessage, { status: response.status, url });
      }

      const data = await response.json();
      if (!skipCache) {
        setCachedData(cacheKey, data, url);
      }
      return data;
    } catch (error) {
      if (error.name === "AbortError") {
        throw error;
      }

      console.error(`Failed to fetch ${url}:`, error);

      if (
        error.name === "TypeError" &&
        (error.message === "Failed to fetch" || !navigator.onLine)
      ) {
        if (!skipCache) {
          try {
            const fallbackCached = localStorage.getItem(cacheKey);
            if (fallbackCached) {
              const entry = JSON.parse(fallbackCached);
              console.warn("Returning cached data in offline mode");
              return { ...entry.data, _offline: true, _cached: true };
            }
          } catch {
            // Ignore cache read errors
          }
        }
        throw new ApiError("No hay conexión a internet. Por favor, verifica tu conexión.", {
          offline: true,
          url,
          cause: error,
        });
      }

      throw new ApiError("Error al conectar con la API. Por favor, inténtalo de nuevo más tarde.", {
        url,
        cause: error,
      });
    }
  })();

  if (!skipCache) {
    pendingRequests.set(url, requestPromise);
    requestPromise
      .finally(() => {
        pendingRequests.delete(url);
      })
      .catch(() => {});
  }

  return requestPromise;
}
