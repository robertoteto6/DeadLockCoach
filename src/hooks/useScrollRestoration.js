import { useEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";
import { scrollToPosition } from "../utils/shared";

const scrollPositions = new Map();

/**
 * Hook to preserve scroll position when navigating back/forward.
 * Saves scroll position on navigation and restores it on back/forward.
 */
export function useScrollRestoration() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const prevPathRef = useRef(location.pathname + location.search);

  useEffect(() => {
    const currentKey = location.pathname + location.search;
    const prevKey = prevPathRef.current;

    if (navigationType === "PUSH" || navigationType === "REPLACE") {
      // Save scroll position of the previous page before navigating to new page
      scrollPositions.set(prevKey, window.scrollY);
    } else if (navigationType === "POP") {
      // Restore scroll position when going back/forward
      const saved = scrollPositions.get(currentKey);
      if (saved !== undefined) {
        requestAnimationFrame(() => {
          scrollToPosition({ top: saved, behavior: "auto" });
        });
      }
    }

    prevPathRef.current = currentKey;
  }, [location, navigationType]);

  // Cleanup old entries periodically (keep last 20)
  useEffect(() => {
    if (scrollPositions.size > 20) {
      const keys = Array.from(scrollPositions.keys()).slice(0, scrollPositions.size - 20);
      keys.forEach((k) => scrollPositions.delete(k));
    }
  }, [location.pathname]);
}

/**
 * Hook to scroll to top on page change (unless it's a back navigation).
 */
export function useScrollToTopOnNavigate() {
  const location = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => {
    if (navigationType === "POP") return;
    scrollToPosition({ top: 0 });
  }, [location.pathname, navigationType]);
}
