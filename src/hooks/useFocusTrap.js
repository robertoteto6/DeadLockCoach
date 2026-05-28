import { useEffect, useRef, useCallback } from 'react';

function getFocusableElements(container) {
  return container.querySelectorAll(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  );
}

export default function useFocusTrap(isActive = true) {
  const containerRef = useRef(null);
  const previousFocusRef = useRef(null);

  const trapFocus = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    const focusableElements = getFocusableElements(container);
    if (focusableElements.length === 0) return;

    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];

    const handleTab = (e) => {
      if (e.key !== 'Tab') return;

      if (e.shiftKey) {
        if (document.activeElement === firstElement) {
          e.preventDefault();
          lastElement.focus();
        }
      } else {
        if (document.activeElement === lastElement) {
          e.preventDefault();
          firstElement.focus();
        }
      }
    };

    container.addEventListener('keydown', handleTab);
    previousFocusRef.current = document.activeElement;
    firstElement.focus();

    return () => {
      container.removeEventListener('keydown', handleTab);
      if (previousFocusRef.current && document.contains(previousFocusRef.current)) {
        previousFocusRef.current.focus();
      }
    };
  }, []);

  useEffect(() => {
    if (!isActive) return;
    const cleanup = trapFocus();
    return () => cleanup?.();
  }, [isActive, trapFocus]);

  return containerRef;
}
