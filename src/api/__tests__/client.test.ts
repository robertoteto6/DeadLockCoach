import { beforeEach, describe, expect, it, vi } from "vitest";
import { getAttachedApiMeta, requestJson } from "../client";
import { getCacheKey, setCacheNamespace, writeCache } from "../cache";

const okJson = (data: unknown) =>
  new Response(JSON.stringify(data), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

describe("requestJson", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    localStorage.clear();
    setCacheNamespace("client-test");
  });

  it("deduplicates concurrent GET requests", async () => {
    const fetchMock = vi.fn(async () => okJson([{ id: 1 }]));
    vi.stubGlobal("fetch", fetchMock);

    const url = "https://api.deadlock-api.com/v1/patches";
    const [first, second] = await Promise.all([
      requestJson(url, { endpointKey: "patches.list" }),
      requestJson(url, { endpointKey: "patches.list" }),
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(first).toEqual([{ id: 1 }]);
    expect(second).toEqual([{ id: 1 }]);
  });

  it("retries 429 and 5xx responses but not 404 responses", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("{}", { status: 429 }))
      .mockResolvedValueOnce(new Response("{}", { status: 500 }))
      .mockResolvedValueOnce(okJson({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(Math, "random").mockReturnValue(0);

    await expect(
      requestJson("https://api.deadlock-api.com/v1/patches", {
        retryDelayBaseMs: 1,
        retries: 3,
      })
    ).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(3);

    fetchMock.mockReset().mockResolvedValue(new Response("{}", { status: 404 }));
    await expect(
      requestJson("https://api.deadlock-api.com/v1/missing", {
        retryDelayBaseMs: 1,
        retries: 3,
        skipCache: true,
      })
    ).rejects.toMatchObject({ status: 404 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("returns stale cached arrays when network fails", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-13T09:00:00.000Z"));
    const url = "https://api.deadlock-api.com/v1/patches";
    const key = getCacheKey(url);
    const payload = [{ title: "Cached patch" }];
    writeCache(key, payload, { url, ttlMs: 1, endpointKey: "patches.list" });
    vi.setSystemTime(new Date("2026-05-13T09:00:01.000Z"));

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      })
    );

    const result = await requestJson<typeof payload>(url);
    expect(Array.isArray(result)).toBe(true);
    expect(result).toEqual(payload);
    expect(getAttachedApiMeta(result)).toMatchObject({ fromCache: true, stale: true });
  });

  it("classifies timeout errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, init?: RequestInit) => {
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
        });
      })
    );

    await expect(
      requestJson("https://api.deadlock-api.com/v1/patches", {
        timeoutMs: 1,
        skipCache: true,
      })
    ).rejects.toMatchObject({ kind: "timeout" });
  });
});
