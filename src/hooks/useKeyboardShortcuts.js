import { useEffect, useRef } from 'react';

const NAV_KEYS = {
  h: "/heroes",
  d: "/",
  i: "/items",
  b: "/builds",
  c: "/counter-pick",
  l: "/leaderboard",
  p: "/profile",
  v: "/live-game",
  a: "/achievements",
  m: "/compare",
  r: "/active-matches",
};

export default function useKeyboardShortcuts({
  enabled = true,
  onOpenSearch,
  onCloseSearch,
  onToggleShortcuts,
  onEscape,
  onNavigate,
  searchOpen = false,
  searchQuery = '',
  searchResults = [],
  searchHistory = [],
  recentHeroes = [],
  selectedIndex = -1,
  onResultSelect,
  onNextPage,
  onPrevPage,
  onCycleSort,
  onToggleView,
}) {
  const callbacksRef = useRef({
    onOpenSearch, onCloseSearch, onToggleShortcuts, onEscape, onNavigate,
    onResultSelect, onNextPage, onPrevPage, onCycleSort, onToggleView,
  });

  const searchStateRef = useRef({ searchOpen, searchQuery, searchResults, searchHistory, recentHeroes, selectedIndex });

  useEffect(() => {
    callbacksRef.current = {
      onOpenSearch, onCloseSearch, onToggleShortcuts, onEscape, onNavigate,
      onResultSelect, onNextPage, onPrevPage, onCycleSort, onToggleView,
    };
    searchStateRef.current = { searchOpen, searchQuery, searchResults, searchHistory, recentHeroes, selectedIndex };
  });

  const gKeyPressedRef = useRef(false);
  const gKeyTimeoutRef = useRef(null);

  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (e) => {
      const cb = callbacksRef.current;
      const st = searchStateRef.current;
      const isTypingTarget = ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        cb.onOpenSearch?.();
        return;
      }

      if (e.key === '/' && !st.searchOpen && !isTypingTarget) {
        e.preventDefault();
        cb.onOpenSearch?.();
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        cb.onEscape?.();
        cb.onCloseSearch?.();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key === '?') {
        e.preventDefault();
        cb.onToggleShortcuts?.();
        return;
      }

      if (e.key === '?' && !st.searchOpen && !isTypingTarget) {
        e.preventDefault();
        cb.onToggleShortcuts?.();
        return;
      }

      if (!st.searchOpen && !isTypingTarget) {
        if (e.key === "ArrowLeft" && cb.onPrevPage) {
          e.preventDefault();
          cb.onPrevPage();
          return;
        }
        if (e.key === "ArrowRight" && cb.onNextPage) {
          e.preventDefault();
          cb.onNextPage();
          return;
        }
        if (e.key.toLowerCase() === "s" && !e.ctrlKey && !e.metaKey && cb.onCycleSort) {
          e.preventDefault();
          cb.onCycleSort();
          return;
        }
        if (e.key.toLowerCase() === "v" && !e.ctrlKey && !e.metaKey && cb.onToggleView) {
          e.preventDefault();
          cb.onToggleView();
          return;
        }
      }

      if (st.searchOpen) {
        const hasQuery = st.searchQuery.trim().length > 0;
        const searchList = hasQuery
          ? st.searchResults
          : [
              ...st.searchHistory.map((entry) => ({
                type: 'history',
                query: entry.query,
                result: entry.result || null,
              })),
              ...st.recentHeroes.map((hero) => ({ type: 'hero', hero })),
            ];
        const resultsCount = searchList.length;

        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (resultsCount > 0) {
            cb.onResultSelect?.((st.selectedIndex + 1) % resultsCount, searchList[(st.selectedIndex + 1) % resultsCount]);
          }
          return;
        }

        if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (resultsCount > 0) {
            const nextIndex = st.selectedIndex <= 0 ? resultsCount - 1 : st.selectedIndex - 1;
            cb.onResultSelect?.(nextIndex, searchList[nextIndex]);
          }
          return;
        }

        if (e.key === 'Enter' && st.selectedIndex >= 0) {
          e.preventDefault();
          if (searchList[st.selectedIndex]) {
            cb.onResultSelect?.(st.selectedIndex, searchList[st.selectedIndex]);
          }
          return;
        }
      }

      if (!isTypingTarget && !e.metaKey && !e.ctrlKey) {
        if (e.key.toLowerCase() === 'g') {
          if (gKeyTimeoutRef.current) {
            clearTimeout(gKeyTimeoutRef.current);
          }
          gKeyPressedRef.current = true;
          gKeyTimeoutRef.current = setTimeout(() => {
            gKeyPressedRef.current = false;
            gKeyTimeoutRef.current = null;
          }, 500);
          return;
        }

        if (gKeyPressedRef.current) {
          clearTimeout(gKeyTimeoutRef.current);
          gKeyPressedRef.current = false;
          const path = NAV_KEYS[e.key.toLowerCase()];
          if (path) {
            cb.onNavigate?.(path);
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (gKeyTimeoutRef.current) clearTimeout(gKeyTimeoutRef.current);
    };
  }, [enabled]);
}
