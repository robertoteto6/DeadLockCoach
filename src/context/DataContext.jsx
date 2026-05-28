import { createContext, useContext, useMemo, useCallback, useEffect, useState } from "react";
import { useApi } from "../hooks/useApi";
import {
  getHeroes,
  getItems,
  getHeroStats,
  invalidateCache,
  getApiVersion,
} from "../api/deadlockApi";

const DataContext = createContext(null);

export function DataProvider({ children }) {
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== "undefined" && !navigator.onLine
  );

  // Prime the API version on mount so cache keys include the patch version
  useEffect(() => {
    void getApiVersion();
  }, []);

  const {
    data: heroes,
    loading: heroesLoading,
    error: heroesError,
    refetch: refetchHeroes,
  } = useApi(getHeroes, []);
  const {
    data: items,
    loading: itemsLoading,
    error: itemsError,
    refetch: refetchItems,
  } = useApi(getItems, []);
  const fetchHeroStats = useCallback((opts) => getHeroStats({}, opts), []);
  const {
    data: heroStats,
    loading: statsLoading,
    error: statsError,
    refetch: refetchStats,
  } = useApi(fetchHeroStats, []);

  const heroMap = useMemo(() => {
    if (!heroes) return {};
    const map = {};
    Object.values(heroes).forEach((h) => {
      if (h?.id) map[h.id] = h;
    });
    return map;
  }, [heroes]);

  const itemMap = useMemo(() => {
    if (!items) return {};
    const map = {};
    Object.values(items).forEach((i) => {
      if (i?.id) map[i.id] = i;
    });
    return map;
  }, [items]);

  const refreshAll = useCallback(() => {
    invalidateCache("heroes");
    invalidateCache("hero-stats");
    invalidateCache("items");
    refetchHeroes();
    refetchItems();
    refetchStats();
  }, [refetchHeroes, refetchItems, refetchStats]);

  // Auto-refetch data when the browser regains connectivity
  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false);
      refreshAll();
    };
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [refreshAll]);

  const value = useMemo(
    () => ({
      heroes,
      heroMap,
      items,
      itemMap,
      heroStats,
      heroesLoading,
      itemsLoading,
      statsLoading,
      heroesError,
      itemsError,
      statsError,
      refetchHeroes,
      refetchItems,
      refetchStats,
      refreshAll,
      isReady: !!(heroes && items && heroStats),
      isLoading: heroesLoading || itemsLoading || statsLoading,
      isOffline,
    }),
    [
      heroes,
      heroMap,
      items,
      itemMap,
      heroStats,
      heroesLoading,
      itemsLoading,
      statsLoading,
      heroesError,
      itemsError,
      statsError,
      refetchHeroes,
      refetchItems,
      refetchStats,
      refreshAll,
      isOffline,
    ]
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error("useData must be used within a DataProvider");
  return ctx;
}
