import { useState, useRef, useEffect, useCallback, useMemo } from 'react';

/**
 * Virtual scroll hook for efficiently rendering large lists
 * @param {Array} items - The array of items to render
 * @param {Object} options - Configuration options
 * @returns {Object} - Virtual scroll state and methods
 */
export function useVirtualScroll(items, options = {}) {
  const {
    itemHeight = 60,
    containerHeight = 600,
    overscan = 3,
  } = options;

  const [scrollTop, setScrollTop] = useState(0);
  const containerRef = useRef(null);

  const totalHeight = items.length * itemHeight;
  const startIndex = Math.max(0, Math.floor(scrollTop / itemHeight) - overscan);
  const endIndex = Math.min(
    items.length - 1,
    Math.floor((scrollTop + containerHeight) / itemHeight) + overscan
  );

  const visibleItems = useMemo(() => {
    return items.slice(startIndex, endIndex + 1).map((item, index) => ({
      item,
      index: startIndex + index,
      offsetY: (startIndex + index) * itemHeight,
    }));
  }, [items, startIndex, endIndex, itemHeight]);

  const handleScroll = useCallback((e) => {
    setScrollTop(e.target.scrollTop);
  }, []);

  return {
    containerRef,
    visibleItems,
    totalHeight,
    startIndex,
    endIndex,
    onScroll: handleScroll,
    scrollTop,
  };
}

/**
 * Lazy loading hook for images and content
 * @param {boolean} shouldLoad - Whether to start loading
 * @param {number} delay - Delay before loading (ms)
 */
export function useLazyLoad(shouldLoad = true, delay = 0) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!shouldLoad) return;

    const timer = setTimeout(() => {
      setIsLoading(true);
      // Simulate async loading
      requestAnimationFrame(() => {
        setIsLoaded(true);
        setIsLoading(false);
      });
    }, delay);

    return () => clearTimeout(timer);
  }, [shouldLoad, delay]);

  return { isLoaded, isLoading };
}

/**
 * Debounce hook for performance optimization
 * @param {Function} fn - Function to debounce
 * @param {number} delay - Delay in ms
 */
export function useDebounce(fn, delay) {
  const timeoutRef = useRef(null);

  return useCallback(
    (...args) => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      timeoutRef.current = setTimeout(() => {
        fn(...args);
      }, delay);
    },
    [fn, delay]
  );
}

/**
 * Throttle hook for performance optimization
 * @param {Function} fn - Function to throttle
 * @param {number} delay - Delay in ms
 */
export function useThrottle(fn, delay) {
  const lastRunRef = useRef(Date.now());
  const timeoutRef = useRef(null);

  return useCallback(
    (...args) => {
      const now = Date.now();
      if (now - lastRunRef.current >= delay) {
        fn(...args);
        lastRunRef.current = now;
      } else {
        if (timeoutRef.current) {
          clearTimeout(timeoutRef.current);
        }
        timeoutRef.current = setTimeout(() => {
          fn(...args);
          lastRunRef.current = Date.now();
        }, delay - (now - lastRunRef.current));
      }
    },
    [fn, delay]
  );
}
