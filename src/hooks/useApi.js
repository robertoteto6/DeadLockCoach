import { useState, useEffect, useCallback, useRef } from "react";
import { ApiError } from "../api/ApiError";

export function normalizeApiData(result) {
  if (Array.isArray(result)) return result;
  if (!result || typeof result !== "object") return result;

  const preferredKeys = [
    "data",
    "stats",
    "heroes",
    "items",
    "patches",
    "matches",
    "leaderboard",
    "results",
  ];
  for (const key of preferredKeys) {
    if (Array.isArray(result[key])) return result[key];
  }

  const arrayValues = Object.values(result).filter(Array.isArray);
  if (arrayValues.length === 1) return arrayValues[0];

  return result;
}

const LOADING_DEBOUNCE_MS = 150;
const REQUEST_TIMEOUT_MS = 15000;
const TIMEOUT_ERROR = "La solicitud tardó demasiado. Intenta recargar la página.";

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
}) {
  let loadingTimer;
  let timeoutId;
  let progressTimer;
  const mountedRef = { current: true };

  const cleanup = () => {
    mountedRef.current = false;
    clearTimeout(loadingTimer);
    clearTimeout(timeoutId);
    clearTimeout(progressTimer);
  };

  const isStale = () => staleRef?.current ?? false;
  const isCurrentController = () => !abortRef || abortRef.current === controller;

  const promise = (async () => {
    try {
      loadingTimer = setTimeout(() => {
        if (!isStale() && mountedRef.current) {
          setLoading(true);
          setLoadingProgress(30);
        }
      }, LOADING_DEBOUNCE_MS);

      timeoutId = setTimeout(() => {
        if (!isStale() && mountedRef.current) {
          controller.abort();
          if (isCurrentController()) {
            setError(TIMEOUT_ERROR);
            setLoadingStage("Tiempo de espera agotado");
            setLoading(false);
          }
        }
      }, REQUEST_TIMEOUT_MS);

      const result = await fetchFn({ signal: controller.signal });
      cleanup();

      if (isStale() || controller.signal.aborted || !mountedRef.current) return;
      if (!isCurrentController()) return;

      const normalized = normalizeApiData(result);
      if (mountedRef.current) setData(normalized);
      if (mountedRef.current) setLoading(false);
      if (mountedRef.current) setLoadingProgress(100);
      progressTimer = setTimeout(() => {
        if (mountedRef.current) setLoadingProgress(0);
      }, 500);
    } catch (err) {
      cleanup();
      if (isStale() || controller.signal.aborted || err.name === "AbortError") return;
      if (!isCurrentController() || !mountedRef.current) return;
      setError(
        err instanceof ApiError ? err.toUserMessage() : err.message || "Failed to fetch data"
      );
      setLoadingStage("Error al cargar");
      setLoading(false);
    }
  })();

  return { promise, cleanup };
}

export function useApi(fetchFn, deps = [], optionsOrLoadingContext = "Cargando datos...") {
  const options = typeof optionsOrLoadingContext === "object" ? optionsOrLoadingContext : {};
  const loadingContext =
    typeof optionsOrLoadingContext === "string"
      ? optionsOrLoadingContext
      : options.loadingContext || "Cargando datos...";
  const enabled = options.enabled !== false;

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState(null);
  const [retryCount, setRetryCount] = useState(0);
  const [loadingStage, setLoadingStage] = useState(loadingContext);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const fetchFnRef = useRef(fetchFn);
  const loadingContextRef = useRef(loadingContext);
  const prevFetchFnRef = useRef(fetchFn);

  useEffect(() => {
    fetchFnRef.current = fetchFn;
    loadingContextRef.current = loadingContext;

    if (import.meta.env.DEV && prevFetchFnRef.current !== fetchFn) {
      console.warn(
        "[useApi] fetchFn identity changed between renders. Wrap it in useCallback to avoid unnecessary re-fetches.",
        "\n  Current deps array:",
        deps
      );
    }
    prevFetchFnRef.current = fetchFn;
  }, [fetchFn, loadingContext, deps]);

  const abortRef = useRef(null);

  const runFetch = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;
    const staleRef = { current: false };

    setError(null);
    setRetryCount(0);
    setLoadingStage(loadingContextRef.current);
    setLoadingProgress(10);

    return executeFetch({
      controller,
      staleRef,
      abortRef,
      fetchFn: fetchFnRef.current,
      setError,
      setLoading,
      setLoadingStage,
      setLoadingProgress,
      setData,
    });
  }, []);

  const refetch = useCallback(() => {
    runFetch();
  }, [runFetch]);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }

    const { cleanup } = runFetch();

    return () => {
      cleanup();
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, [...deps, enabled, runFetch]);

  return { data, loading, error, refetch, retryCount, loadingStage, loadingProgress };
}

export function useLazyApi(fetchFn, loadingContext = "Cargando...") {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [loadingStage, setLoadingStage] = useState("");
  const [loadingProgress, setLoadingProgress] = useState(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const execute = useCallback(
    async (...args) => {
      if (!mountedRef.current) return;
      setLoading(true);
      setError(null);
      setLoadingStage(loadingContext);
      setLoadingProgress(10);

      try {
        setLoadingProgress(30);
        const result = await fetchFn(...args);
        if (mountedRef.current) {
          setData(result);
          setLoadingProgress(100);
        }
        return result;
      } catch (err) {
        if (mountedRef.current) {
          setError(
            err instanceof ApiError ? err.toUserMessage() : err.message || "Failed to fetch data"
          );
          setLoadingStage("Error al cargar");
        }
        throw err;
      } finally {
        if (mountedRef.current) {
          setLoading(false);
          setTimeout(() => {
            if (mountedRef.current) setLoadingProgress(0);
          }, 500);
        }
      }
    },
    [fetchFn, loadingContext]
  );

  return { data, loading, error, execute, loadingStage, loadingProgress };
}
