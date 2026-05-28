import { useEffect, useRef } from "react";

/**
 * Manage focus for elements that need to be focused on mount
 * @param {React.RefObject} elementRef - Reference to the element to focus
 * @param {boolean} shouldFocus - Whether to focus the element
 */
export function useAutoFocus(elementRef, shouldFocus = true) {
  useEffect(() => {
    if (shouldFocus && elementRef.current) {
      elementRef.current.focus();
    }
  }, [shouldFocus, elementRef]);
}

/**
 * Return focus to a specific element when component unmounts
 * @param {React.RefObject} returnFocusRef - Reference to element to return focus to
 */
export function useReturnFocus(returnFocusRef) {
  const previousFocusRef = useRef(null);

  useEffect(() => {
    previousFocusRef.current = document.activeElement;
    const returnFocusElement = returnFocusRef?.current;

    return () => {
      if (returnFocusElement && document.contains(returnFocusElement)) {
        returnFocusElement.focus();
      } else if (previousFocusRef.current && document.contains(previousFocusRef.current)) {
        previousFocusRef.current.focus();
      }
    };
  }, [returnFocusRef]);
}

/**
 * Handle focus management for keyboard navigation patterns
 * @param {Object} options - Configuration options
 * @param {React.RefObject} options.containerRef - Optional container to listen on instead of document
 */
export function useKeyboardNavigation({
  onArrowUp,
  onArrowDown,
  onArrowLeft,
  onArrowRight,
  onEnter,
  onEscape,
  onHome,
  onEnd,
  isActive = true,
  containerRef = null,
}) {
  useEffect(() => {
    if (!isActive) return;

    const target = containerRef?.current || document;
    if (!target) return;

    const handleKeyDown = (e) => {
      switch (e.key) {
        case "ArrowUp":
          onArrowUp?.(e);
          break;
        case "ArrowDown":
          onArrowDown?.(e);
          break;
        case "ArrowLeft":
          onArrowLeft?.(e);
          break;
        case "ArrowRight":
          onArrowRight?.(e);
          break;
        case "Enter":
          onEnter?.(e);
          break;
        case "Escape":
          onEscape?.(e);
          break;
        case "Home":
          onHome?.(e);
          break;
        case "End":
          onEnd?.(e);
          break;
      }
    };

    target.addEventListener("keydown", handleKeyDown);
    return () => target.removeEventListener("keydown", handleKeyDown);
  }, [
    isActive,
    containerRef,
    onArrowUp,
    onArrowDown,
    onArrowLeft,
    onArrowRight,
    onEnter,
    onEscape,
    onHome,
    onEnd,
  ]);
}
