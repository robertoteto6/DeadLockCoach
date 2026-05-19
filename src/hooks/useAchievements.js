import { useState, useEffect, useCallback } from "react";

const ACHIEVEMENTS_KEY = "deadlockcoach_achievements";
const STATS_KEY = "deadlockcoach_stats";

// Achievement definitions
export const ACHIEVEMENTS = [
  {
    id: "first_search",
    name: "Primera Búsqueda",
    description: "Realiza tu primera búsqueda",
    icon: "🔍",
    condition: (stats) => stats.totalSearches >= 1,
  },
  {
    id: "search_master",
    name: "Maestro de Búsqueda",
    description: "Realiza 50 búsquedas",
    icon: "🔎",
    condition: (stats) => stats.totalSearches >= 50,
  },
  {
    id: "search_legend",
    name: "Leyenda de Búsqueda",
    description: "Realiza 200 búsquedas",
    icon: "🌟",
    condition: (stats) => stats.totalSearches >= 200,
  },
  {
    id: "first_favorite",
    name: "Primer Favorito",
    description: "Añade tu primer favorito",
    icon: "⭐",
    condition: (stats) => stats.totalFavorites >= 1,
  },
  {
    id: "collector",
    name: "Coleccionista",
    description: "Añade 10 favoritos",
    icon: "🏆",
    condition: (stats) => stats.totalFavorites >= 10,
  },
  {
    id: "hero_explorer",
    name: "Explorador de Héroes",
    description: "Visualiza 20 héroes diferentes",
    icon: "🗺️",
    condition: (stats) => stats.uniqueHeroesViewed >= 20,
  },
  {
    id: "hero_master",
    name: "Maestro de Héroes",
    description: "Visualiza todos los héroes",
    icon: "🎖️",
    condition: (stats) => stats.uniqueHeroesViewed >= 50,
  },
  {
    id: "tour_complete",
    name: "Tour Completo",
    description: "Completa el tour del tour",
    icon: "🎯",
    condition: (stats) => stats.tourCompleted,
  },
  {
    id: "preset_creator",
    name: "Creador de Presets",
    description: "Crea 5 presets de filtros",
    icon: "📋",
    condition: (stats) => stats.presetsCreated >= 5,
  },
  {
    id: "preset_master",
    name: "Maestro de Presets",
    description: "Crea 20 presets de filtros",
    icon: "📊",
    condition: (stats) => stats.presetsCreated >= 20,
  },
  {
    id: "comparison_king",
    name: "Rey de la Comparación",
    description: "Realiza 10 comparaciones",
    icon: "⚖️",
    condition: (stats) => stats.comparisonsMade >= 10,
  },
  {
    id: "tag_master",
    name: "Maestro de Etiquetas",
    description: "Crea 10 etiquetas personalizadas",
    icon: "🏷️",
    condition: (stats) => stats.tagsCreated >= 10,
  },
  {
    id: "night_owl",
    name: "Búho Nocturno",
    description: "Usa la app en modo oscuro",
    icon: "🦉",
    condition: (stats) => stats.nightUsage,
  },
  {
    id: "session_streak",
    name: "Racha de Sesiones",
    description: "Inicia sesión 7 días seguidos",
    icon: "🔥",
    condition: (stats) => stats.sessionStreak >= 7,
  },
  {
    id: "counter_pick_master",
    name: "Maestro de Counter-Picks",
    description: "Usa el asesor de counter-picks 20 veces",
    icon: "🛡️",
    condition: (stats) => stats.counterPickUses >= 20,
  },
  {
    id: "profile_stalker",
    name: "Perseguidor de Perfiles",
    description: "Visualiza 10 perfiles de jugadores diferentes",
    icon: "👤",
    condition: (stats) => stats.profilesViewed >= 10,
  },
  {
    id: "build_explorer",
    name: "Explorador de Builds",
    description: "Visualiza 50 builds diferentes",
    icon: "🔧",
    condition: (stats) => stats.buildsViewed >= 50,
  },
];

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

  // Track session start
  useEffect(() => {
    setStats((prev) => {
      const now = new Date();
      const hour = now.getHours();
      const isNight = hour >= 0 && hour < 6;

      return {
        ...prev,
        sessionsStarted: prev.sessionsStarted + 1,
        nightUsage: prev.nightUsage || isNight,
        lastSession: now.toISOString(),
      };
    });
  }, []);

  // Check for new achievements
  useEffect(() => {
    const newAchievements = [];
    ACHIEVEMENTS.forEach((def) => {
      if (!achievements.includes(def.id) && def.condition(stats)) {
        newAchievements.push(def);
      }
    });

    if (newAchievements.length > 0) {
      const newIds = newAchievements.map((a) => a.id);
      setAchievements((prev) => [...prev, ...newIds]);
      setNewAchievement(newAchievements[0]);
    }
  }, [stats, achievements]);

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

      if (achievementId === "first_search")
        return {
          current: Math.min(stats.totalSearches, 1),
          target: 1,
          percentage: Math.min(stats.totalSearches, 1) * 100,
        };
      if (achievementId === "search_master")
        return {
          current: stats.totalSearches,
          target: 50,
          percentage: (stats.totalSearches / 50) * 100,
        };
      if (achievementId === "search_legend")
        return {
          current: stats.totalSearches,
          target: 200,
          percentage: (stats.totalSearches / 200) * 100,
        };
      if (achievementId === "first_favorite")
        return {
          current: Math.min(stats.totalFavorites, 1),
          target: 1,
          percentage: Math.min(stats.totalFavorites, 1) * 100,
        };
      if (achievementId === "collector")
        return {
          current: stats.totalFavorites,
          target: 10,
          percentage: (stats.totalFavorites / 10) * 100,
        };
      if (achievementId === "hero_explorer")
        return {
          current: stats.uniqueHeroesViewed,
          target: 20,
          percentage: (stats.uniqueHeroesViewed / 20) * 100,
        };
      if (achievementId === "hero_master")
        return {
          current: stats.uniqueHeroesViewed,
          target: 50,
          percentage: (stats.uniqueHeroesViewed / 50) * 100,
        };
      if (achievementId === "tour_complete")
        return {
          current: stats.tourCompleted ? 1 : 0,
          target: 1,
          percentage: stats.tourCompleted ? 100 : 0,
        };
      if (achievementId === "preset_creator")
        return {
          current: stats.presetsCreated,
          target: 5,
          percentage: (stats.presetsCreated / 5) * 100,
        };
      if (achievementId === "preset_master")
        return {
          current: stats.presetsCreated,
          target: 20,
          percentage: (stats.presetsCreated / 20) * 100,
        };
      if (achievementId === "comparison_king")
        return {
          current: stats.comparisonsMade,
          target: 10,
          percentage: (stats.comparisonsMade / 10) * 100,
        };
      if (achievementId === "tag_master")
        return {
          current: stats.tagsCreated,
          target: 10,
          percentage: (stats.tagsCreated / 10) * 100,
        };
      if (achievementId === "night_owl")
        return {
          current: stats.nightUsage ? 1 : 0,
          target: 1,
          percentage: stats.nightUsage ? 100 : 0,
        };
      if (achievementId === "session_streak")
        return {
          current: stats.sessionStreak,
          target: 7,
          percentage: (stats.sessionStreak / 7) * 100,
        };
      if (achievementId === "counter_pick_master")
        return {
          current: stats.counterPickUses,
          target: 20,
          percentage: (stats.counterPickUses / 20) * 100,
        };
      if (achievementId === "profile_stalker")
        return {
          current: stats.profilesViewed,
          target: 10,
          percentage: (stats.profilesViewed / 10) * 100,
        };
      if (achievementId === "build_explorer")
        return {
          current: stats.buildsViewed,
          target: 50,
          percentage: (stats.buildsViewed / 50) * 100,
        };

      return { current: 0, target: 1, percentage: 0 };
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
