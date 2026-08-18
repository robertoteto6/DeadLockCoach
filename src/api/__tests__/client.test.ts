import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildUrl, getApiVersion, getAttachedApiMeta, requestJson, setApiVersion } from "../client";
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

  it("does not deduplicate or cache non-GET requests", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(okJson({ id: 1 }))
      .mockResolvedValueOnce(okJson({ id: 2 }));
    vi.stubGlobal("fetch", fetchMock);

    const url = "https://api.deadlock-api.com/v1/action";
    const [first, second] = await Promise.all([
      requestJson(url, { method: "POST", body: JSON.stringify({ action: "one" }) }),
      requestJson(url, { method: "POST", body: JSON.stringify({ action: "two" }) }),
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(first).toEqual({ id: 1 });
    expect(second).toEqual({ id: 2 });
    expect(getAttachedApiMeta(first)?.fromCache).toBe(false);
  });

  it("does not share pending requests when a caller provides an abort signal", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(okJson([{ id: "first" }]))
      .mockResolvedValueOnce(okJson([{ id: "second" }]));
    vi.stubGlobal("fetch", fetchMock);

    const url = "https://api.deadlock-api.com/v1/heroes";

    await Promise.all([
      requestJson(url, { signal: new AbortController().signal }),
      requestJson(url, { signal: new AbortController().signal }),
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not deduplicate GET requests with different headers", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(okJson({ caller: "one" }))
      .mockResolvedValueOnce(okJson({ caller: "two" }));
    vi.stubGlobal("fetch", fetchMock);

    const url = "https://api.deadlock-api.com/v1/private";
    const [first, second] = await Promise.all([
      requestJson(url, { headers: new Headers({ Authorization: "Bearer one" }) }),
      requestJson(url, { headers: new Headers({ Authorization: "Bearer two" }) }),
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(first).toEqual({ caller: "one" });
    expect(second).toEqual({ caller: "two" });
    expect(fetchMock.mock.calls[0][1]?.headers).toBeInstanceOf(Headers);
    expect(fetchMock.mock.calls[0][1]?.headers.get("Authorization")).toBe("Bearer one");
  });

  it("does not let HEAD responses populate the GET cache", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(okJson({ method: "GET" }));
    vi.stubGlobal("fetch", fetchMock);

    const url = "https://api.deadlock-api.com/v1/info";
    await requestJson(url, { method: "HEAD" });
    await expect(requestJson(url)).resolves.toEqual({ method: "GET" });

    expect(fetchMock).toHaveBeenCalledTimes(2);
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

    const result = await requestJson<typeof payload>(url, { retries: 0 });
    expect(Array.isArray(result)).toBe(true);
    expect(result).toEqual(payload);
    expect(getAttachedApiMeta(result)).toMatchObject({ fromCache: true, stale: true });
  });

  it("does not mask 404 responses with stale cache", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-13T09:00:00.000Z"));
    const url = "https://api.deadlock-api.com/v1/missing";
    const key = getCacheKey(url);
    writeCache(key, { id: "old" }, { url, ttlMs: 1, endpointKey: "missing.detail" });
    vi.setSystemTime(new Date("2026-05-13T09:00:01.000Z"));

    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 404 })));

    await expect(requestJson(url)).rejects.toMatchObject({ kind: "http", status: 404 });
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
        retries: 0,
        skipCache: true,
      })
    ).rejects.toMatchObject({ kind: "timeout" });
  });

  it("retries API version discovery after a failed attempt", async () => {
    setApiVersion("unknown");
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(okJson({ version: "2026.05.13" }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getApiVersion()).resolves.toBe("unknown");
    await expect(getApiVersion()).resolves.toBe("2026.05.13");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("respects the Retry-After header with exact duration (seconds)", async () => {
    vi.useFakeTimers();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response("{}", {
          status: 429,
          headers: { "Retry-After": "5" },
        })
      )
      .mockResolvedValueOnce(okJson({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    const promise = requestJson("https://api.deadlock-api.com/v1/patches", {
      retryDelayBaseMs: 1,
      retries: 2,
    });

    await vi.advanceTimersByTimeAsync(4000);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1100);
    await expect(promise).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("respects the Retry-After header with exact duration (date)", async () => {
    vi.useFakeTimers();
    const futureDate = new Date(Date.now() + 10000);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response("{}", {
          status: 429,
          headers: { "Retry-After": futureDate.toUTCString() },
        })
      )
      .mockResolvedValueOnce(okJson({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    const promise = requestJson("https://api.deadlock-api.com/v1/patches", {
      retryDelayBaseMs: 1,
      retries: 2,
    });

    await vi.advanceTimersByTimeAsync(9000);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1100);
    await expect(promise).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("aborts immediately while waiting for Retry-After", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockResolvedValue(
      new Response("{}", {
        status: 429,
        headers: { "Retry-After": "120" },
      })
    );
    vi.stubGlobal("fetch", fetchMock);
    const controller = new AbortController();

    const promise = requestJson("https://api.deadlock-api.com/v1/patches", {
      signal: controller.signal,
      retries: 2,
      skipCache: true,
    });
    await vi.advanceTimersByTimeAsync(1);
    controller.abort();

    await expect(promise).rejects.toMatchObject({ kind: "abort" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("saves apiVersion to localStorage on setApiVersion", () => {
    setApiVersion("2026.05.25");
    expect(localStorage.getItem("deadlockcoach_api_version")).toBe("2026.05.25");
  });
});

describe("buildUrl", () => {
  it("builds relative proxy URLs for development requests", () => {
    expect(buildUrl("/deadlock-assets", "/v2/heroes", { language: "english" })).toBe(
      "/deadlock-assets/v2/heroes?language=english"
    );
  });
});
