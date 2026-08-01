import { API_DEFAULTS } from "./config";

export type CacheMeta = {
  cacheKey: string;
  endpointKey?: string;
  fetchedAt: number;
  ttlMs: number;
  tags: string[];
  fromCache: boolean;
  stale: boolean;
};

export type CachedPayload<T> = {
  data: T;
  timestamp: number;
  ttlMs: number;
  endpointKey?: string;
  tags?: string[];
};

type RegistryEntry = {
  url: string;
  timestamp: number;
  endpointKey?: string;
  tags: string[];
};

export const CACHE_KEY_PREFIX = "deadlockcoach_cache_";
const URL_REGISTRY_KEY = "deadlockcoach_cache_registry";

export const CACHE_EVENT_NAME = "deadlockcoach:cache-update";

let cacheNamespace = "unknown";

function notifyCacheChanged() {
  if (typeof window === "undefined" || typeof window.dispatchEvent !== "function") return;
  try {
    window.dispatchEvent(new CustomEvent(CACHE_EVENT_NAME));
  } catch {
    /* ignore event dispatch failures */
  }
}

function getStorage(): Storage | null {
  try {
    if (typeof window !== "undefined" && window.localStorage) return window.localStorage;
    if (typeof globalThis.localStorage !== "undefined") return globalThis.localStorage;
  } catch {
    return null;
  }
  return null;
}

export function setCacheNamespace(namespace: string) {
  cacheNamespace = namespace || "unknown";
}

export function simpleHash(str: string) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(31, h) + str.charCodeAt(i);
    h |= 0;
  }
  return (h >>> 0).toString(16);
}

export function getCacheKey(url: string) {
  return `${CACHE_KEY_PREFIX}${cacheNamespace}_${simpleHash(url)}`;
}

function readRegistry(): Record<string, RegistryEntry> {
  const storage = getStorage();
  if (!storage) return {};

  try {
    const registry = JSON.parse(storage.getItem(URL_REGISTRY_KEY) || "{}");
    if (!registry || typeof registry !== "object" || Array.isArray(registry)) return {};

    return Object.fromEntries(
      Object.entries(registry).filter(([, entry]) => {
        if (!entry || typeof entry !== "object" || Array.isArray(entry)) return false;
        const candidate = entry as Partial<RegistryEntry>;
        return (
          typeof candidate.url === "string" &&
          Number.isFinite(candidate.timestamp) &&
          Array.isArray(candidate.tags) &&
          candidate.tags.every((tag) => typeof tag === "string") &&
          (candidate.endpointKey === undefined || typeof candidate.endpointKey === "string")
        );
      })
    ) as Record<string, RegistryEntry>;
  } catch {
    return {};
  }
}

function writeRegistry(registry: Record<string, RegistryEntry>) {
  const storage = getStorage();
  if (!storage) return;

  try {
    storage.setItem(URL_REGISTRY_KEY, JSON.stringify(registry));
  } catch {
    /* ignore registry write failures */
  }
}

function removeRegistryEntry(cacheKey: string) {
  const registry = readRegistry();
  delete registry[cacheKey];
  writeRegistry(registry);
}

export function readCache<T>(
  cacheKey: string,
  { allowStale = false }: { allowStale?: boolean } = {}
): { data: T; meta: CacheMeta } | null {
  const storage = getStorage();
  if (!storage) return null;

  try {
    const cached = storage.getItem(cacheKey);
    if (!cached) return null;

    const entry = JSON.parse(cached) as CachedPayload<T>;
    if (
      !entry ||
      typeof entry !== "object" ||
      !Object.hasOwn(entry, "data") ||
      !Number.isFinite(entry.timestamp)
    ) {
      throw new Error("Invalid cache entry");
    }
    const ttlMs = entry.ttlMs ?? API_DEFAULTS.cacheTtlMs;
    if (!Number.isFinite(ttlMs) || ttlMs <= 0) {
      throw new Error("Invalid cache TTL");
    }
    const age = Date.now() - entry.timestamp;
    const stale = age >= ttlMs;

    if (stale && !allowStale) return null;

    return {
      data: entry.data,
      meta: {
        cacheKey,
        endpointKey: entry.endpointKey,
        fetchedAt: entry.timestamp,
        ttlMs,
        tags: Array.isArray(entry.tags)
          ? entry.tags.filter((tag): tag is string => typeof tag === "string")
          : [],
        fromCache: true,
        stale,
      },
    };
  } catch {
    try {
      storage.removeItem(cacheKey);
    } catch {
      /* ignore cleanup failures */
    }
    removeRegistryEntry(cacheKey);
    return null;
  }
}

export function getCachedData<T = unknown>(cacheKey: string): T | null {
  return readCache<T>(cacheKey)?.data ?? null;
}

export function getCacheTimestamp(url: string) {
  const entry = readCache<unknown>(getCacheKey(url), { allowStale: true });
  return entry?.meta.fetchedAt ?? null;
}

