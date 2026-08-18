import { useApi } from "../hooks/useApi";
import { useMetaNotifications } from "../hooks/useMetaNotifications";
import { getPatches, getGameStats, getBadgeDistribution } from "../api/deadlockApi";
import { getAttachedApiMeta } from "../api/client";
import { useData } from "../context/DataContext";
import { analyzeWinRate, getGeneralTips, getHeroRole } from "../utils/coachingEngine";
import { PageLoader } from "../components/common/LoadingSkeleton";
import ErrorMessage from "../components/common/ErrorMessage";
import Breadcrumb from "../components/common/Breadcrumb";
import DataFreshness from "../components/common/DataFreshness";
import LazyMount from "../components/common/LazyMount";
import Tour from "../components/common/Tour";
import { useNavigate } from "react-router-dom";
import { useState, useMemo, useCallback } from "react";
import { useTourContext } from "../components/common/TourContext";
import { useAchievements } from "../hooks/useAchievements";
import {
  asArray,
  normalizeTimestamp,
  readStorage,
  readStorageJSON,
  writeStorage,
  writeStorageJSON,
} from "../utils/shared";
import { HomeIcon } from "../components/common/Icon";
import { useI18n } from "../i18n/I18nProvider";
import { formatDate, formatNumber } from "../i18n";
import "./Dashboard.css";

const DASHBOARD_WIDGET_ORDER_KEY = "deadlockcoach_dashboardWidgetOrder";
const DEFAULT_WIDGET_ORDER = ["tierList", "tips", "gameStats", "badgeDist", "patches"];

const readStoredJson = (key, fallback) => {
  const parsed = readStorageJSON(key, fallback);
  if (!Array.isArray(parsed)) return fallback;
  const merged = [...parsed];
  fallback.forEach((widget) => {
    if (!merged.includes(widget)) {
      merged.push(widget);
    }
  });
  return merged;
};

const formatPatchDate = (value) => {
  if (!value) return "—";
  const timestamp = normalizeTimestamp(value);
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime()) ? "—" : formatDate(date);
};

