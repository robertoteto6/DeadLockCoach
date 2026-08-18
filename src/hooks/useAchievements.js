/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { t } from "../i18n";
import { readStorageJSON, writeStorageJSON } from "../utils/shared";

const ACHIEVEMENTS_KEY = "deadlockcoach_achievements";
const STATS_KEY = "deadlockcoach_stats";

const ACHIEVEMENT_META = {
  first_search: { name: "Primera Búsqueda", description: "Realiza tu primera búsqueda", icon: "🔍" },
  search_master: { name: "Maestro de Búsqueda", description: "Realiza 50 búsquedas", icon: "🔎" },
  search_legend: { name: "Leyenda de Búsqueda", description: "Realiza 200 búsquedas", icon: "🌟" },
  first_favorite: { name: "Primer Favorito", description: "Añade tu primer favorito", icon: "⭐" },
  collector: { name: "Coleccionista", description: "Añade 10 favoritos", icon: "🏆" },
  hero_explorer: { name: "Explorador de Héroes", description: "Visualiza 20 héroes diferentes", icon: "🗺️" },
  hero_master: { name: "Maestro de Héroes", description: "Visualiza todos los héroes", icon: "🎖️" },
  tour_complete: { name: "Tour Completo", description: "Completa el tour guiado", icon: "🎯" },
  preset_creator: { name: "Creador de Presets", description: "Crea 5 presets de filtros", icon: "📋" },
  preset_master: { name: "Maestro de Presets", description: "Crea 20 presets de filtros", icon: "📊" },
  comparison_king: { name: "Rey de la Comparación", description: "Realiza 10 comparaciones", icon: "⚖️" },
  tag_master: { name: "Maestro de Etiquetas", description: "Crea 10 etiquetas personalizadas", icon: "🏷️" },
  night_owl: { name: "Búho Nocturno", description: "Usa la app por la noche (00:00 - 06:00)", icon: "🦉" },
  session_streak: { name: "Racha de Sesiones", description: "Inicia sesión 7 días seguidos", icon: "🔥" },
  counter_pick_master: { name: "Maestro de Counter-Picks", description: "Usa el asesor de counter-picks 20 veces", icon: "🛡️" },
  profile_stalker: { name: "Perseguidor de Perfiles", description: "Visualiza 10 perfiles de jugadores diferentes", icon: "👤" },
  build_explorer: { name: "Explorador de Builds", description: "Visualiza 50 builds diferentes", icon: "🔧" },
};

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

