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

let apiVersion = "unknown";
let versionFetchPromise: Promise<string> | null = null;

setCacheNamespace(apiVersion);

export function setApiVersion(version: string) {
  apiVersion = version || "unknown";
  setCacheNamespace(apiVersion);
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

export function isOnline() {
  return typeof navigator !== "undefined" ? navigator.onLine : true;
}

function isRetryableStatus(status: number) {
  return status === 429 || status >= 500;
}

function isNetworkFailure(error: unknown) {
  return error instanceof TypeError || !isOnline();
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function retryDelay(baseMs: number, attempt: number) {
  const jitter = Math.floor(Math.random() * Math.min(250, baseMs));
  return baseMs * 2 ** attempt + jitter;
}

function combineAbortSignals(signal: AbortSignal | undefined, timeoutMs: number) {
  const controller = new AbortController();

  const abortFromExternal = () => controller.abort(signal?.reason);
  if (signal) {
    if (signal.aborted) controller.abort(signal.reason);
    else signal.addEventListener("abort", abortFromExternal, { once: true });
  }

  const timeoutId = setTimeout(() => {
    controller.abort(new DOMException("Request timed out", "TimeoutError"));
  }, timeoutMs);

  return {
    signal: controller.signal,
    cleanup() {
      if (timeoutId) clearTimeout(timeoutId);
      if (signal) signal.removeEventListener("abort", abortFromExternal);
    },
  };
}

function userMessageForStatus(status: number, statusText: string) {
  if (status === 404) return "Recurso no encontrado";
  if (status === 429) return "Demasiadas solicitudes. Por favor, espera unos minutos.";
  if (status === 500) return "Error del servidor. Inténtalo de nuevo más tarde.";
  if (status >= 400 && status < 500) return `Error de solicitud (${status})`;
  return `Error: ${status} ${statusText}`;
}

async function parseJsonResponse<T>(response: Response, url: string): Promise<T> {
  try {
    return (await response.json()) as T;
  } catch (error) {
    throw new ApiError("La API devolvió una respuesta inesperada.", {
      kind: "parse",
      status: response.status,
      url,
      cause: error,
    });
  }
}

async function fetchWithRetry<T>(
  url: string,
  options: ApiRequestOptions,
  attempt = 0
): Promise<{ data: T; status: number }> {
  const {
    skipCache: _skipCache,
    timeoutMs = API_DEFAULTS.timeoutMs,
    retries = API_DEFAULTS.maxRetries,
    retryDelayBaseMs = API_DEFAULTS.retryDelayBaseMs,
    cacheTtlMs: _cacheTtlMs,
    cacheTags: _cacheTags,
    endpointKey: _endpointKey,
    signal,
    headers,
    ...fetchOptions
  } = options;

  const abort = combineAbortSignals(signal, timeoutMs);

  try {
    const response = await fetch(url, {
      ...fetchOptions,
      signal: abort.signal,
      headers: {
        Accept: "application/json",
        ...headers,
      },
    });

    if (!response.ok) {
      if (isRetryableStatus(response.status) && attempt < retries) {
        await delay(retryDelay(retryDelayBaseMs, attempt));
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

    if (abort.signal.aborted) {
      const reason = abort.signal.reason;
      const isTimeout =
        reason instanceof DOMException
          ? reason.name === "TimeoutError"
          : String(reason || "").includes("timed out");

      throw new ApiError(
        isTimeout
          ? "La solicitud tardó demasiado. Intenta recargar la página."
          : "La solicitud fue cancelada.",
        {
          kind: isTimeout ? "timeout" : "abort",
          url,
          cause: error,
        }
      );
    }

    if (isNetworkFailure(error)) {
      throw new ApiError("No hay conexión a internet. Por favor, verifica tu conexión.", {
        kind: "network",
        offline: !isOnline(),
        url,
        cause: error,
      });
    }

    throw new ApiError("Error al conectar con la API. Por favor, inténtalo de nuevo más tarde.", {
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
    cacheTtlMs = API_DEFAULTS.cacheTtlMs,
    cacheTags = [],
    endpointKey,
  } = options;
  const cacheKey = getCacheKey(url);

  if (!skipCache) {
    const cached = readCache<T>(cacheKey);
    if (cached) {
      return attachApiMeta(cached.data, { ...cached.meta, url });
    }
  }

  const pendingKey = `${options.method || "GET"} ${url}`;
  if (!skipCache && pendingRequests.has(pendingKey)) {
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

      if (!skipCache) {
        writeCache(cacheKey, data, { url, endpointKey, tags: cacheTags, ttlMs: cacheTtlMs });
      }

      return attachApiMeta(data, meta);
    } catch (error) {
      if (!skipCache && !(error instanceof ApiError && error.kind === "abort")) {
        const stale = readCache<T>(cacheKey, { allowStale: true });
        if (stale) {
          return attachApiMeta(stale.data, { ...stale.meta, fromCache: true, stale: true, url });
        }
      }

      if (error instanceof ApiError) throw error;
      throw new ApiError("Error al conectar con la API. Por favor, inténtalo de nuevo más tarde.", {
        kind: "unknown",
        url,
        cause: error,
      });
    }
  })();

  if (!skipCache) {
    pendingRequests.set(pendingKey, requestPromise);
    requestPromise.finally(() => pendingRequests.delete(pendingKey)).catch(() => {});
  }

  return requestPromise;
}

export async function getApiVersion() {
  if (apiVersion !== "unknown") return apiVersion;
  if (versionFetchPromise) return versionFetchPromise;

  versionFetchPromise = (async () => {
    try {
      const info = await requestJson<{ version?: string; patch?: string }>(`${API_BASE}/v1/info`, {
        skipCache: true,
      });
      setApiVersion(info?.version || info?.patch || "unknown");
    } catch {
      setApiVersion("unknown");
    }
    return apiVersion;
  })();

  return versionFetchPromise;
}

export function buildUrl(base: string, path: string, params?: Record<string, unknown>) {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base}${normalizedPath}`);

  for (const [key, value] of Object.entries(params ?? {})) {
    if (value === null || value === undefined) continue;
    if (Array.isArray(value)) {
      if (value.length > 0) url.searchParams.set(key, value.join(","));
      continue;
    }
    url.searchParams.set(key, String(value));
  }

  return url.toString();
}

export function pathParam(value: string | number) {
  return encodeURIComponent(String(value));
}
