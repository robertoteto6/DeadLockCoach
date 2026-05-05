import { useState, useEffect, useCallback, useRef } from 'react';

/**
 * Custom hook for API data fetching with loading/error states, retry logic, and progress indicators.
 * @param {Function} fetchFn - Async function that returns data
 * @param {Array} deps - Dependency array for re-fetching
 * @param {Object|string} optionsOrLoadingContext - Options object or loading context message
 */
export function normalizeApiData(result) {
  if (Array.isArray(result)) return result;
  if (!result || typeof result !== 'object') return result;

  const preferredKeys = ['data', 'stats', 'heroes', 'items', 'patches', 'matches', 'leaderboard', 'results'];
  for (const key of preferredKeys) {
    if (Array.isArray(result[key])) return result[key];
  }

  const arrayValues = Object.values(result).filter(Array.isArray);
  if (arrayValues.length === 1) return arrayValues[0];

  return result;
}

export function useApi(fetchFn, deps = [], optionsOrLoadingContext = 'Cargando datos...') {
  // Normalize arguments: if third arg is a string it's loadingContext, if object it's options
  const options = typeof optionsOrLoadingContext === 'object' ? optionsOrLoadingContext : {};
  const loadingContext = typeof optionsOrLoadingContext === 'string' ? optionsOrLoadingContext : (options.loadingContext || 'Cargando datos...');
  const enabled = options.enabled !== false; // default true
  const debugKey = options.debugKey || 'useApi';

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState(null);
  const [retryCount, setRetryCount] = useState(0);
  const [loadingStage, setLoadingStage] = useState(loadingContext);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const fetchFnRef = useRef(fetchFn);
  fetchFnRef.current = fetchFn;
  const loadingContextRef = useRef(loadingContext);
  loadingContextRef.current = loadingContext;
  const abortRef = useRef(null);

  const refetch = useCallback(async () => {
    // Abort any previous request
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    let loadingTimer;
    let timeoutId;
    setError(null);
    setRetryCount(0);
    setLoadingStage(loadingContextRef.current);
    setLoadingProgress(10);

    // Only show loading if request takes longer than 150ms (avoids flash for cache hits)
    loadingTimer = setTimeout(() => {
      setLoading(true);
      setLoadingProgress(30);
    }, 150);

    // Hard timeout so the UI cannot stay stuck forever if the request hangs
    timeoutId = setTimeout(() => {
      controller.abort();
      if (abortRef.current === controller) {
        setError('La solicitud tardó demasiado. Intenta recargar la página.');
        setLoadingStage('Tiempo de espera agotado');
        setLoading(false);
      }
    }, 15000);

    try {
      const result = await fetchFnRef.current({ signal: controller.signal });
      clearTimeout(loadingTimer);
      clearTimeout(timeoutId);
      if (!controller.signal.aborted && abortRef.current === controller) {
        const normalized = normalizeApiData(result);
        setData(normalized);
        setLoading(false);
        setLoadingProgress(100);
        setTimeout(() => setLoadingProgress(0), 500);
      }
    } catch (err) {
      clearTimeout(loadingTimer);
      clearTimeout(timeoutId);
      if (err.name === 'AbortError' || controller.signal.aborted) return;
      if (abortRef.current !== controller) return;
      setError(err.message || 'Failed to fetch data');
      setLoadingStage('Error al cargar');
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    let stale = false;

    let loadingTimer;
    let timeoutId;

    (async () => {
      setError(null);
      setRetryCount(0);
      setLoadingStage(loadingContext);
      setLoadingProgress(10);

      // Only show loading if request takes longer than 150ms (avoids flash for cache hits)
      loadingTimer = setTimeout(() => {
        if (!stale) {
          setLoading(true);
          setLoadingProgress(30);
        }
      }, 150);

      // Hard timeout so the UI cannot stay stuck forever if the request hangs
      timeoutId = setTimeout(() => {
        if (!stale) {
          controller.abort();
          setError('La solicitud tardó demasiado. Intenta recargar la página.');
          setLoadingStage('Tiempo de espera agotado');
          setLoading(false);
        }
      }, 15000);

      try {
        const result = await fetchFnRef.current({ signal: controller.signal });
        clearTimeout(loadingTimer);
        clearTimeout(timeoutId);
        if (!stale && !controller.signal.aborted) {
          const normalized = normalizeApiData(result);
          if (options.debug) console.debug(`[${debugKey}] result`, result, 'normalized=', normalized);
          setData(normalized);
          setLoading(false);
          setLoadingProgress(100);
          setTimeout(() => setLoadingProgress(0), 500);
        }
      } catch (err) {
        clearTimeout(loadingTimer);
        clearTimeout(timeoutId);
        if (stale || controller.signal.aborted || err.name === 'AbortError') return;
        setError(err.message || 'Failed to fetch data');
        setLoadingStage('Error al cargar');
        setLoading(false);
      }
    })();

    return () => {
      stale = true;
      clearTimeout(loadingTimer);
      controller.abort();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, enabled]);

  return { data, loading, error, refetch, retryCount, loadingStage, loadingProgress };
}

/**
 * Custom hook for lazy API calls (triggered manually) with retry logic and progress.
 * @param {Function} fetchFn - Async function that returns data
 * @param {string} loadingContext - Context message for loading state
 */
export function useLazyApi(fetchFn, loadingContext = 'Cargando...') {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [loadingStage, setLoadingStage] = useState('');
  const [loadingProgress, setLoadingProgress] = useState(0);

  const execute = useCallback(async (...args) => {
    setLoading(true);
    setError(null);
    setLoadingStage(loadingContext);
    setLoadingProgress(10);
    
    try {
      setLoadingProgress(30);
      const result = await fetchFn(...args);
      setData(result);
      setLoadingProgress(100);
      return result;
    } catch (err) {
      setError(err.message || 'Failed to fetch data');
      setLoadingStage('Error al cargar');
      throw err;
    } finally {
      setLoading(false);
      setTimeout(() => setLoadingProgress(0), 500);
    }
  }, [fetchFn, loadingContext]);

  return { data, loading, error, execute, loadingStage, loadingProgress };
}
