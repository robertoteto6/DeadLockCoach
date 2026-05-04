import { useState, useEffect, useCallback, useRef } from 'react';

/**
 * Custom hook for API data fetching with loading/error states, retry logic, and progress indicators.
 * @param {Function} fetchFn - Async function that returns data
 * @param {Array} deps - Dependency array for re-fetching
 * @param {Object|string} optionsOrLoadingContext - Options object or loading context message
 */
export function useApi(fetchFn, deps = [], optionsOrLoadingContext = 'Cargando datos...') {
  // Normalize arguments: if third arg is a string it's loadingContext, if object it's options
  const options = typeof optionsOrLoadingContext === 'object' ? optionsOrLoadingContext : {};
  const loadingContext = typeof optionsOrLoadingContext === 'string' ? optionsOrLoadingContext : (options.loadingContext || 'Cargando datos...');
  const enabled = options.enabled !== false; // default true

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

    setLoading(true);
    setError(null);
    setRetryCount(0);
    setLoadingStage(loadingContextRef.current);
    setLoadingProgress(30);

    try {
      const result = await fetchFnRef.current({ signal: controller.signal });
      if (!controller.signal.aborted) {
        setData(result);
        setLoadingProgress(100);
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      setError(err.message || 'Failed to fetch data');
      setLoadingStage('Error al cargar');
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
        setTimeout(() => setLoadingProgress(0), 500);
      }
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

    (async () => {
      setLoading(true);
      setError(null);
      setRetryCount(0);
      setLoadingStage(loadingContext);
      setLoadingProgress(10);

      try {
        setLoadingProgress(30);
        const result = await fetchFnRef.current({ signal: controller.signal });
        if (!stale && !controller.signal.aborted) {
          setData(result);
          setLoadingProgress(100);
        }
      } catch (err) {
        if (stale || controller.signal.aborted) return;
        setError(err.message || 'Failed to fetch data');
        setLoadingStage('Error al cargar');
      } finally {
        if (!stale && !controller.signal.aborted) {
          setLoading(false);
          setTimeout(() => setLoadingProgress(0), 500);
        }
      }
    })();

    return () => {
      stale = true;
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
