import { t } from "../i18n";
import { API_BASE, API_DEFAULTS } from "./config";
import {
  getCacheKey,
  readCache,
  setCacheNamespace,
  writeCache,
  type CacheMeta,
} from "./cache";
import { ApiError } from "./errors";

export type ApiMeta = CacheMeta & {
  url: string;
  status?: number;
};

export type ApiRequestOptions = Omit<RequestInit, "signal"> & {
  signal?: AbortSignal;
  skipCache?: boolean;
  timeoutMs?: number;
  retries?: number;
  retryDelayBaseMs?: number;
  cacheTtlMs?: number;
  cacheTags?: string[];
  endpointKey?: string;
};

const API_META_SYMBOL = Symbol.for("deadlockcoach.apiMeta");
const pendingRequests = new Map<string, Promise<unknown>>();

let apiVersion: string;
let versionFetchPromise: Promise<string> | null = null;
let hasFetchedVersion = false;

function readApiVersion(): string {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage.getItem("deadlockcoach_api_version") || "unknown";
    }
  } catch {
    /* ignore */
  }
  return "unknown";
}

apiVersion = readApiVersion();
setCacheNamespace(apiVersion);

export function setApiVersion(version: string) {
  apiVersion = version || "unknown";
  setCacheNamespace(apiVersion);
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem("deadlockcoach_api_version", apiVersion);
    }
  } catch {
    /* ignore localStorage write errors */
  }
}

export function getAttachedApiMeta(value: unknown): ApiMeta | undefined {
  if (!value || (typeof value !== "object" && typeof value !== "function")) return undefined;
  return (value as Record<symbol, ApiMeta>)[API_META_SYMBOL];
}

function attachApiMeta<T>(data: T, meta: ApiMeta): T {
  if (data && (typeof data === "object" || typeof data === "function")) {
    try {
      Object.defineProperty(data, API_META_SYMBOL, {
        value: meta,
        enumerable: false,
        configurable: true,
      });
    } catch {
      /* non-extensible API payloads are still valid */
    }
  }
  return data;
}

let onlineStatus = typeof navigator !== "undefined" ? navigator.onLine !== false : true;

if (typeof window !== "undefined") {
  window.addEventListener("online", () => {
    onlineStatus = true;
  });
  window.addEventListener("offline", () => {
    onlineStatus = false;
  });
}

export function isOnline() {
  return onlineStatus;
}

function isRetryableStatus(status: number) {
  return status === 429 || status >= 500;
}

function isNetworkFailure(error: unknown) {
  return error instanceof TypeError || !isOnline();
}

function abortableDelay(ms: number, signal?: AbortSignal) {
  if (signal?.aborted) {
    return Promise.reject(signal.reason ?? new DOMException("Request aborted", "AbortError"));
  }

  return new Promise<void>((resolve, reject) => {
    const timeoutId = setTimeout(() => {
      signal?.removeEventListener("abort", handleAbort);
      resolve();
    }, ms);
    const handleAbort = () => {
      clearTimeout(timeoutId);
      signal?.removeEventListener("abort", handleAbort);
      reject(signal?.reason ?? new DOMException("Request aborted", "AbortError"));
    };
    signal?.addEventListener("abort", handleAbort, { once: true });
  });
}

function retryDelay(baseMs: number, attempt: number) {
  const jitter = Math.floor(Math.random() * Math.min(250, baseMs));
  return baseMs * 2 ** attempt + jitter;
}

function positiveNumber(value: number | undefined, fallback: number) {
  return Number.isFinite(value) && Number(value) > 0 ? Number(value) : fallback;
}

function nonNegativeInteger(value: number | undefined, fallback: number) {
  return Number.isInteger(value) && Number(value) >= 0 ? Number(value) : fallback;
}

function combineAbortSignals(signal: AbortSignal | undefined, timeoutMs: number) {
  const controller = new AbortController();
  let externalAbortHandler: (() => void) | null = null;

  if (signal) {
    if (signal.aborted) {
      controller.abort(signal.reason);
    } else {
      externalAbortHandler = () => controller.abort(signal?.reason);
      signal.addEventListener("abort", externalAbortHandler, { once: true });
    }
  }

  const timeoutId = setTimeout(() => {
    controller.abort(new DOMException("Request timed out", "TimeoutError"));
  }, timeoutMs);

  return {
    signal: controller.signal,
    cleanup() {
      clearTimeout(timeoutId);
      if (signal && externalAbortHandler) {
        signal.removeEventListener("abort", externalAbortHandler);
      }
    },
  };
}

function userMessageForStatus(status: number, statusText: string) {
  if (status === 404) return t("errors.notFoundShort");
  if (status === 429) return t("errors.rateLimitedLong");
  if (status >= 500) return t("errors.serverLong");
  if (status >= 400 && status < 500) return t("errors.request", { status });
  return t("errors.genericStatus", { status, statusText });
}