export default function Dashboard() {
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const {
    heroes,
    heroesList: contextHeroesList,
    heroMap,
    heroStats,
    heroStatsList: contextHeroStatsList,
    heroesLoading,
    statsLoading,
    heroesError,
    statsError,
    isOffline,
    refreshAll,
  } = useData();
  const { trackTourComplete } = useAchievements();
  const fetchPatches = useCallback((opts) => getPatches(opts), []);
  const { data: patches, error: patchesError, refetch: refetchPatches } = useApi(fetchPatches);

  const fetchGameStats = useCallback((opts) => getGameStats(undefined, opts), []);
  const {
    data: gameStats,
    error: gameStatsError,
    loading: gameStatsLoading,
    refetch: refetchGameStats,
  } = useApi(fetchGameStats);

  const fetchBadgeDist = useCallback((opts) => getBadgeDistribution(undefined, opts), []);
  const {
    data: badgeDist,
    error: badgeDistError,
    loading: badgeDistLoading,
    refetch: refetchBadgeDist,
  } = useApi(fetchBadgeDist);

  const retryDashboard = useCallback(() => {
    refreshAll();
    refetchPatches();
    refetchGameStats();
    refetchBadgeDist();
  }, [refreshAll, refetchPatches, refetchGameStats, refetchBadgeDist]);

  const { hasNewPatch, latestPatch, dismissPatch, metaChanges, dismissMetaChanges } =
    useMetaNotifications(patches, heroStats);
  const { tourActive, setTourActive } = useTourContext();
  const [tourCompleted, setTourCompleted] = useState(
    () => readStorage("deadlockcoach_tourCompleted", "false") === "true"
  );
  const [tourMode, setTourMode] = useState(
    () => readStorage("deadlockcoach_tourMode", "full") || "full"
  );
  const [customizeMode, setCustomizeMode] = useState(false);
  const [widgetOrder, setWidgetOrder] = useState(() =>
    readStoredJson(DASHBOARD_WIDGET_ORDER_KEY, DEFAULT_WIDGET_ORDER)
  );

  const loading = heroesLoading || statsLoading;
  const coreError = heroesError || statsError;
  const widgetError = patchesError || gameStatsError || badgeDistError;

  const heroesList = useMemo(
    () => (Array.isArray(contextHeroesList) && contextHeroesList.length > 0
      ? contextHeroesList
      : asArray(heroes)),
    [contextHeroesList, heroes]
  );
  const patchesList = useMemo(() => asArray(patches), [patches]);
  const heroStatsList = useMemo(
    () => (Array.isArray(contextHeroStatsList) && contextHeroStatsList.length > 0
      ? contextHeroStatsList
      : asArray(heroStats)),
    [contextHeroStatsList, heroStats]
  );

  const tierList = useMemo(() => {
    const list = [];

    if (heroStatsList.length && heroesList.length) {
      heroStatsList.forEach((stat) => {
        const hero = heroMap[stat.hero_id];
        if (hero && stat.matches > 0) {
          const winRate = (stat.wins / stat.matches) * 100;
          list.push({ ...stat, hero, winRate, tier: analyzeWinRate(winRate) });
        }
      });

      list.sort((a, b) => b.winRate - a.winRate);
    }

    return list;
  }, [heroStatsList, heroesList, heroMap]);

  const tips = useMemo(() => {
    void locale;
    return getGeneralTips();
  }, [locale]);

  const [tierListExpanded, setTierListExpanded] = useState(false);
  const [tierListFilter, setTierListFilter] = useState("all");
  const [tierSearch, setTierSearch] = useState("");

  const filteredTierList = useMemo(() => {
    let list = tierList;
    if (tierListFilter !== "all") {
      list = list.filter((entry) => {
        const heroRole = entry.hero?.name ? getHeroRole(entry.hero.name) : null;
        return heroRole === tierListFilter;
      });
    }
    if (tierSearch.trim()) {
      const q = tierSearch.trim().toLowerCase();
      list = list.filter((entry) => entry.hero?.name?.toLowerCase().includes(q));
    }
    return list;
  }, [tierList, tierListFilter, tierSearch]);

  const tourSteps = [
    {
      id: "search",
      title: t("tour.searchTitle"),
      content: t("tour.searchBody"),
      position: { top: "80px", right: "20px" },
      exercise: "search",
      exerciseTarget: "Haze",
    },
    {
      id: "shortcuts",
      title: t("tour.shortcutsTitle"),
      content: t("tour.shortcutsBody"),
      position: { top: "80px", left: "20px" },
      exercise: "shortcuts",
      exerciseTarget: "?",
    },
    {
      id: "favorites",
      title: t("tour.favoritesTitle"),
      content: t("tour.favoritesBody"),
      position: { top: "300px", left: "20px" },
      exercise: "favorite",
      exerciseTarget: "tier-list",
    },
    {
      id: "filters",
      title: t("tour.filtersTitle"),
      content: t("tour.filtersBody"),
      position: { top: "200px", left: "50%" },
      exercise: "navigate",
      exerciseTarget: "/heroes",
    },
    {
      id: "theme",
      title: t("tour.themeTitle"),
      content: t("tour.themeBody"),
      position: { bottom: "100px", left: "20px" },
      exercise: "theme",
      exerciseTarget: "toggle",
    },
  ];

  const startTour = useCallback(() => {
    setTourMode("full");
    writeStorage("deadlockcoach_tourMode", "full");
    setTourActive(true);
  }, [setTourActive]);

  const startSimpleTour = useCallback(() => {
    setTourMode("simple");
    writeStorage("deadlockcoach_tourMode", "simple");
    setTourActive(true);
  }, [setTourActive]);

  const completeTour = useCallback(() => {
    setTourActive(false);
    setTourCompleted(true);
    writeStorage("deadlockcoach_tourCompleted", "true");
    trackTourComplete();
  }, [setTourActive, trackTourComplete]);

  const skipTour = useCallback(() => {
    setTourActive(false);
    setTourCompleted(true);
    writeStorage("deadlockcoach_tourCompleted", "true");
  }, [setTourActive]);

  // Dashboard customization functions
  const moveWidget = useCallback((fromIndex, toIndex) => {
    setWidgetOrder((prev) => {
      const newOrder = [...prev];
      const [removed] = newOrder.splice(fromIndex, 1);
      newOrder.splice(toIndex, 0, removed);
      writeStorageJSON(DASHBOARD_WIDGET_ORDER_KEY, newOrder);
      return newOrder;
    });
  }, []);

  const handleWidgetDragStart = useCallback(
    (e, index) => {
      if (!customizeMode) return;
      e.dataTransfer.setData("widgetIndex", String(index));
    },
    [customizeMode]
  );

  const handleWidgetDrop = useCallback(
    (e, index) => {
      if (!customizeMode) return;
      const fromIndex = Number.parseInt(e.dataTransfer.getData("widgetIndex"), 10);
      if (Number.isNaN(fromIndex) || fromIndex === index) return;
      moveWidget(fromIndex, index);
    },
    [customizeMode, moveWidget]
  );

  const renderCustomizeControls = (index) =>
    customizeMode ? (
      <div className="widget-customize-controls">
        <div className="widget-drag-handle" aria-hidden="true">
          ⋮⋮
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => moveWidget(index, index - 1)}
          disabled={index === 0}
          aria-label={t("dashboard.moveUp")}
        >
          ↑
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => moveWidget(index, index + 1)}
          disabled={index === widgetOrder.length - 1}
          aria-label={t("dashboard.moveDown")}
        >
          ↓
        </button>
      </div>
    ) : null;

  const resetWidgetOrder = useCallback(() => {
    setWidgetOrder(DEFAULT_WIDGET_ORDER);
    writeStorageJSON(DASHBOARD_WIDGET_ORDER_KEY, DEFAULT_WIDGET_ORDER);
  }, []);

  const tierData = useMemo(() => {
    if (!badgeDist) return [];
    const list = Array.isArray(badgeDist) ? badgeDist : (badgeDist.data || []);
    const sums = {};
    for (let i = 1; i <= 11; i++) {
      sums[i] = 0;
    }
    list.forEach((item) => {
      const tier = Math.floor(item.badge_level / 10);
      if (sums[tier] !== undefined) {
        sums[tier] += item.total_matches;
      }
    });

    return Object.keys(sums).map((tierNum) => {
      const tier = Number(tierNum);
      return {
        tier,
        name: t(`ranks.${tier}`) || t("ranks.numbered", { tier }),
        matches: sums[tier],
      };
    });
  }, [badgeDist, t]);

  const showInitialLoader =
    loading && !heroesList.length && !heroStatsList.length && !patchesList.length;
  const topHero = tierList[0];
  const topPatch = patchesList[0];

  const dataFreshnessTs = useMemo(() => {
    const metas = [heroes, heroStats, patches]
      .map((payload) => getAttachedApiMeta(payload)?.fetchedAt)
      .filter((ts) => Number.isFinite(ts));
    if (metas.length === 0) return null;
    return Math.max(...metas);
  }, [heroes, heroStats, patches]);

  if (coreError && !heroesList.length && !heroStatsList.length && !loading)
    return (
      <div className="page-content animate-in">
        <ErrorMessage error={coreError} onRetry={retryDashboard} />
      </div>
    );

  return (
    <div className="page-content animate-in">
      {showInitialLoader && <PageLoader />}
      {hasNewPatch && latestPatch && (
        <div className="patch-notification glass-card">
          <span className="patch-notification-icon">📢</span>
          <div className="patch-notification-content">
            <strong>{t("dashboard.newPatch")}</strong> {latestPatch.title}
          </div>
          <button className="btn btn-ghost btn-sm" onClick={dismissPatch}>
            ✕
          </button>
        </div>
      )}
      {metaChanges.length > 0 && (
        <div className="meta-changes-notification glass-card">
          <span className="patch-notification-icon">📊</span>
          <div className="patch-notification-content">
            <strong>{t("dashboard.metaChanges")}</strong>
            <div className="meta-changes-list">
              {metaChanges.slice(0, 3).map((change, i) => {
                const hero = heroMap[change.heroId];
                return (
                  <span key={i} className="meta-change-item">
                    {hero?.name || t("common.unknownHero", { id: change.heroId })}{" "}
                    <span className={change.type === "buff" ? "positive" : "negative"}>
                      {change.diff > 0 ? "+" : ""}
                      {change.diff.toFixed(1)}%
                    </span>
                  </span>
                );
              })}
            </div>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={dismissMetaChanges}>
            ✕
          </button>
        </div>
      )}
      <Breadcrumb items={[{ label: t("nav.home") }]} />
      <div className="catalog-header">
        <div className="catalog-heading">
          <h1>
            <HomeIcon className="catalog-title-icon" size={28} />
            {t("dashboard.title")}
          </h1>
          <p>{t("dashboard.subtitle")}</p>
          <div className="dashboard-status-bar">
            {isOffline && (
              <span className="dashboard-status-chip offline" role="status">
                {t("offline.chip")}
              </span>
            )}
            {dataFreshnessTs && <DataFreshness timestamp={dataFreshnessTs} />}
            {(coreError || widgetError) && !isOffline && (
              <span className="dashboard-status-chip warn" role="status">
                {t("dashboard.partialWarn")}
              </span>
            )}
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={retryDashboard}
              disabled={loading}
              aria-label={t("dashboard.refreshAria")}
            >
              {t("common.refresh")}
            </button>
          </div>
        </div>
        <div className="catalog-actions">
          {!tourCompleted && (
            <div className="tour-buttons">
              <button className="btn btn-primary btn-sm" onClick={startTour}>
                {t("dashboard.fullTour")}
              </button>
              <button className="btn btn-ghost btn-sm" onClick={startSimpleTour}>
                {t("dashboard.quickTour")}
              </button>
            </div>
          )}
          <button
            className={`btn btn-ghost btn-sm ${customizeMode ? "active" : ""}`}
            onClick={() => setCustomizeMode(!customizeMode)}
            aria-pressed={customizeMode}
            aria-label={customizeMode ? t("dashboard.customizeOn") : t("dashboard.customizeOff")}
          >
            {customizeMode ? t("dashboard.customizeExit") : t("dashboard.customize")}
          </button>
        </div>
      </div>

      {customizeMode && (
        <div className="dashboard-customization-bar glass-card">
          <span>{t("dashboard.customizeHint")}</span>
          <button className="btn btn-ghost btn-sm" onClick={resetWidgetOrder}>
            {t("dashboard.resetOrder")}
          </button>
        </div>
      )}

      <div
        className="dashboard-summary grid-stats stagger-children"
        style={{ marginBottom: "var(--space-xl)" }}
        aria-label={t("dashboard.summary")}
      >
        <div className="glass-card stat-card glow-amber">
          <span className="stat-label">{t("dashboard.roster")}</span>
          <span className="stat-value accent">{heroesList.length}</span>
        </div>
        <button
          type="button"
          className="glass-card stat-card glow-cyan dashboard-stat-button"
          disabled={!topHero}
          onClick={() => topHero && navigate(`/heroes/${topHero.hero_id}`)}
          aria-label={
            topHero
              ? t("dashboard.viewTop", { name: topHero.hero?.name })
              : t("dashboard.noTop")
          }
        >
          <span className="stat-label">{t("dashboard.topWinRate")}</span>
          <span className="stat-value positive">{topHero?.hero?.name || "—"}</span>
          {topHero && (
            <span className="dashboard-stat-sub positive">{topHero.winRate.toFixed(1)}%</span>
          )}
        </button>
        <div className="glass-card stat-card">
          <span className="stat-label">{t("dashboard.patchesCount")}</span>
          <span className="stat-value">{patchesList.length || "—"}</span>
        </div>
        <div className="glass-card stat-card">
          <span className="stat-label">{t("dashboard.lastPatch")}</span>
          <span className="stat-value">{topPatch?.title || "—"}</span>
          {topPatch?.created_at && (
            <span style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>
              {formatPatchDate(topPatch.created_at)}
            </span>
          )}
        </div>
      </div>

      {/* Main Grid — heavy widgets mount when near viewport */}
      <div className="dashboard-grid">
        {widgetOrder.map((widgetId, index) => {
          if (widgetId === "tierList") {
            return (
              <LazyMount key="tierList" force={customizeMode} minHeight={420}>
              <div
                className={`glass-card dashboard-tier-list ${customizeMode ? "dashboard-widget-draggable" : ""}`}
                draggable={customizeMode}
                onDragStart={(e) => handleWidgetDragStart(e, index)}
                onDragOver={(e) => customizeMode && e.preventDefault()}
                onDrop={(e) => handleWidgetDrop(e, index)}
              >
                {renderCustomizeControls(index)}
                <div className="section-title">
                  <h2>{t("dashboard.tierList")}</h2>
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => setTierListExpanded(!tierListExpanded)}
                    aria-label={tierListExpanded ? t("dashboard.collapse") : t("dashboard.expand")}
                    title={tierListExpanded ? t("dashboard.showLess") : t("dashboard.showMore")}
                  >
                    {tierListExpanded ? "◀" : "▶"}
                  </button>
                </div>
                <div className="tier-list-filters" role="tablist" aria-label={t("dashboard.filterRoles")}>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tierListFilter === "all"}
                    className={`tab ${tierListFilter === "all" ? "active" : ""}`}
                    onClick={() => setTierListFilter("all")}
                  >
                    {t("common.all")}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tierListFilter === "carries"}
                    className={`tab ${tierListFilter === "carries" ? "active" : ""}`}
                    onClick={() => setTierListFilter("carries")}
                  >
                    {t("roles.carryIcon")}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tierListFilter === "tanks"}
                    className={`tab ${tierListFilter === "tanks" ? "active" : ""}`}
                    onClick={() => setTierListFilter("tanks")}
                  >
                    {t("roles.tankIcon")}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tierListFilter === "supports"}
                    className={`tab ${tierListFilter === "supports" ? "active" : ""}`}
                    onClick={() => setTierListFilter("supports")}
                  >
                    {t("roles.supportIcon")}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tierListFilter === "assassins"}
                    className={`tab ${tierListFilter === "assassins" ? "active" : ""}`}
                    onClick={() => setTierListFilter("assassins")}
                  >
                    {t("roles.assassinIcon")}
                  </button>
                </div>
                <div className="tier-list-search">
                  <input
                    type="search"
                    className="input"
                    placeholder={t("dashboard.searchPlaceholder")}
                    value={tierSearch}
                    onChange={(e) => setTierSearch(e.target.value)}
                    aria-label={t("dashboard.searchAria")}
                  />
                </div>
                <div className="tier-list-content">
                  {filteredTierList.length === 0 ? (
                    <p className="tier-list-empty">{t("dashboard.emptyFilter")}</p>
                  ) : (
                    filteredTierList.slice(0, tierListExpanded ? 50 : 15).map((entry, i) => (
                      <button
                        key={entry.hero_id}
                        type="button"
                        className="tier-row"
                        onClick={() => navigate(`/heroes/${entry.hero_id}`)}
                        aria-label={t("dashboard.viewHero", { name: entry.hero.name })}
                      >
                        <span className="tier-rank">#{i + 1}</span>
                        <div
                          className="tier-badge"
                          style={{ background: entry.tier.color, color: "#0a0a0f" }}
                        >
                          {entry.tier.tier}
                        </div>
                        <span className="tier-hero-name">{entry.hero.name}</span>
                        <span
                          className={`tier-winrate ${entry.winRate >= 50 ? "positive" : "negative"}`}
                        >
                          {entry.winRate.toFixed(1)}%
                        </span>
                        <span className="tier-matches">{entry.matches.toLocaleString()}</span>
                      </button>
                    ))
                  )}
                </div>
              </div>
              </LazyMount>
            );
          } else if (widgetId === "tips") {
            return (
              <LazyMount key="tips" force={customizeMode} minHeight={280}>
              <div
                className={`glass-card dashboard-tips ${customizeMode ? "dashboard-widget-draggable" : ""}`}
                draggable={customizeMode}
                onDragStart={(e) => handleWidgetDragStart(e, index)}
                onDragOver={(e) => customizeMode && e.preventDefault()}
                onDrop={(e) => handleWidgetDrop(e, index)}
              >
                {renderCustomizeControls(index)}
                <div className="section-title">
                  <h2>{t("dashboard.tips")}</h2>
                </div>
                <div className="tips-list">
                  {tips.map((tip, i) => (
                    <div key={i} className="tip-card">
                      <span className="tip-icon">{tip.icon}</span>
                      <div className="tip-content">
                        <h5>{tip.title}</h5>
                        <p>{tip.text}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              </LazyMount>
            );
          } else if (widgetId === "gameStats") {
            const stats = Array.isArray(gameStats) ? gameStats[0] : gameStats;
            return (
              <LazyMount key="gameStats" force={customizeMode} minHeight={300}>
              <div
                className={`glass-card dashboard-game-stats ${customizeMode ? "dashboard-widget-draggable" : ""}`}
                draggable={customizeMode}
                onDragStart={(e) => handleWidgetDragStart(e, index)}
                onDragOver={(e) => customizeMode && e.preventDefault()}
                onDrop={(e) => handleWidgetDrop(e, index)}
              >
                {renderCustomizeControls(index)}
                <div className="section-title">
                  <h2>{t("dashboard.telemetry")}</h2>
                </div>
                {gameStatsLoading ? (
                  <div className="loading-dots">{t("dashboard.loadingTelemetry")}</div>
                ) : stats ? (
                  <div className="game-stats-grid">
                    <div className="game-stat-item">
                      <span className="game-stat-icon">🎮</span>
                      <div className="game-stat-info">
                        <span className="game-stat-lbl">{t("dashboard.analyzedMatches")}</span>
                        <span className="game-stat-val">
                          {Number.isFinite(Number(stats.total_matches))
                            ? formatNumber(stats.total_matches)
                            : "—"}
                        </span>
                      </div>
                    </div>
                    <div className="game-stat-item">
                      <span className="game-stat-icon">👥</span>
                      <div className="game-stat-info">
                        <span className="game-stat-lbl">{t("dashboard.activePlayers")}</span>
                        <span className="game-stat-val">
                          {Number.isFinite(Number(stats.total_players))
                            ? formatNumber(stats.total_players)
                            : "—"}
                        </span>
                      </div>
                    </div>
                    <div className="game-stat-item">
                      <span className="game-stat-icon">⏱️</span>
                      <div className="game-stat-info">
                        <span className="game-stat-lbl">{t("dashboard.avgDuration")}</span>
                        <span className="game-stat-val">
                          {Number.isFinite(Number(stats.avg_duration_s))
                            ? `${Math.floor(Number(stats.avg_duration_s) / 60)}m ${Math.floor(Number(stats.avg_duration_s) % 60)}s`
                            : "—"}
                        </span>
                      </div>
                    </div>
                    <div className="game-stat-item">
                      <span className="game-stat-icon">☠️</span>
                      <div className="game-stat-info">
                        <span className="game-stat-lbl">{t("dashboard.avgKda")}</span>
                        <span className="game-stat-val">
                          {Number.isFinite(Number(stats.avg_kills)) &&
                          Number.isFinite(Number(stats.avg_deaths)) &&
                          Number.isFinite(Number(stats.avg_assists))
                            ? `${Number(stats.avg_kills).toFixed(1)}/${Number(stats.avg_deaths).toFixed(1)}/${Number(stats.avg_assists).toFixed(1)}`
                            : "—"}
                        </span>
                      </div>
                    </div>
                    <div className="game-stat-item">
                      <span className="game-stat-icon">🎯</span>
                      <div className="game-stat-info">
                        <span className="game-stat-lbl">{t("dashboard.accuracy")}</span>
                        <span className="game-stat-val">
                          {Number.isFinite(Number(stats.avg_accuracy))
                            ? `${(Number(stats.avg_accuracy) * 100).toFixed(1)}%`
                            : "—"}
                        </span>
                      </div>
                    </div>
                    <div className="game-stat-item">
                      <span className="game-stat-icon">🏃</span>
                      <div className="game-stat-info">
                        <span className="game-stat-lbl">{t("dashboard.abandon")}</span>
                        <span className="game-stat-val">
                          {Number.isFinite(Number(stats.abandon_rate))
                            ? `${(Number(stats.abandon_rate) * 100).toFixed(2)}%`
                            : "—"}
                        </span>
                      </div>
                    </div>
                    <div className="game-stat-full-item">
                      <span className="game-stat-lbl">{t("dashboard.sideBalance")}</span>
                      <div className="winrate-bar-container">
                        {Number(stats.total_matches) > 0 ? (
                          <>
                            <div
                              className="winrate-bar amber"
                              style={{
                                width: `${((Number(stats.team0_wins) || 0) / Number(stats.total_matches)) * 100}%`,
                              }}
                            >
                              {t("common.amber")}:{" "}
                              {(
                                ((Number(stats.team0_wins) || 0) / Number(stats.total_matches)) *
                                100
                              ).toFixed(1)}
                              %
                            </div>
                            <div
                              className="winrate-bar sapphire"
                              style={{
                                width: `${((Number(stats.team1_wins) || 0) / Number(stats.total_matches)) * 100}%`,
                              }}
                            >
                              {t("common.sapphire")}:{" "}
                              {(
                                ((Number(stats.team1_wins) || 0) / Number(stats.total_matches)) *
                                100
                              ).toFixed(1)}
                              %
                            </div>
                          </>
                        ) : (
                          <span>—</span>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <p style={{ color: "var(--text-muted)" }}>{t("dashboard.noTelemetry")}</p>
                )}
              </div>
              </LazyMount>
            );
          } else if (widgetId === "badgeDist") {
            const totalMatchesDist = tierData.reduce((acc, curr) => acc + curr.matches, 0);
            const maxMatches = Math.max(...tierData.map((t) => t.matches), 1);
            return (
              <LazyMount key="badgeDist" force={customizeMode} minHeight={320}>
              <div
                className={`glass-card dashboard-badge-dist ${customizeMode ? "dashboard-widget-draggable" : ""}`}
                draggable={customizeMode}
                onDragStart={(e) => handleWidgetDragStart(e, index)}
                onDragOver={(e) => customizeMode && e.preventDefault()}
                onDrop={(e) => handleWidgetDrop(e, index)}
              >
                {renderCustomizeControls(index)}
                <div className="section-title">
                  <h2>{t("dashboard.ranks")}</h2>
                </div>
                {badgeDistLoading ? (
                  <div className="loading-dots">{t("dashboard.loadingDist")}</div>
                ) : tierData.length > 0 ? (
                  <div className="badge-dist-container">
                    <p className="badge-dist-subtitle">{t("dashboard.ranksSubtitle")}</p>
                    <div className="badge-chart">
                      {tierData.map((rank) => {
                        const pct = totalMatchesDist > 0 ? (rank.matches / totalMatchesDist * 100).toFixed(1) : 0;
                        const heightPct = (rank.matches / maxMatches * 100).toFixed(1);
                        const hue = 200 + (rank.tier * 15);
                        return (
                          <div key={rank.tier} className="badge-bar-col">
                            <div className="badge-bar-wrapper">
                              <div
                                className="badge-bar-fill"
                                style={{
                                  height: `${heightPct}%`,
                                  background: `linear-gradient(to top, hsla(${hue}, 85%, 45%, 0.4), hsla(${hue}, 95%, 60%, 0.8))`
                                }}
                              >
                                <span className="badge-bar-tooltip">
                                  <strong>{t("dashboard.rankTooltip", { name: rank.name, tier: rank.tier })}</strong>
                                  <br />
                                  {t("dashboard.rankMatches", { pct, count: formatNumber(rank.matches) })}
                                </span>
                              </div>
                            </div>
                            <span className="badge-bar-label" title={rank.name}>{rank.name.substring(0, 3)}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <p style={{ color: "var(--text-muted)" }}>{t("dashboard.noDist")}</p>
                )}
              </div>
              </LazyMount>
            );
          } else if (widgetId === "patches") {
            return (
              <LazyMount key="patches" force={customizeMode} minHeight={260}>
              <div
                className={`glass-card dashboard-patches ${customizeMode ? "dashboard-widget-draggable" : ""}`}
                draggable={customizeMode}
                onDragStart={(e) => handleWidgetDragStart(e, index)}
                onDragOver={(e) => customizeMode && e.preventDefault()}
                onDrop={(e) => handleWidgetDrop(e, index)}
              >
                {renderCustomizeControls(index)}
                <div className="section-title">
                  <h2>{t("dashboard.patches")}</h2>
                </div>
                <div className="patches-list">
                  {patchesList.length > 0 ? (
                    patchesList.slice(0, 5).map((patch, i) => (
                      <div key={i} className="patch-item">
                        <span className="patch-date">{formatPatchDate(patch.created_at)}</span>
                        <span className="patch-title">{patch.title}</span>
                      </div>
                    ))
                  ) : (
                    <p style={{ color: "var(--text-muted)" }}>{t("dashboard.noPatches")}</p>
                  )}
                </div>
              </div>
              </LazyMount>
            );
          }
          return null;
        })}
      </div>
      <Tour
        steps={tourMode === "simple" ? tourSteps.slice(0, 2) : tourSteps}
        isActive={tourActive}
        onComplete={completeTour}
        onSkip={skipTour}
      />
    </div>
  );
}
