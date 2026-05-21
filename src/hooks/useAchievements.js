import { useState, useEffect, useCallback, useRef, useMemo } from "react";

const ACHIEVEMENTS_KEY = "deadlockcoach_achievements";
const STATS_KEY = "deadlockcoach_stats";

const ACHIEVEMENT_DEFS = [
  { id: "first_search", target: 1, getCurrent: (s) => Math.min(s.totalSearches, 1) },
  { id: "search_master", target: 50, getCurrent: (s) => s.totalSearches },
  { id: "search_legend", target: 200, getCurrent: (s) => s.totalSearches },
  { id: "first_favorite", target: 1, getCurrent: (s) => Math.min(s.totalFavorites, 1) },
  { id: "collector", target: 10, getCurrent: (s) => s.totalFavorites },
  { id: "hero_explorer", target: 20, getCurrent: (s) => s.uniqueHeroesViewed },
  { id: "hero_master", target: 50, getCurrent: (s) => s.uniqueHeroesViewed },
  { id: "tour_complete", target: 1, getCurrent: (s) => (s.tourCompleted ? 1 : 0) },
  { id: "preset_creator", target: 5, getCurrent: (s) => s.presetsCreated },
  { id: "preset_master", target: 20, getCurrent: (s) => s.presetsCreated },
  { id: "comparison_king", target: 10, getCurrent: (s) => s.comparisonsMade },
  { id: "tag_master", target: 10, getCurrent: (s) => s.tagsCreated },
  { id: "night_owl", target: 1, getCurrent: (s) => (s.nightUsage ? 1 : 0) },
  { id: "session_streak", target: 7, getCurrent: (s) => s.sessionStreak },
  { id: "counter_pick_master", target: 20, getCurrent: (s) => s.counterPickUses },
  { id: "profile_stalker", target: 10, getCurrent: (s) => s.profilesViewed },
  { id: "build_explorer", target: 50, getCurrent: (s) => s.buildsViewed },
];

export const ACHIEVEMENTS = ACHIEVEMENT_DEFS.map((def) => ({
  id: def.id,
  name: def.id === "first_search" ? "Primera Búsqueda"
    : def.id === "search_master" ? "Maestro de Búsqueda"
    : def.id === "search_legend" ? "Leyenda de Búsqueda"
    : def.id === "first_favorite" ? "Primer Favorito"
    : def.id === "collector" ? "Coleccionista"
    : def.id === "hero_explorer" ? "Explorador de Héroes"
    : def.id === "hero_master" ? "Maestro de Héroes"
    : def.id === "tour_complete" ? "Tour Completo"
    : def.id === "preset_creator" ? "Creador de Presets"
    : def.id === "preset_master" ? "Maestro de Presets"
    : def.id === "comparison_king" ? "Rey de la Comparación"
    : def.id === "tag_master" ? "Maestro de Etiquetas"
    : def.id === "night_owl" ? "Búho Nocturno"
    : def.id === "session_streak" ? "Racha de Sesiones"
    : def.id === "counter_pick_master" ? "Maestro de Counter-Picks"
    : def.id === "profile_stalker" ? "Perseguidor de Perfiles"
    : "Explorador de Builds",
  description: def.id === "first_search" ? "Realiza tu primera búsqueda"
    : def.id === "search_master" ? "Realiza 50 búsquedas"
    : def.id === "search_legend" ? "Realiza 200 búsquedas"
    : def.id === "first_favorite" ? "Añade tu primer favorito"
    : def.id === "collector" ? "Añade 10 favoritos"
    : def.id === "hero_explorer" ? "Visualiza 20 héroes diferentes"
    : def.id === "hero_master" ? "Visualiza todos los héroes"
    : def.id === "tour_complete" ? "Completa el tour del tour"
    : def.id === "preset_creator" ? "Crea 5 presets de filtros"
    : def.id === "preset_master" ? "Crea 20 presets de filtros"
    : def.id === "comparison_king" ? "Realiza 10 comparaciones"
    : def.id === "tag_master" ? "Crea 10 etiquetas personalizadas"
    : def.id === "night_owl" ? "Usa la app en modo oscuro"
    : def.id === "session_streak" ? "Inicia sesión 7 días seguidos"
    : def.id === "counter_pick_master" ? "Usa el asesor de counter-picks 20 veces"
    : def.id === "profile_stalker" ? "Visualiza 10 perfiles de jugadores diferentes"
    : "Visualiza 50 builds diferentes",
  icon: def.id === "first_search" ? "🔍"
    : def.id === "search_master" ? "🔎"
    : def.id === "search_legend" ? "🌟"
    : def.id === "first_favorite" ? "⭐"
    : def.id === "collector" ? "🏆"
    : def.id === "hero_explorer" ? "🗺️"
    : def.id === "hero_master" ? "🎖️"
    : def.id === "tour_complete" ? "🎯"
    : def.id === "preset_creator" ? "📋"
    : def.id === "preset_master" ? "📊"
    : def.id === "comparison_king" ? "⚖️"
    : def.id === "tag_master" ? "🏷️"
    : def.id === "night_owl" ? "🦉"
    : def.id === "session_streak" ? "🔥"
    : def.id === "counter_pick_master" ? "🛡️"
    : def.id === "profile_stalker" ? "👤"
    : "🔧",
  condition: (stats) => def.getCurrent(stats) >= def.target,
  target: def.target,
  getCurrent: def.getCurrent,
}));