async function parseJsonResponse<T>(response: Response, url: string): Promise<T> {
  try {
    if (response.status === 204) return undefined as T;

    const text = await response.text();
    if (!text.trim()) return undefined as T;

    return JSON.parse(text) as T;
  } catch (error) {
    throw new ApiError(t("errors.parse"), {
      kind: "parse",
      status: response.status,
      url,
      cause: error,
    });
  }
}

function normalizedMethod(method: string | undefined) {
  return (method || "GET").toUpperCase();
}

function isCacheableMethod(method: string) {
  return method === "GET";
}

function createRequestHeaders(headers?: HeadersInit) {
  const normalized = new Headers(headers);
  if (!normalized.has("Accept")) normalized.set("Accept", "application/json");
  return normalized;
}

function getPendingRequestKey(url: string, method: string, options: ApiRequestOptions) {
  const headers = Array.from(createRequestHeaders(options.headers).entries()).sort(([a], [b]) =>
    a.localeCompare(b)
  );
  return JSON.stringify({
    url,
    method,
    headers,
    cache: options.cache,
    credentials: options.credentials,
    integrity: options.integrity,
    keepalive: options.keepalive,
    mode: options.mode,
    redirect: options.redirect,
    referrer: options.referrer,
    referrerPolicy: options.referrerPolicy,
    timeoutMs: options.timeoutMs,
    retries: options.retries,
    retryDelayBaseMs: options.retryDelayBaseMs,
    cacheTtlMs: options.cacheTtlMs,
    cacheTags: options.cacheTags,
    endpointKey: options.endpointKey,
  });
}

function shouldUseStaleFallback(error: unknown) {
  if (!(error instanceof ApiError)) return false;
  if (error.kind === "network" || error.kind === "timeout" || error.kind === "offline") return true;
  if (error.kind === "http") {
    return error.status === 429 || (typeof error.status === "number" && error.status >= 500);
  }
  return false;
}

async function fetchWithRetry<T>(
  url: string,
  options: ApiRequestOptions,
  attempt = 0
): Promise<{ data: T; status: number }> {
  const {
    skipCache: _skipCache,
    timeoutMs: requestedTimeoutMs = API_DEFAULTS.timeoutMs,
    retries: requestedRetries = API_DEFAULTS.maxRetries,
    retryDelayBaseMs: requestedRetryDelayBaseMs = API_DEFAULTS.retryDelayBaseMs,
    cacheTtlMs: _cacheTtlMs,
    cacheTags: _cacheTags,
    endpointKey: _endpointKey,
    signal,
    headers,
    ...fetchOptions
  } = options;

  const timeoutMs = positiveNumber(requestedTimeoutMs, API_DEFAULTS.timeoutMs);
  const retries = nonNegativeInteger(requestedRetries, API_DEFAULTS.maxRetries);
  const retryDelayBaseMs = nonNegativeInteger(
    requestedRetryDelayBaseMs,
    API_DEFAULTS.retryDelayBaseMs
  );

  const abort = combineAbortSignals(signal, timeoutMs);

  try {
    const response = await fetch(url, {
      ...fetchOptions,
      signal: abort.signal,
      headers: createRequestHeaders(headers),
    });

    if (!response.ok) {
      if (isRetryableStatus(response.status) && attempt < retries) {
        response.body?.cancel().catch(() => {});
        let delayMs = retryDelay(retryDelayBaseMs, attempt);
        if (response.status === 429) {
          const retryAfter = response.headers.get("Retry-After");
          if (retryAfter) {
            const seconds = Number(retryAfter);
            if (Number.isFinite(seconds) && seconds >= 0) {
              delayMs = seconds * 1000;
            } else {
              const dateMs = Date.parse(retryAfter);
              if (!isNaN(dateMs)) {
                delayMs = Math.max(0, dateMs - Date.now());
              }
            }
            delayMs = Math.min(delayMs, 15_000);
          }
        }
        // The timeout applies to an individual HTTP attempt, not to server-requested backoff.
        abort.cleanup();
        await abortableDelay(delayMs, signal);
        return fetchWithRetry<T>(url, options, attempt + 1);
      }

      throw new ApiError(userMessageForStatus(response.status, response.statusText), {
        kind: "http",
        status: response.status,
        url,
      });
    }

    return { data: await parseJsonResponse<T>(response, url), status: response.status };
  } catch (error) {
    if (error instanceof ApiError) throw error;

    if (abort.signal.aborted || signal?.aborted) {
      const reason = abort.signal.aborted ? abort.signal.reason : signal?.reason;
      const isTimeout =
        reason instanceof DOMException
          ? reason.name === "TimeoutError"
          : String(reason || "").includes("timed out");

      if (isTimeout && attempt < retries && !signal?.aborted) {
        abort.cleanup();
        await abortableDelay(retryDelay(retryDelayBaseMs, attempt), signal);
        return fetchWithRetry<T>(url, options, attempt + 1);
      }

      throw new ApiError(isTimeout ? t("errors.timeout") : t("errors.aborted"), {
          kind: isTimeout ? "timeout" : "abort",
          url,
          cause: error,
        });
    }

    if (isNetworkFailure(error)) {
      if (attempt < retries) {
        abort.cleanup();
        await abortableDelay(retryDelay(retryDelayBaseMs, attempt), signal);
        return fetchWithRetry<T>(url, options, attempt + 1);
      }
      throw new ApiError(t("errors.offline"), {
        kind: "network",
        offline: !onlineStatus,
        url,
        cause: error,
      });
    }

    throw new ApiError(t("errors.connect"), {
      kind: "unknown",
      url,
      cause: error,
    });
  } finally {
    abort.cleanup();
  }
}

