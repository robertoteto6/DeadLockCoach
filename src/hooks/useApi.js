/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useEffect, useCallback, useRef } from "react";
import { ApiError } from "../api/errors";
import { t } from "../i18n";
import { asArray } from "../utils/shared";

const PREFERRED_ARRAY_KEYS = [
  "data",
  "stats",
  "heroes",
  "items",
  "patches",
  "matches",
  "leaderboard",
  "results",
];

export function normalizeApiData(result) {
  if (Array.isArray(result)) return result;
  if (!result || typeof result !== "object") return result;

  for (const key of PREFERRED_ARRAY_KEYS) {
    if (Object.hasOwn(result, key) && Array.isArray(result[key])) return result[key];
  }

  const array = asArray(result);
  if (array.length > 0) return array;

  const arrayValues = Object.values(result).filter(Array.isArray);
  if (arrayValues.length === 1) return arrayValues[0];

  return result;
}

const LOADING_DEBOUNCE_MS = 150;

function executeFetch({
  controller,
  staleRef,
  abortRef,
  fetchFn,
  setError,
  setLoading,
  setLoadingStage,
  setLoadingProgress,
  setData,
  hasExistingData = false,
}) {
  const timers = { loading: null, progress: null };
  const mountedRef = { current: true };

  const clearTimers = () => {
    if (timers.loading !== null) {
      clearTimeout(timers.loading);
      timers.loading = null;
    }
    if (timers.progress !== null) {
      clearTimeout(timers.progress);
      timers.progress = null;
    }
  };

  const cleanup = () => {
    mountedRef.current = false;
    clearTimers();
  };

  const isStale = () => staleRef?.current ?? false;
  const isCurrentController = () => !abortRef || abortRef.current === controller;

  const promise = (async () => {
    try {
      // Soft refresh: skip the loading spinner when we already have data to show
      if (!hasExistingData) {
        timers.loading = setTimeout(() => {
          if (!isStale() && mountedRef.current) {
            setLoading(true);
            setLoadingProgress(30);
          }
        }, LOADING_DEBOUNCE_MS);
      } else {
        setLoadingProgress(30);
      }

      const result = await fetchFn({ signal: controller.signal });
      clearTimers();

      if (isStale() || controller.signal.aborted || !mountedRef.current) return;
      if (!isCurrentController()) return;

      const normalized = normalizeApiData(result);
      if (mountedRef.current) setData(normalized);
      if (mountedRef.current) {
        setLoading(false);
        setLoadingProgress(100);
      }
      timers.progress = setTimeout(() => {
        if (mountedRef.current) setLoadingProgress(0);
      }, 500);
    } catch (err) {
      clearTimers();
      const isTimeout = err instanceof ApiError && err.kind === "timeout";
      const isManualAbort =
        err.name === "AbortError" || (err instanceof ApiError && err.kind === "abort");
      if (isStale() || (!isTimeout && (controller.signal.aborted || isManualAbort))) return;
      if (!isCurrentController() || !mountedRef.current) return;
      setError(
        err instanceof ApiError
          ? err.toUserMessage()
          : err.message || t("errors.loadFailed")
      );
      setLoadingStage(t("errors.loadingStage"));
      setLoading(false);
      setLoadingProgress(0);
    }
  })();

  return { promise, cleanup };
}

function areDepsEqual(prevDeps, nextDeps) {
  if (!prevDeps || !nextDeps) return false;
  if (prevDeps === nextDeps) return true;
  if (prevDeps.length !== nextDeps.length) return false;
  for (let i = 0; i < prevDeps.length; i++) {
    if (prevDeps[i] !== nextDeps[i]) return false;
  }
  return true;
}

