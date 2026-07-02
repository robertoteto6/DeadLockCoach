import { useState, useRef, useCallback, useMemo } from 'react';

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

  const { totalHeight, startIndex, endIndex } = useMemo(() => ({
    totalHeight: items.length * itemHeight,
    startIndex: Math.max(0, Math.floor(scrollTop / itemHeight) - overscan),
    endIndex: Math.min(
      items.length - 1,
      Math.floor((scrollTop + containerHeight) / itemHeight) + overscan
    ),
  }), [items.length, itemHeight, scrollTop, containerHeight, overscan]);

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

