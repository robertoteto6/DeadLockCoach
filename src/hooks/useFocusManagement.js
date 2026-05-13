import { useEffect, useRef } from "react";

/**
 * Trap focus within a container (for modals, dialogs, etc.)
 * @param {boolean} isActive - Whether focus trap is active
 * @param {React.RefObject} containerRef - Reference to the container element
 */
export function useFocusTrap(isActive, containerRef) {
  const previousActiveElement = useRef(null);

  useEffect(() => {
    if (!isActive || !containerRef.current) return;

    // Store the previously focused element
    previousActiveElement.current = document.activeElement;

    // Find all focusable elements within the container
    const focusableElements = containerRef.current.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    const firstFocusable = focusableElements[0];
    const lastFocusable = focusableElements[focusableElements.length - 1];

    // Focus the first element
    if (firstFocusable) {
      firstFocusable.focus();
    }

    const handleKeyDown = (e) => {
      if (e.key !== "Tab") return;

      if (e.shiftKey) {
        // Shift + Tab
        if (document.activeElement === firstFocusable) {
          e.preventDefault();
          lastFocusable?.focus();
        }
      } else {
        // Tab
        if (document.activeElement === lastFocusable) {
          e.preventDefault();
          firstFocusable?.focus();
        }
      }
    };

    const container = containerRef.current;
    container.addEventListener("keydown", handleKeyDown);

    return () => {
      container.removeEventListener("keydown", handleKeyDown);
      // Restore focus to the previously focused element
      previousActiveElement.current?.focus();
    };
  }, [isActive, containerRef]);
}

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
      if (returnFocusElement) {
        returnFocusElement.focus();
      } else if (previousFocusRef.current) {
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
