import { useEffect, useRef } from 'react';

const NAV_KEYS = {
  h: '/heroes',
  d: '/',
  i: '/items',
  b: '/builds',
  c: '/counter-pick',
  l: '/leaderboard',
  p: '/profile',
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
  const gKeyPressedRef = useRef(false);
  const gKeyTimeoutRef = useRef(null);

  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (e) => {
      const isTypingTarget = ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenSearch?.();
        return;
      }

      if (e.key === '/' && !searchOpen && !isTypingTarget) {
        e.preventDefault();
        onOpenSearch?.();
        return;
      }

      if (e.key === 'Escape') {
        onEscape?.();
        onCloseSearch?.();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key === '?') {
        e.preventDefault();
        onToggleShortcuts?.();
        return;
      }

      if (e.key === '?' && !searchOpen && !isTypingTarget) {
        e.preventDefault();
        onToggleShortcuts?.();
        return;
      }

      if (!searchOpen && !isTypingTarget) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          onPrevPage?.();
          return;
        }
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          onNextPage?.();
          return;
        }
        if (e.key.toLowerCase() === 's' && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          onCycleSort?.();
          return;
        }
        if (e.key.toLowerCase() === 'v' && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          onToggleView?.();
          return;
        }
      }

      if (searchOpen) {
        const hasQuery = searchQuery.trim().length > 0;
        const searchList = hasQuery
          ? searchResults
          : [
              ...searchHistory.map((entry) => ({
                type: 'history',
                query: entry.query,
                result: entry.result || null,
              })),
              ...recentHeroes.map((hero) => ({ type: 'hero', hero })),
            ];
        const resultsCount = searchList.length;

        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (resultsCount > 0) {
            onResultSelect?.((selectedIndex + 1) % resultsCount, searchList[(selectedIndex + 1) % resultsCount]);
          }
          return;
        }

        if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (resultsCount > 0) {
            const nextIndex = selectedIndex <= 0 ? resultsCount - 1 : selectedIndex - 1;
            onResultSelect?.(nextIndex, searchList[nextIndex]);
          }
          return;
        }

        if (e.key === 'Enter' && selectedIndex >= 0) {
          e.preventDefault();
          if (searchList[selectedIndex]) {
            onResultSelect?.(selectedIndex, searchList[selectedIndex]);
          }
          return;
        }
      }

      if (e.key.toLowerCase() === 'g') {
        gKeyPressedRef.current = true;
        gKeyTimeoutRef.current = setTimeout(() => {
          gKeyPressedRef.current = false;
        }, 500);
        return;
      }

      if (gKeyPressedRef.current) {
        clearTimeout(gKeyTimeoutRef.current);
        gKeyPressedRef.current = false;
        const path = NAV_KEYS[e.key.toLowerCase()];
        if (path) {
          onNavigate?.(path);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (gKeyTimeoutRef.current) clearTimeout(gKeyTimeoutRef.current);
    };
  }, [
    enabled,
    onOpenSearch,
    onCloseSearch,
    onToggleShortcuts,
    onEscape,
    onNavigate,
    searchOpen,
    searchQuery,
    searchResults,
    searchHistory,
    recentHeroes,
    selectedIndex,
    onResultSelect,
    onNextPage,
    onPrevPage,
    onCycleSort,
    onToggleView,
  ]);
}
