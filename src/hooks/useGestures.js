import { useRef, useCallback, useEffect } from 'react';

export function useGestures({
  onSwipeLeft,
  onSwipeRight,
  onSwipeUp,
  onSwipeDown,
  onTap,
  onLongPress,
  longPressDelay = 500,
  swipeThreshold = 50,
}) {
  const callbacksRef = useRef({ onSwipeLeft, onSwipeRight, onSwipeUp, onSwipeDown, onTap, onLongPress });
  useEffect(() => {
    callbacksRef.current = { onSwipeLeft, onSwipeRight, onSwipeUp, onSwipeDown, onTap, onLongPress };
  });

  const touchStartRef = useRef({ x: 0, y: 0, time: 0 });
  const longPressTimerRef = useRef(null);
  const isSwipingRef = useRef(false);

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    };
  }, []);

  const handleTouchStart = useCallback((e) => {
    const touch = e.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY, time: Date.now() };
    isSwipingRef.current = false;

    if (callbacksRef.current.onLongPress) {
      longPressTimerRef.current = setTimeout(() => {
        if (!isSwipingRef.current) {
          callbacksRef.current.onLongPress(e);
        }
      }, longPressDelay);
    }
  }, [longPressDelay]);

  const handleTouchMove = useCallback((e) => {
    const deltaX = e.touches[0].clientX - touchStartRef.current.x;
    const deltaY = e.touches[0].clientY - touchStartRef.current.y;

    if (Math.abs(deltaX) > 10 || Math.abs(deltaY) > 10) {
      isSwipingRef.current = true;
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
    }
  }, []);

  const handleTouchEnd = useCallback((e) => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }

    const touch = e.changedTouches[0];
    const deltaX = touch.clientX - touchStartRef.current.x;
    const deltaY = touch.clientY - touchStartRef.current.y;
    const deltaTime = Date.now() - touchStartRef.current.time;
    const cb = callbacksRef.current;

    if (!isSwipingRef.current && cb.onTap && deltaTime < 300) {
      cb.onTap(e);
      return;
    }

    if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > swipeThreshold) {
      if (deltaX > 0) cb.onSwipeRight?.(e);
      else cb.onSwipeLeft?.(e);
    } else if (Math.abs(deltaY) > Math.abs(deltaX) && Math.abs(deltaY) > swipeThreshold) {
      if (deltaY > 0) cb.onSwipeDown?.(e);
      else cb.onSwipeUp?.(e);
    }
  }, [swipeThreshold]);

  return {
    onTouchStart: handleTouchStart,
    onTouchMove: handleTouchMove,
    onTouchEnd: handleTouchEnd,
  };
}

/**
 * Hook for pinch-to-zoom gesture
 * @param {Function} onZoom - Callback with zoom factor
 * @returns {Object} - Event handlers
 */
export function usePinchZoom(onZoom) {
  const initialDistanceRef = useRef(0);

  const getDistance = useCallback((touch1, touch2) => {
    const dx = touch1.clientX - touch2.clientX;
    const dy = touch1.clientY - touch2.clientY;
    return Math.sqrt(dx * dx + dy * dy);
  }, []);

  const handleTouchStart = useCallback((e) => {
    if (e.touches.length === 2) {
      initialDistanceRef.current = getDistance(e.touches[0], e.touches[1]);
    }
  }, [getDistance]);

  const handleTouchMove = useCallback((e) => {
    if (e.touches.length === 2 && initialDistanceRef.current > 0) {
      const currentDistance = getDistance(e.touches[0], e.touches[1]);
      const zoomFactor = currentDistance / initialDistanceRef.current;
      onZoom?.(zoomFactor);
    }
  }, [getDistance, onZoom]);

  return {
    onTouchStart: handleTouchStart,
    onTouchMove: handleTouchMove,
  };
}