export function useAchievements() {
  const [achievements, setAchievements] = useState(() => {
    try {
      const saved = localStorage.getItem(ACHIEVEMENTS_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [stats, setStats] = useState(() => {
    try {
      const saved = localStorage.getItem(STATS_KEY);
      return saved
        ? JSON.parse(saved)
        : {
            totalSearches: 0,
            totalFavorites: 0,
            uniqueHeroesViewed: 0,
            viewedHeroes: [],
            tourCompleted: false,
            presetsCreated: 0,
            comparisonsMade: 0,
            tagsCreated: 0,
            nightUsage: false,
            sessionsStarted: 0,
            lastSession: null,
            sessionStreak: 0,
            counterPickUses: 0,
            profilesViewed: 0,
            buildsViewed: 0,
          };
    } catch {
      return {
        totalSearches: 0,
        totalFavorites: 0,
        uniqueHeroesViewed: 0,
        viewedHeroes: [],
        tourCompleted: false,
        presetsCreated: 0,
        comparisonsMade: 0,
        tagsCreated: 0,
        nightUsage: false,
        sessionsStarted: 0,
        lastSession: null,
        sessionStreak: 0,
        counterPickUses: 0,
        profilesViewed: 0,
        buildsViewed: 0,
      };
    }
  });

  const [newAchievement, setNewAchievement] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(ACHIEVEMENTS_KEY, JSON.stringify(achievements));
    } catch (e) {
      console.error("Failed to save achievements:", e);
    }
  }, [achievements]);

  useEffect(() => {
    try {
      localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    } catch (e) {
      console.error("Failed to save stats:", e);
    }
  }, [stats]);

  // Track session start (computed at initialization)
  const sessionInitialized = useRef(false);

  useEffect(() => {
    if (sessionInitialized.current) return;
    sessionInitialized.current = true;
    const now = new Date();
    const hour = now.getHours();
    const isNight = hour >= 0 && hour < 6;

    setStats((prev) => ({
      ...prev,
      sessionsStarted: prev.sessionsStarted + 1,
      nightUsage: prev.nightUsage || isNight,
      lastSession: now.toISOString(),
    }));
  }, []);

  // Check for new achievements (derived from stats + achievements)
  const pendingAchievements = useMemo(() => {
    const result = [];
    ACHIEVEMENTS.forEach((def) => {
      if (!achievements.includes(def.id) && def.condition(stats)) {
        result.push(def);
      }
    });
    return result;
  }, [stats, achievements]);

  useEffect(() => {
    if (pendingAchievements.length > 0) {
      const newIds = pendingAchievements.map((a) => a.id);
      setAchievements((prev) => [...prev, ...newIds]);
      setNewAchievement(pendingAchievements[0]);
    }
  }, [pendingAchievements]);

  // Action trackers
  const trackSearch = useCallback(() => {
    setStats((prev) => ({ ...prev, totalSearches: prev.totalSearches + 1 }));
  }, []);

  const trackFavorite = useCallback(() => {
    setStats((prev) => ({ ...prev, totalFavorites: prev.totalFavorites + 1 }));
  }, []);

  const trackHeroView = useCallback((heroId) => {
    setStats((prev) => {
      const viewedHeroes = prev.viewedHeroes.includes(heroId)
        ? prev.viewedHeroes
        : [...prev.viewedHeroes, heroId];
      return {
        ...prev,
        viewedHeroes,
        uniqueHeroesViewed: viewedHeroes.length,
      };
    });
  }, []);

  const trackTourComplete = useCallback(() => {
    setStats((prev) => ({ ...prev, tourCompleted: true }));
  }, []);

  const trackPresetCreated = useCallback(() => {
    setStats((prev) => ({ ...prev, presetsCreated: prev.presetsCreated + 1 }));
  }, []);

  const trackComparison = useCallback(() => {
    setStats((prev) => ({ ...prev, comparisonsMade: prev.comparisonsMade + 1 }));
  }, []);

  const trackTagCreation = useCallback(() => {
    setStats((prev) => ({ ...prev, tagsCreated: prev.tagsCreated + 1 }));
  }, []);

  const trackNightUsage = useCallback(() => {
    setStats((prev) => ({ ...prev, nightUsage: true }));
  }, []);

  const trackCounterPickUse = useCallback(() => {
    setStats((prev) => ({ ...prev, counterPickUses: prev.counterPickUses + 1 }));
  }, []);

  const trackProfileView = useCallback(() => {
    setStats((prev) => ({ ...prev, profilesViewed: prev.profilesViewed + 1 }));
  }, []);

  const trackBuildView = useCallback(() => {
    setStats((prev) => ({ ...prev, buildsViewed: prev.buildsViewed + 1 }));
  }, []);

  const dismissNewAchievement = useCallback(() => {
    setNewAchievement(null);
  }, []);

  const getAchievementProgress = useCallback(
    (achievementId) => {
      const def = ACHIEVEMENTS.find((a) => a.id === achievementId);
      if (!def) return { current: 0, target: 1, percentage: 0 };

      const current = def.getCurrent(stats);
      const percentage = Math.min((current / def.target) * 100, 100);
      return { current, target: def.target, percentage };
    },
    [stats]
  );

  const getCompletionPercentage = useCallback(() => {
    return (achievements.length / ACHIEVEMENTS.length) * 100;
  }, [achievements.length]);

  return {
    achievements,
    stats,
    newAchievement,
    dismissNewAchievement,
    trackSearch,
    trackFavorite,
    trackHeroView,
    trackTourComplete,
    trackPresetCreated,
    trackComparison,
    trackTagCreation,
    trackNightUsage,
    trackCounterPickUse,
    trackProfileView,
    trackBuildView,
    getAchievementProgress,
    getCompletionPercentage,
  };
}
