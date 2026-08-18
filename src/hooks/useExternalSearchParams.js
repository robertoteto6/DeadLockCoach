import { useCallback, useEffect, useRef } from "react";

/**
 * Detect query-string changes that did not come from our own setSearchParams writes
 * (browser Back/Forward, shared links applied after mount).
 *
 * Call `markWritten(next.toString())` immediately before writing the URL so the
 * following searchParams update is ignored.
 */
export default function useExternalSearchParams(searchParams, onExternalChange) {
  const lastSeenRef = useRef(searchParams.toString());

  const markWritten = useCallback((nextQueryString) => {
    lastSeenRef.current = String(nextQueryString ?? "");
  }, []);

  useEffect(() => {
    const current = searchParams.toString();
    if (current === lastSeenRef.current) return;
    lastSeenRef.current = current;
    onExternalChange(searchParams);
  }, [onExternalChange, searchParams]);

  return markWritten;
}
