import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearAllCache,
  clearExpiredCache,
  getCachedData,
  getCacheKey,
  getCacheTimestamp,
  invalidateCache,
  readCache,
  setCacheNamespace,
  writeCache,
} from "../cache";

describe("api cache", () => {
  beforeEach(() => {
    vi.useRealTimers();
    localStorage.clear();
    setCacheNamespace("test");
  });

  it("returns fresh cached data and timestamps", () => {
    const url = "https://api.deadlock-api.com/v1/patches";
    const key = getCacheKey(url);
    const payload = [{ title: "Patch" }];

    writeCache(key, payload, { url, endpointKey: "patches.list", tags: ["patches"] });

    expect(getCachedData(key)).toEqual(payload);
    expect(getCacheTimestamp(url)).toEqual(expect.any(Number));
  });

  it("keeps stale entries available for offline fallback", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-13T09:00:00.000Z"));

    const url = "https://api.deadlock-api.com/v1/patches";
    const key = getCacheKey(url);
    const payload = [{ title: "Old Patch" }];

    writeCache(key, payload, {
      url,
      endpointKey: "patches.list",
      tags: ["patches"],
      ttlMs: 100,
    });

    vi.setSystemTime(new Date("2026-05-13T09:01:00.000Z"));

    expect(readCache(key)).toBeNull();
    const stale = readCache<typeof payload>(key, { allowStale: true });
    expect(stale?.data).toEqual(payload);
    expect(stale?.meta.stale).toBe(true);
  });

  it("removes corrupt and expired entries safely", () => {
    const url = "https://api.deadlock-api.com/v1/patches";
    const key = getCacheKey(url);

    localStorage.setItem(key, "{bad json");
    expect(readCache(key, { allowStale: true })).toBeNull();
    expect(localStorage.getItem(key)).toBeNull();

    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-13T09:00:00.000Z"));
    writeCache(key, ["expired"], { url, ttlMs: 10 });
    vi.setSystemTime(new Date("2026-05-13T09:00:01.000Z"));
    clearExpiredCache();
    expect(localStorage.getItem(key)).toBeNull();
  });

  it("removes expired orphan entries even when the registry is missing", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-13T09:00:00.000Z"));
    const url = "https://api.deadlock-api.com/v1/orphan";
    const key = getCacheKey(url);
    writeCache(key, { old: true }, { url, ttlMs: 10 });
    localStorage.removeItem("deadlockcoach_cache_registry");

    vi.setSystemTime(new Date("2026-05-13T09:00:01.000Z"));
    clearExpiredCache();

    expect(localStorage.getItem(key)).toBeNull();
  });

  it("ignores empty invalidation patterns instead of clearing unrelated data", () => {
    const url = "https://api.deadlock-api.com/v1/patches";
    const key = getCacheKey(url);
    writeCache(key, [{ id: 1 }], { url, tags: ["patches"] });

    expect(invalidateCache("   ")).toBe(0);
    expect(localStorage.getItem(key)).not.toBeNull();
  });

  it("invalidates entries by endpoint, tag, or url pattern", () => {
    const heroUrl = "https://assets.deadlock-api.com/v2/heroes?language=english";
    const itemUrl = "https://assets.deadlock-api.com/v2/items?language=english";
    const heroKey = getCacheKey(heroUrl);
    const itemKey = getCacheKey(itemUrl);

    writeCache(heroKey, [{ id: 1 }], {
      url: heroUrl,
      endpointKey: "assets.heroes",
      tags: ["assets", "heroes"],
    });
    writeCache(itemKey, [{ id: 2 }], {
      url: itemUrl,
      endpointKey: "assets.items",
      tags: ["assets", "items"],
    });

    expect(invalidateCache("heroes")).toBe(1);
    expect(localStorage.getItem(heroKey)).toBeNull();
    expect(localStorage.getItem(itemKey)).not.toBeNull();
    clearAllCache();
    expect(localStorage.getItem(itemKey)).toBeNull();
  });
});