const DEFAULT_STATS = {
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

const normalizeNumber = (value) => (Number.isFinite(value) && value >= 0 ? value : 0);

const normalizeAchievements = (value) => (
  Array.isArray(value) ? value.filter((id) => typeof id === "string") : []
);

const normalizeStats = (value) => {
  const raw = value && typeof value === "object" ? value : {};
  const viewedHeroes = Array.isArray(raw.viewedHeroes)
    ? raw.viewedHeroes.filter((id) => Number.isFinite(id) || typeof id === "string")
    : [];

  return {
    ...DEFAULT_STATS,
    ...raw,
    totalSearches: normalizeNumber(raw.totalSearches),
    totalFavorites: normalizeNumber(raw.totalFavorites),
    viewedHeroes,
    uniqueHeroesViewed: viewedHeroes.length,
    tourCompleted: Boolean(raw.tourCompleted),
    presetsCreated: normalizeNumber(raw.presetsCreated),
    comparisonsMade: normalizeNumber(raw.comparisonsMade),
    tagsCreated: normalizeNumber(raw.tagsCreated),
    nightUsage: Boolean(raw.nightUsage),
    sessionsStarted: normalizeNumber(raw.sessionsStarted),
    lastSession: typeof raw.lastSession === "string" ? raw.lastSession : null,
    sessionStreak: normalizeNumber(raw.sessionStreak),
    counterPickUses: normalizeNumber(raw.counterPickUses),
    profilesViewed: normalizeNumber(raw.profilesViewed),
    buildsViewed: normalizeNumber(raw.buildsViewed),
  };
};

function getLocalDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(date, days) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function getNextSessionStreak(lastSession, currentDate, previousStreak) {
  if (!lastSession) return 1;

  const previousDate = new Date(lastSession);
  if (Number.isNaN(previousDate.getTime())) return 1;

  const currentKey = getLocalDateKey(currentDate);
  const previousKey = getLocalDateKey(previousDate);
  if (currentKey === previousKey) return previousStreak || 1;

  const yesterdayKey = getLocalDateKey(addDays(currentDate, -1));
  return previousKey === yesterdayKey ? (previousStreak || 0) + 1 : 1;
}

function resolveAchievementTarget(def, heroCount = 0) {
  if (def.id === "hero_master" && Number(heroCount) > 0) {
    return Number(heroCount);
  }
  return def.target;
}

export function getAchievementCopy(id) {
  return {
    name: t(`achievements.items.${id}.name`),
    description: t(`achievements.items.${id}.description`),
    icon: ACHIEVEMENT_META[id]?.icon || "🔧",
  };
}

export const ACHIEVEMENTS = ACHIEVEMENT_DEFS.map((def) => {
  const meta = ACHIEVEMENT_META[def.id] || { name: def.id, description: "", icon: "🔧" };
  return {
    id: def.id,
    get name() {
      return t(`achievements.items.${def.id}.name`) || meta.name;
    },
    get description() {
      return t(`achievements.items.${def.id}.description`) || meta.description;
    },
    icon: meta.icon,
    condition: (stats, heroCount) => def.getCurrent(stats) >= resolveAchievementTarget(def, heroCount),
    target: def.target,
    getCurrent: def.getCurrent,
  };
});

export function useAchievements(options = {}) {
  const heroCount = Number(options.heroCount) > 0 ? Number(options.heroCount) : 0;
  const [achievements, setAchievements] = useState(() => normalizeAchievements(readStorageJSON(ACHIEVEMENTS_KEY, [])));

  const [stats, setStats] = useState(() =>
    normalizeStats(readStorageJSON(STATS_KEY, DEFAULT_STATS))
  );

  const [newAchievement, setNewAchievement] = useState(null);

  useEffect(() => {
    writeStorageJSON(ACHIEVEMENTS_KEY, achievements);
  }, [achievements]);

  useEffect(() => {
    writeStorageJSON(STATS_KEY, stats);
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
      sessionsStarted: normalizeNumber(prev.sessionsStarted) + 1,
      nightUsage: prev.nightUsage || isNight,
      sessionStreak: getNextSessionStreak(
        prev.lastSession,
        now,
        normalizeNumber(prev.sessionStreak)
      ),
      lastSession: now.toISOString(),
    }));
  }, []);

  // Check for new achievements (derived from stats + achievements)
  const pendingAchievements = useMemo(() => {
    const result = [];
    ACHIEVEMENTS.forEach((def) => {
      if (!achievements.includes(def.id) && def.condition(stats, heroCount)) {
        result.push(def);
      }
    });
    return result;
  }, [stats, achievements, heroCount]);

  useEffect(() => {
    if (pendingAchievements.length > 0) {
      const newIds = pendingAchievements.map((a) => a.id);
      setAchievements((prev) => [...normalizeAchievements(prev), ...newIds]);
      setNewAchievement(pendingAchievements[0]);
    }
  }, [pendingAchievements]);

  const trackIncrement = useCallback((field) => {
    setStats((prev) => ({ ...normalizeStats(prev), [field]: normalizeNumber(prev[field]) + 1 }));
  }, []);

  const trackBoolean = useCallback((field) => {
    setStats((prev) => ({ ...normalizeStats(prev), [field]: true }));
  }, []);

  const trackSearch = useCallback(() => trackIncrement("totalSearches"), [trackIncrement]);
  const trackFavorite = useCallback(() => trackIncrement("totalFavorites"), [trackIncrement]);
  const trackPresetCreated = useCallback(() => trackIncrement("presetsCreated"), [trackIncrement]);
  const trackComparison = useCallback(() => trackIncrement("comparisonsMade"), [trackIncrement]);
  const trackTagCreation = useCallback(() => trackIncrement("tagsCreated"), [trackIncrement]);
  const trackCounterPickUse = useCallback(() => trackIncrement("counterPickUses"), [trackIncrement]);
  const trackProfileView = useCallback(() => trackIncrement("profilesViewed"), [trackIncrement]);
  const trackBuildView = useCallback(() => trackIncrement("buildsViewed"), [trackIncrement]);
  const trackTourComplete = useCallback(() => trackBoolean("tourCompleted"), [trackBoolean]);
  const trackNightUsage = useCallback(() => trackBoolean("nightUsage"), [trackBoolean]);

  const trackHeroView = useCallback((heroId) => {
    setStats((prev) => {
      const normalized = normalizeStats(prev);
      if (normalized.viewedHeroes.includes(heroId)) return normalized;
      const viewedHeroes = [...normalized.viewedHeroes, heroId];
      return { ...normalized, viewedHeroes, uniqueHeroesViewed: viewedHeroes.length };
    });
  }, []);

  const dismissNewAchievement = useCallback(() => {
    setNewAchievement(null);
  }, []);

  const getAchievementProgress = useCallback(
    (achievementId) => {
      const def = ACHIEVEMENTS.find((a) => a.id === achievementId);
      if (!def) return { current: 0, target: 1, percentage: 0 };

      const current = def.getCurrent(stats);
      const target = resolveAchievementTarget(def, heroCount);
      const percentage = Math.min((current / target) * 100, 100);
      return { current, target, percentage };
    },
    [stats, heroCount]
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