export async function requestJson<T = unknown>(
  url: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const {
    skipCache = false,
    cacheTtlMs: requestedCacheTtlMs = API_DEFAULTS.cacheTtlMs,
    cacheTags = [],
    endpointKey,
  } = options;
  const cacheTtlMs = positiveNumber(requestedCacheTtlMs, API_DEFAULTS.cacheTtlMs);
  const method = normalizedMethod(options.method);
  const canUseCache = !skipCache && isCacheableMethod(method);
  const canDeduplicate = canUseCache && !options.signal;
  const cacheKey = getCacheKey(url);

  if (canUseCache) {
    const cached = readCache<T>(cacheKey);
    if (cached) {
      return attachApiMeta(cached.data, { ...cached.meta, url });
    }
  }

  const pendingKey = getPendingRequestKey(url, method, { ...options, cacheTtlMs });
  if (canDeduplicate && pendingRequests.has(pendingKey)) {
    return pendingRequests.get(pendingKey) as Promise<T>;
  }

  const requestPromise = (async () => {
    try {
      const { data, status } = await fetchWithRetry<T>(url, options);
      const meta: ApiMeta = {
        cacheKey,
        endpointKey,
        fetchedAt: Date.now(),
        ttlMs: cacheTtlMs,
        tags: cacheTags,
        fromCache: false,
        stale: false,
        url,
        status,
      };

      if (canUseCache && data !== undefined) {
        writeCache(cacheKey, data, { url, endpointKey, tags: cacheTags, ttlMs: cacheTtlMs });
      }

      return attachApiMeta(data, meta);
    } catch (error) {
      if (canUseCache && shouldUseStaleFallback(error)) {
        const stale = readCache<T>(cacheKey, { allowStale: true });
        if (stale) {
          return attachApiMeta(stale.data, { ...stale.meta, fromCache: true, stale: true, url });
        }
      }

      if (error instanceof ApiError) throw error;
      throw new ApiError(t("errors.connect"), {
        kind: "unknown",
        url,
        cause: error,
      });
    }
  })();

  if (canDeduplicate) {
    pendingRequests.set(pendingKey, requestPromise);
    requestPromise.finally(() => pendingRequests.delete(pendingKey)).catch(() => {});
  }

  return requestPromise;
}

export async function getApiVersion() {
  if (hasFetchedVersion && apiVersion !== "unknown") return apiVersion;
  if (versionFetchPromise) return versionFetchPromise;

  versionFetchPromise = (async () => {
    try {
      const info = await requestJson<{ version?: string; patch?: string }>(`${API_BASE}/v1/info`, {
        skipCache: true,
        retries: 0,
        timeoutMs: 5_000,
      });
      const newVersion = info?.version || info?.patch || "unknown";
      setApiVersion(newVersion);
      if (newVersion !== "unknown") {
        hasFetchedVersion = true;
      }
    } catch {
      if (apiVersion === "unknown") {
        setApiVersion("unknown");
      }
    } finally {
      versionFetchPromise = null;
    }
    return apiVersion;
  })();

  return versionFetchPromise;
}

export function buildUrl(base: string, path: string, params?: Record<string, unknown>) {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const rawUrl = `${base.replace(/\/+$/, "")}${normalizedPath}`;
  const isAbsoluteUrl = /^[a-z][a-z\d+\-.]*:\/\//i.test(rawUrl);
  const url = isAbsoluteUrl
    ? new URL(rawUrl)
    : new URL(rawUrl, typeof window !== "undefined" ? window.location.origin : "http://localhost");

  for (const [key, value] of Object.entries(params ?? {}).sort(([a], [b]) => a.localeCompare(b))) {
    if (value === null || value === undefined) continue;
    if (Array.isArray(value)) {
      const values = value.filter((item) => item !== null && item !== undefined);
      if (values.length > 0) url.searchParams.set(key, values.join(","));
      continue;
    }
    url.searchParams.set(key, String(value));
  }

  return isAbsoluteUrl ? url.toString() : `${url.pathname}${url.search}`;
}

export function pathParam(value: string | number) {
  return encodeURIComponent(String(value));
}
