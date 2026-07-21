import { useState, useRef, useCallback, useMemo, useLayoutEffect } from "react";

/**
 * Virtual scroll hook for efficiently rendering large lists.
 * Measures container height via ResizeObserver when available.
 *
 * @param {Array} items
 * @param {{ itemHeight?: number, containerHeight?: number, overscan?: number }} options
 */
export function useVirtualScroll(items, options = {}) {
  const {
    itemHeight = 60,
    containerHeight: fixedContainerHeight,
    overscan = 4,
  } = options;

  const list = useMemo(() => (Array.isArray(items) ? items : []), [items]);
  const [scrollTop, setScrollTop] = useState(0);
  const [measuredHeight, setMeasuredHeight] = useState(fixedContainerHeight ?? 480);
  const containerRef = useRef(null);

  const containerHeight =
    Number.isFinite(fixedContainerHeight) && fixedContainerHeight > 0
      ? fixedContainerHeight
      : measuredHeight;

  useLayoutEffect(() => {
    const node = containerRef.current;
    if (!node || (Number.isFinite(fixedContainerHeight) && fixedContainerHeight > 0)) {
      return undefined;
    }

    const update = () => {
      const next = node.clientHeight;
      if (next > 0) {
        setMeasuredHeight((prev) => (prev === next ? prev : next));
      }
    };

    update();

    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", update);
      return () => window.removeEventListener("resize", update);
    }

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      const next = entry?.contentRect?.height ?? node.clientHeight;
      if (next > 0) {
        setMeasuredHeight((prev) => (prev === next ? prev : next));
      }
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [fixedContainerHeight]);

  const totalHeight = list.length * itemHeight;
  const maxScrollTop = Math.max(0, totalHeight - containerHeight);
  const effectiveScrollTop = Math.min(scrollTop, maxScrollTop);

  // Keep the DOM scroll position in range without setState-in-effect
  useLayoutEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    if (node.scrollTop > maxScrollTop) {
      node.scrollTop = maxScrollTop;
    }
  }, [maxScrollTop]);

  const startIndex = Math.max(0, Math.floor(effectiveScrollTop / itemHeight) - overscan);
  const endIndex = Math.min(
    list.length - 1,
    Math.floor((effectiveScrollTop + containerHeight) / itemHeight) + overscan
  );

  const visibleItems = useMemo(() => {
    if (list.length === 0) return [];
    return list.slice(startIndex, endIndex + 1).map((item, index) => ({
      item,
      index: startIndex + index,
      offsetY: (startIndex + index) * itemHeight,
    }));
  }, [list, startIndex, endIndex, itemHeight]);

  const handleScroll = useCallback((e) => {
    setScrollTop(e.currentTarget.scrollTop);
  }, []);

  const scrollToIndex = useCallback(
    (index, behavior = "smooth") => {
      const node = containerRef.current;
      if (!node) return;
      const clamped = Math.max(0, Math.min(list.length - 1, index));
      node.scrollTo({ top: clamped * itemHeight, behavior });
    },
    [itemHeight, list.length]
  );

  return {
    containerRef,
    visibleItems,
    totalHeight,
    startIndex,
    endIndex,
    onScroll: handleScroll,
    scrollTop: effectiveScrollTop,
    containerHeight,
    scrollToIndex,
  };
}

export default useVirtualScroll;