export function useApi(fetchFn, deps = [], optionsOrLoadingContext) {
  const options = typeof optionsOrLoadingContext === "object" ? optionsOrLoadingContext : {};
  const loadingContext =
    typeof optionsOrLoadingContext === "string"
      ? optionsOrLoadingContext
      : options.loadingContext || t("common.loadingData");
  const enabled = options.enabled !== false;
  const skipCache = options.skipCache === true;

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState(null);
  const [retryCount, setRetryCount] = useState(0);
  const [loadingStage, setLoadingStage] = useState(loadingContext);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const fetchFnRef = useRef(fetchFn);
  const loadingContextRef = useRef(loadingContext);
  const dataRef = useRef(data);
  const prevFetchFnRef = useRef(fetchFn);
  const prevDepsRef = useRef(deps);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  useEffect(() => {
    fetchFnRef.current = fetchFn;
    loadingContextRef.current = loadingContext;

    if (import.meta.env.DEV && prevFetchFnRef.current !== fetchFn) {
      if (areDepsEqual(prevDepsRef.current, deps)) {
        console.warn(
          "[useApi] fetchFn identity changed between renders. Wrap it in useCallback to avoid unnecessary re-fetches.",
          "\n  Current deps array:",
          deps
        );
      }
    }
    prevFetchFnRef.current = fetchFn;
    prevDepsRef.current = deps;
  });

  const [depsVersion, setDepsVersion] = useState(0);
  const depsRef = useRef(deps);
  const abortRef = useRef(null);

  useEffect(() => {
    if (!areDepsEqual(depsRef.current, deps)) {
      depsRef.current = deps;
      setDepsVersion((v) => v + 1);
    }
  }, [deps]);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
    }
  }, [enabled]);

  const runFetch = useCallback(
    ({ isRetry = false } = {}) => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;
      const staleRef = { current: false };

      setError(null);
      if (isRetry) {
        setRetryCount((count) => count + 1);
      } else {
        setRetryCount(0);
      }
      setLoadingStage(loadingContextRef.current);
      setLoadingProgress(10);

      return executeFetch({
        controller,
        staleRef,
        abortRef,
        fetchFn: (opts) => fetchFnRef.current({ ...opts, skipCache }),
        setError,
        setLoading,
        setLoadingStage,
        setLoadingProgress,
        setData,
        hasExistingData: dataRef.current != null,
      });
    },
    [skipCache]
  );

  const refetch = useCallback(() => {
    runFetch({ isRetry: true });
  }, [runFetch]);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const { cleanup } = runFetch({ isRetry: false });

    return () => {
      cleanup();
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, [enabled, runFetch, depsVersion]);

  return { data, loading, error, refetch, retryCount, loadingStage, loadingProgress };
}

export function useLazyApi(fetchFn, optionsOrLoadingContext) {
  const options = typeof optionsOrLoadingContext === "object" ? optionsOrLoadingContext : {};
  const loadingContext =
    typeof optionsOrLoadingContext === "string"
      ? optionsOrLoadingContext
      : options.loadingContext || t("common.loading");
  const skipCache = options.skipCache === true;

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [loadingStage, setLoadingStage] = useState("");
  const [loadingProgress, setLoadingProgress] = useState(0);
  const mountedRef = useRef(true);
  const requestIdRef = useRef(0);
  const abortRef = useRef(null);
  const progressTimerRef = useRef(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (progressTimerRef.current) {
        clearTimeout(progressTimerRef.current);
      }
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, []);

  const execute = useCallback(
    async (...args) => {
      if (!mountedRef.current) return;

      if (abortRef.current) {
        abortRef.current.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;

      const requestId = requestIdRef.current + 1;
      requestIdRef.current = requestId;
      if (progressTimerRef.current) {
        clearTimeout(progressTimerRef.current);
        progressTimerRef.current = null;
      }
      setLoading(true);
      setError(null);
      setLoadingStage(loadingContext);
      setLoadingProgress(10);

      try {
        setLoadingProgress(30);
        const result = await fetchFn(...args, { signal: controller.signal, skipCache });
        if (mountedRef.current && requestIdRef.current === requestId) {
          setData(result);
          setLoadingProgress(100);
        }
        return result;
      } catch (err) {
        if (err instanceof ApiError && err.kind === "abort") return;
        if (mountedRef.current && requestIdRef.current === requestId) {
          setError(
            err instanceof ApiError
              ? err.toUserMessage()
              : err.message || t("errors.loadFailed")
          );
          setLoadingStage(t("errors.loadingStage"));
        }
        throw err;
      } finally {
        if (mountedRef.current && requestIdRef.current === requestId) {
          setLoading(false);
          progressTimerRef.current = setTimeout(() => {
            if (mountedRef.current) setLoadingProgress(0);
            progressTimerRef.current = null;
          }, 500);
        }
      }
    },
    [fetchFn, loadingContext, skipCache]
  );

  return { data, loading, error, execute, loadingStage, loadingProgress };
}