export function writeCache<T>(
  cacheKey: string,
  data: T,
  {
    url,
    endpointKey,
    tags = [],
    ttlMs = API_DEFAULTS.cacheTtlMs,
  }: { url: string; endpointKey?: string; tags?: string[]; ttlMs?: number }
) {
  const storage = getStorage();
  if (!storage) return;

  const normalizedTtlMs = Number.isFinite(ttlMs) && ttlMs > 0 ? ttlMs : API_DEFAULTS.cacheTtlMs;
  const normalizedTags = [...new Set(tags.filter((tag): tag is string => typeof tag === "string"))];
  const entry: CachedPayload<T> = {
    data,
    timestamp: Date.now(),
    ttlMs: normalizedTtlMs,
    endpointKey,
    tags: normalizedTags,
  };

  let serialized: string;
  try {
    serialized = JSON.stringify(entry);
  } catch {
    return;
  }

  try {
    storage.setItem(cacheKey, serialized);
  } catch {
    clearExpiredCache();
    try {
      storage.setItem(cacheKey, serialized);
    } catch {
      return;
    }
  }

  const registry = readRegistry();
  registry[cacheKey] = {
    url,
    timestamp: entry.timestamp,
    endpointKey,
    tags: normalizedTags,
  };
  writeRegistry(registry);
  notifyCacheChanged();
}

function getPrefixedKeys(storage: Storage): string[] {
  return Array.from({ length: storage.length }, (_, index) => storage.key(index)).filter(
    (key): key is string => Boolean(key?.startsWith(CACHE_KEY_PREFIX))
  );
}

export function clearExpiredCache() {
  const storage = getStorage();
  if (!storage) return;

  const registry = readRegistry();
  const now = Date.now();
  let changed = false;

  const keys = new Set([...Object.keys(registry), ...getPrefixedKeys(storage)]);

  for (const key of keys) {
    try {
      const cached = storage.getItem(key);
      if (!cached) {
        delete registry[key];
        changed = true;
        continue;
      }
      const parsed = JSON.parse(cached) as CachedPayload<unknown>;
      if (!parsed || typeof parsed !== "object" || !Number.isFinite(parsed.timestamp)) {
        throw new Error("Invalid cache entry");
      }
      const ttlMs = parsed.ttlMs ?? API_DEFAULTS.cacheTtlMs;
      if (!Number.isFinite(ttlMs) || ttlMs <= 0 || now - parsed.timestamp >= ttlMs) {
        storage.removeItem(key);
        delete registry[key];
        changed = true;
      }
    } catch {
      storage.removeItem(key);
      delete registry[key];
      changed = true;
    }
  }

  if (changed) writeRegistry(registry);
  if (changed) notifyCacheChanged();
}

export function getCacheSummary(): { count: number; lastUpdated: number | null; sizeBytes: number } {
  const storage = getStorage();
  if (!storage) return { count: 0, lastUpdated: null, sizeBytes: 0 };

  let count = 0;
  let lastUpdated: number | null = null;
  let sizeBytes = 0;

  for (const key of getPrefixedKeys(storage)) {
    try {
      const raw = storage.getItem(key);
      if (!raw) continue;
      sizeBytes += raw.length * 2;
      count++;
      const parsed = JSON.parse(raw) as CachedPayload<unknown>;
      if (Number.isFinite(parsed?.timestamp)) {
        lastUpdated =
          lastUpdated === null ? parsed.timestamp : Math.max(lastUpdated, parsed.timestamp);
      }
    } catch {
      // skip corrupted entries
    }
  }

  return { count, lastUpdated, sizeBytes };
}

export function getAllCachedData(): Record<string, unknown> {
  const storage = getStorage();
  if (!storage) return {};

  const registry = readRegistry();
  const cachedData: Record<string, unknown> = {};

  for (const key of getPrefixedKeys(storage)) {
    const cached = readCache(key, { allowStale: true });
    if (cached) {
      cachedData[registry[key]?.url || key.replace(CACHE_KEY_PREFIX, "")] = cached.data;
    }
  }

  return cachedData;
}

function patternMatches(text: string, pattern: string): boolean {
  const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`(?:^|[/._-])${escaped}(?:$|[/._-])`, "i");
  return regex.test(text);
}

export function invalidateCache(matchPattern: string) {
  const storage = getStorage();
  if (!storage) return 0;

  if (!matchPattern.trim()) return 0;

  const registry = readRegistry();
  let count = 0;

  for (const [cacheKey, entry] of Object.entries(registry)) {
    const matchesUrl = patternMatches(entry.url, matchPattern);
    const matchesEndpoint = entry.endpointKey ? patternMatches(entry.endpointKey, matchPattern) : false;
    const matchesTag = entry.tags.some((tag) => patternMatches(tag, matchPattern));
    if (matchesUrl || matchesEndpoint || matchesTag) {
      storage.removeItem(cacheKey);
      delete registry[cacheKey];
      count++;
    }
  }

  writeRegistry(registry);
  return count;
}

export function clearAllCache() {
  const storage = getStorage();
  if (!storage) return;

  for (const key of getPrefixedKeys(storage)) {
    storage.removeItem(key);
  }
  storage.removeItem(URL_REGISTRY_KEY);
  notifyCacheChanged();
}
