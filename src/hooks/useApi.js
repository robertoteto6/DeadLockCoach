import { useState, useEffect, useCallback, useRef } from 'react';

/**
 * Retry with exponential backoff with progress callback
 * @param {Function} fn - Function to retry
 * @param {number} maxRetries - Maximum number of retries
 * @param {number} delay - Initial delay in ms
 * @param {Function} onProgress - Progress callback (stage, progress, retryAttempt)
 */
async function retryWithBackoff(fn, maxRetries = 3, delay = 1000, onProgress) {
  const stages = ['Conectando...', 'Obteniendo datos...', 'Procesando...'];
  
  for (let i = 0; i < maxRetries; i++) {
    try {
      if (onProgress) onProgress(stages[Math.min(i, stages.length - 1)], 30 + (i * 20), i + 1);
      return await fn();
    } catch (err) {
      if (i === maxRetries - 1) throw err;
      if (onProgress) onProgress(`Reintentando (${i + 1}/${maxRetries})...`, 70 + (i * 10), i + 1);
      await new Promise(resolve => setTimeout(resolve, delay * Math.pow(2, i)));
    }
  }
}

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

  useEffect(() => {
    fetchFnRef.current = fetchFn;
  });

  const refetch = useCallback(async () => {
    setLoading(true);
    setError(null);
    setRetryCount(0);
    setLoadingStage(loadingContext);
    setLoadingProgress(10);
    
    try {
      const result = await retryWithBackoff(fetchFnRef.current, 3, 1000, (stage, progress) => {
        setLoadingStage(stage);
        setLoadingProgress(progress);
      });
      setData(result);
      setLoadingProgress(100);
    } catch (err) {
      setError(err.message || 'Failed to fetch data');
      setLoadingStage('Error al cargar');
    } finally {
      setLoading(false);
      setTimeout(() => setLoadingProgress(0), 500);
    }
  }, [loadingContext]);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      setRetryCount(0);
      setLoadingStage(loadingContext);
      setLoadingProgress(10);
      
      try {
        const result = await retryWithBackoff(fetchFnRef.current, 3, 1000, (stage, progress) => {
          if (!cancelled) {
            setLoadingStage(stage);
            setLoadingProgress(progress);
          }
        });
        if (!cancelled) {
          setData(result);
          setLoadingProgress(100);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Failed to fetch data');
          setLoadingStage('Error al cargar');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
          setTimeout(() => setLoadingProgress(0), 500);
        }
      }
    })();
    return () => { cancelled = true; };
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
      const result = await retryWithBackoff(() => fetchFn(...args), 3, 1000, (stage, progress) => {
        setLoadingStage(stage);
        setLoadingProgress(progress);
      });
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
