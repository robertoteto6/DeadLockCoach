import { useApi } from "../hooks/useApi";
import { useMetaNotifications } from "../hooks/useMetaNotifications";
import { getPatches, getGameStats, getBadgeDistribution } from "../api/deadlockApi";
import { useData } from "../context/DataContext";
import { analyzeWinRate, getGeneralTips, getHeroRole } from "../utils/coachingEngine";
import { PageLoader } from "../components/common/LoadingSkeleton";
import ErrorMessage from "../components/common/ErrorMessage";
import Breadcrumb from "../components/common/Breadcrumb";
import Tour from "../components/common/Tour";
import { useNavigate } from "react-router-dom";
import { useState, useMemo, useCallback } from "react";
import { useTourContext } from "../components/common/TourContext";
import { useAchievements } from "../hooks/useAchievements";
import "./Dashboard.css";

const DASHBOARD_WIDGET_ORDER_KEY = "deadlockcoach_dashboardWidgetOrder";
const DEFAULT_WIDGET_ORDER = ["tierList", "tips", "gameStats", "badgeDist", "patches"];

const readStoredValue = (key, fallback) => {
  if (typeof window === "undefined") return fallback;

  try {
    const value = window.localStorage.getItem(key);
    return value ?? fallback;
  } catch {
    return fallback;
  }
};

const readStoredJson = (key, fallback) => {
  if (typeof window === "undefined") return fallback;

  try {
    const value = window.localStorage.getItem(key);
    if (!value) return fallback;
    const parsed = JSON.parse(value);
    // Merge fallback widgets if not present in custom saved order
    const merged = [...parsed];
    fallback.forEach((widget) => {
      if (!merged.includes(widget)) {
        merged.push(widget);
      }
    });
    return merged;
  } catch {
    return fallback;
  }
};

const formatPatchDate = (value) => {
  if (!value) return "—";
  const numericValue = Number(value);
  const timestamp = numericValue > 1e12 ? numericValue : numericValue * 1000;
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("es-ES");
};

export default function Dashboard() {
  const navigate = useNavigate();
  const { heroes, heroStats, heroesLoading, statsLoading, heroesError, statsError } = useData();
  const { trackTourComplete } = useAchievements();
  const fetchPatches = useCallback((opts) => getPatches(opts), []);
  const { data: patches, error: patchesError, refetch: refetchPatches } = useApi(fetchPatches);
  
  const fetchGameStats = useCallback((opts) => getGameStats(undefined, opts), []);
  const { data: gameStats, error: gameStatsError, loading: gameStatsLoading } = useApi(fetchGameStats);

  const fetchBadgeDist = useCallback((opts) => getBadgeDistribution(undefined, opts), []);
  const { data: badgeDist, error: badgeDistError, loading: badgeDistLoading } = useApi(fetchBadgeDist);

  const { hasNewPatch, latestPatch, dismissPatch, metaChanges, dismissMetaChanges } =
    useMetaNotifications(patches, heroStats);
  const { tourActive, setTourActive } = useTourContext();
  const [tourCompleted, setTourCompleted] = useState(
    () => readStoredValue("deadlockcoach_tourCompleted", "false") === "true"
  );
  const [customizeMode, setCustomizeMode] = useState(false);
  const [widgetOrder, setWidgetOrder] = useState(() =>
    readStoredJson(DASHBOARD_WIDGET_ORDER_KEY, DEFAULT_WIDGET_ORDER)
  );

  const loading = heroesLoading || statsLoading;
  const error = heroesError || statsError || patchesError || gameStatsError || badgeDistError;

  const heroesList = useMemo(() => {
    if (Array.isArray(heroes)) return heroes;
    if (heroes && Array.isArray(heroes.data)) return heroes.data;
    if (heroes && Array.isArray(heroes.heroes)) return heroes.heroes;
    if (heroes && typeof heroes === "object") return Object.values(heroes);
    return [];
  }, [heroes]);

  const patchesList = useMemo(() => {
    if (Array.isArray(patches)) return patches;
    if (patches && Array.isArray(patches.data)) return patches.data;
    if (patches && Array.isArray(patches.patches)) return patches.patches;
    return [];
  }, [patches]);

  const heroMap = useMemo(() => {
    const map = {};
    heroesList.forEach((hero) => {
      map[hero.id] = hero;
    });
    return map;
  }, [heroesList]);

  const heroStatsList = useMemo(() => {
    if (Array.isArray(heroStats)) return heroStats;
    if (heroStats && Array.isArray(heroStats.data)) return heroStats.data;
    if (heroStats && Array.isArray(heroStats.stats)) return heroStats.stats;
    return [];
  }, [heroStats]);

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

  const tips = getGeneralTips();

  const [tierListExpanded, setTierListExpanded] = useState(false);
  const [tierListFilter, setTierListFilter] = useState("all");

  const filteredTierList = useMemo(() => {
    if (tierListFilter === "all") return tierList;
    return tierList.filter((entry) => {
      const heroRole = entry.hero?.name ? getHeroRole(entry.hero.name) : null;
      return heroRole === tierListFilter;
    });
  }, [tierList, tierListFilter]);

  const tourSteps = [
    {
      id: "search",
      title: "🔍 Búsqueda Global",
      content:
        'Presiona ⌘K (o Ctrl+K) para buscar héroes, ítems y páginas rápidamente. Ejercicio: Presiona ⌘K ahora y busca "Haze".',
      position: { top: "80px", right: "20px" },
      exercise: "search",
      exerciseTarget: "Haze",
    },
    {
      id: "shortcuts",
      title: "⌨️ Atajos de Teclado",
      content:
        "Usa atajos rápidos: G+H para Héroes, G+D para Dashboard, G+I para Ítems. Ejercicio: Presiona ? para ver todos los atajos.",
      position: { top: "80px", left: "20px" },
      exercise: "shortcuts",
      exerciseTarget: "?",
    },
    {
      id: "favorites",
      title: "⭐ Favoritos",
      content:
        "Marca tus héroes favoritos con la estrella. Ejercicio: Haz clic en un héroe de la tier list y añádelo a favoritos.",
      position: { top: "300px", left: "20px" },
      exercise: "favorite",
      exerciseTarget: "tier-list",
    },
    {
      id: "filters",
      title: "💾 Guardar Vistas",
      content:
        "Guarda filtros como presets. Ejercicio: Navega a Héroes, aplica un filtro y guárdalo como preset.",
      position: { top: "200px", left: "50%" },
      exercise: "navigate",
      exerciseTarget: "/heroes",
    },
    {
      id: "theme",
      title: "🎨 Tema y Accesibilidad",
      content:
        "Cambia tema y accesibilidad desde la sidebar. Ejercicio: Cambia el tema de la aplicación.",
      position: { bottom: "100px", left: "20px" },
      exercise: "theme",
      exerciseTarget: "toggle",
    },
  ];

  const startTour = useCallback(() => {
    setTourActive(true);
  }, [setTourActive]);

  const startSimpleTour = useCallback(() => {
    setTourActive(true);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("deadlockcoach_tourMode", "simple");
    }
  }, [setTourActive]);

  const completeTour = useCallback(() => {
    setTourActive(false);
    setTourCompleted(true);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("deadlockcoach_tourCompleted", "true");
    }
    trackTourComplete();
  }, [setTourActive, trackTourComplete]);

  const skipTour = useCallback(() => {
    setTourActive(false);
    setTourCompleted(true);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("deadlockcoach_tourCompleted", "true");
    }
    trackTourComplete();
  }, [setTourActive, trackTourComplete]);

  // Dashboard customization functions
  const moveWidget = useCallback((fromIndex, toIndex) => {
    setWidgetOrder((prev) => {
      const newOrder = [...prev];
      const [removed] = newOrder.splice(fromIndex, 1);
      newOrder.splice(toIndex, 0, removed);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(DASHBOARD_WIDGET_ORDER_KEY, JSON.stringify(newOrder));
      }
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

  const resetWidgetOrder = useCallback(() => {
    setWidgetOrder(DEFAULT_WIDGET_ORDER);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(DASHBOARD_WIDGET_ORDER_KEY, JSON.stringify(DEFAULT_WIDGET_ORDER));
    }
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

    const tierNames = [
      "",
      "Iniciado",
      "Buscador",
      "Alquimista",
      "Arcanista",
      "Ritualista",
      "Emisario",
      "Arconte",
      "Obelisco",
      "Etereo",
      "Ascendente",
      "Soberano",
    ];

    return Object.keys(sums).map((tierNum) => {
      const t = Number(tierNum);
      return {
        tier: t,
        name: tierNames[t] || `Rango ${t}`,
        matches: sums[t],
      };
    });
  }, [badgeDist]);

  const showInitialLoader =
    loading && !heroesList.length && !heroStatsList.length && !patchesList.length;
  const topHero = tierList[0];
  const topPatch = patchesList[0];

  if (error && !heroesList.length && !heroStatsList.length && !patchesList.length)
    return (
      <div className="page-content animate-in">
        <ErrorMessage
          error={error}
          onRetry={() => {
            refetchPatches();
          }}
        />
      </div>
    );

  return (
    <div className="page-content animate-in">
      {showInitialLoader && <PageLoader />}
      {hasNewPatch && latestPatch && (
        <div className="patch-notification glass-card">
          <span className="patch-notification-icon">📢</span>
          <div className="patch-notification-content">
            <strong>Nuevo parche disponible:</strong> {latestPatch.title}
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
            <strong>Cambios significativos en el meta:</strong>
            <div className="meta-changes-list">
              {metaChanges.slice(0, 3).map((change, i) => {
                const hero = heroMap[change.heroId];
                return (
                  <span key={i} className="meta-change-item">
                    {hero?.name || `Hero #${change.heroId}`}{" "}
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
      <Breadcrumb items={[{ label: "Dashboard" }]} />
      <div className="page-header">
        <div>
          <h1>📊 Dashboard</h1>
          <p>Resumen general del meta y estadísticas de Deadlock</p>
        </div>
        <div className="page-header-actions">
          {!tourCompleted && (
            <div className="tour-buttons">
              <button className="btn btn-primary btn-sm" onClick={startTour}>
                🎯 Tour Completo
              </button>
              <button className="btn btn-ghost btn-sm" onClick={startSimpleTour}>
                ⚡ Tour Rápido
              </button>
            </div>
          )}
          <button
            className={`btn btn-ghost btn-sm ${customizeMode ? "active" : ""}`}
            onClick={() => setCustomizeMode(!customizeMode)}
            title={customizeMode ? "Salir de modo personalización" : "Personalizar dashboard"}
          >
            {customizeMode ? "✓ Guardar" : "⚙️ Personalizar"}
          </button>
        </div>
      </div>

      {customizeMode && (
        <div className="dashboard-customization-bar glass-card">
          <span>Modo de personalización: Arrastra las secciones para reordenarlas</span>
          <button className="btn btn-ghost btn-sm" onClick={resetWidgetOrder}>
            🔄 Restablecer orden
          </button>
        </div>
      )}

      <div
        className="dashboard-summary grid-stats stagger-children"
        style={{ marginBottom: "var(--space-xl)" }}
        aria-label="Resumen general del dashboard"
      >
        <div className="glass-card stat-card glow-amber">
          <span className="stat-label">Héroes en el roster</span>
          <span className="stat-value accent">{heroesList.length}</span>
        </div>
        <div className="glass-card stat-card glow-cyan">
          <span className="stat-label">Héroe Top Win Rate</span>
          <span className="stat-value positive">{topHero?.hero?.name || "—"}</span>
          {topHero && (
            <span style={{ color: "var(--accent-green)", fontSize: "0.85rem" }}>
              {topHero.winRate.toFixed(1)}%
            </span>
          )}
        </div>
        <div className="glass-card stat-card">
          <span className="stat-label">Parches registrados</span>
          <span className="stat-value">{patchesList.length || "—"}</span>
        </div>
        <div className="glass-card stat-card">
          <span className="stat-label">Último parche</span>
          <span className="stat-value">{topPatch?.title || "—"}</span>
          {topPatch?.created_at && (
            <span style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>
              {formatPatchDate(topPatch.created_at)}
            </span>
          )}
        </div>
      </div>

      {/* Main Grid */}
      <div className="dashboard-grid">
        {widgetOrder.map((widgetId, index) => {
          if (widgetId === "tierList") {
            return (
              <div
                key="tierList"
                className={`glass-card dashboard-tier-list ${customizeMode ? "dashboard-widget-draggable" : ""}`}
                draggable={customizeMode}
                onDragStart={(e) => handleWidgetDragStart(e, index)}
                onDragOver={(e) => customizeMode && e.preventDefault()}
                onDrop={(e) => handleWidgetDrop(e, index)}
              >
                {customizeMode && <div className="widget-drag-handle">⋮⋮</div>}
                <div className="section-title">
                  <h2>🏆 Tier List del Meta</h2>
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => setTierListExpanded(!tierListExpanded)}
                    aria-label={tierListExpanded ? "Colapsar tier list" : "Expandir tier list"}
                    title={tierListExpanded ? "Mostrar menos héroes" : "Mostrar más héroes"}
                  >
                    {tierListExpanded ? "◀" : "▶"}
                  </button>
                </div>
                <div className="tier-list-filters">
                  <button
                    className={`tab ${tierListFilter === "all" ? "active" : ""}`}
                    onClick={() => setTierListFilter("all")}
                  >
                    Todos
                  </button>
                  <button
                    className={`tab ${tierListFilter === "carries" ? "active" : ""}`}
                    onClick={() => setTierListFilter("carries")}
                  >
                    ⚔️ Carry
                  </button>
                  <button
                    className={`tab ${tierListFilter === "tanks" ? "active" : ""}`}
                    onClick={() => setTierListFilter("tanks")}
                  >
                    🛡️ Tank
                  </button>
                  <button
                    className={`tab ${tierListFilter === "supports" ? "active" : ""}`}
                    onClick={() => setTierListFilter("supports")}
                  >
                    💚 Support
                  </button>
                </div>
                <div className="tier-list-content">
                  {filteredTierList.slice(0, tierListExpanded ? 50 : 15).map((entry, i) => (
                    <div
                      key={entry.hero_id}
                      className="tier-row"
                      onClick={() => navigate(`/heroes/${entry.hero_id}`)}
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
                    </div>
                  ))}
                </div>
              </div>
            );
          } else if (widgetId === "tips") {
            return (
              <div
                key="tips"
                className={`glass-card dashboard-tips ${customizeMode ? "dashboard-widget-draggable" : ""}`}
                draggable={customizeMode}
                onDragStart={(e) => handleWidgetDragStart(e, index)}
                onDragOver={(e) => customizeMode && e.preventDefault()}
                onDrop={(e) => handleWidgetDrop(e, index)}
              >
                {customizeMode && <div className="widget-drag-handle">⋮⋮</div>}
                <div className="section-title">
                  <h2>💡 Tips de Coaching</h2>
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
            );
          } else if (widgetId === "gameStats") {
            const stats = gameStats && gameStats[0];
            return (
              <div
                key="gameStats"
                className={`glass-card dashboard-game-stats ${customizeMode ? "dashboard-widget-draggable" : ""}`}
                draggable={customizeMode}
                onDragStart={(e) => handleWidgetDragStart(e, index)}
                onDragOver={(e) => customizeMode && e.preventDefault()}
                onDrop={(e) => handleWidgetDrop(e, index)}
              >
                {customizeMode && <div className="widget-drag-handle">⋮⋮</div>}
                <div className="section-title">
                  <h2>📡 Telemetría Global del Meta</h2>
                </div>
                {gameStatsLoading ? (
                  <div className="loading-dots">Cargando telemetría...</div>
                ) : stats ? (
                  <div className="game-stats-grid">
                    <div className="game-stat-item">
                      <span className="game-stat-icon">🎮</span>
                      <div className="game-stat-info">
                        <span className="game-stat-lbl">Partidas Analizadas</span>
                        <span className="game-stat-val">{stats.total_matches.toLocaleString()}</span>
                      </div>
                    </div>
                    <div className="game-stat-item">
                      <span className="game-stat-icon">👥</span>
                      <div className="game-stat-info">
                        <span className="game-stat-lbl">Jugadores Activos</span>
                        <span className="game-stat-val">{stats.total_players.toLocaleString()}</span>
                      </div>
                    </div>
                    <div className="game-stat-item">
                      <span className="game-stat-icon">⏱️</span>
                      <div className="game-stat-info">
                        <span className="game-stat-lbl">Duración Promedio</span>
                        <span className="game-stat-val">{Math.floor(stats.avg_duration_s / 60)}m {Math.floor(stats.avg_duration_s % 60)}s</span>
                      </div>
                    </div>
                    <div className="game-stat-item">
                      <span className="game-stat-icon">☠️</span>
                      <div className="game-stat-info">
                        <span className="game-stat-lbl">K/D/A Promedio</span>
                        <span className="game-stat-val">{stats.avg_kills.toFixed(1)}/{stats.avg_deaths.toFixed(1)}/{stats.avg_assists.toFixed(1)}</span>
                      </div>
                    </div>
                    <div className="game-stat-item">
                      <span className="game-stat-icon">🎯</span>
                      <div className="game-stat-info">
                        <span className="game-stat-lbl">Precisión Disparos</span>
                        <span className="game-stat-val">{(stats.avg_accuracy * 100).toFixed(1)}%</span>
                      </div>
                    </div>
                    <div className="game-stat-item">
                      <span className="game-stat-icon">🏃</span>
                      <div className="game-stat-info">
                        <span className="game-stat-lbl">Tasa Abandono</span>
                        <span className="game-stat-val">{(stats.abandon_rate * 100).toFixed(2)}%</span>
                      </div>
                    </div>
                    <div className="game-stat-full-item">
                      <span className="game-stat-lbl">Balance de Victoria por Lado</span>
                      <div className="winrate-bar-container">
                        <div className="winrate-bar amber" style={{ width: `${(stats.team0_wins / stats.total_matches * 100).toFixed(1)}%` }}>
                          Amber: {(stats.team0_wins / stats.total_matches * 100).toFixed(1)}%
                        </div>
                        <div className="winrate-bar sapphire" style={{ width: `${(stats.team1_wins / stats.total_matches * 100).toFixed(1)}%` }}>
                          Sapphire: {(stats.team1_wins / stats.total_matches * 100).toFixed(1)}%
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p style={{ color: "var(--text-muted)" }}>Telemetría no disponible</p>
                )}
              </div>
            );
          } else if (widgetId === "badgeDist") {
            const totalMatchesDist = tierData.reduce((acc, curr) => acc + curr.matches, 0);
            const maxMatches = Math.max(...tierData.map((t) => t.matches), 1);
            return (
              <div
                key="badgeDist"
                className={`glass-card dashboard-badge-dist ${customizeMode ? "dashboard-widget-draggable" : ""}`}
                draggable={customizeMode}
                onDragStart={(e) => handleWidgetDragStart(e, index)}
                onDragOver={(e) => customizeMode && e.preventDefault()}
                onDrop={(e) => handleWidgetDrop(e, index)}
              >
                {customizeMode && <div className="widget-drag-handle">⋮⋮</div>}
                <div className="section-title">
                  <h2>📊 Distribución de Rangos (Meta)</h2>
                </div>
                {badgeDistLoading ? (
                  <div className="loading-dots">Cargando distribución...</div>
                ) : tierData.length > 0 ? (
                  <div className="badge-dist-container">
                    <p className="badge-dist-subtitle">Porcentaje de partidas disputadas por elo competitivo (Tiers 1-11)</p>
                    <div className="badge-chart">
                      {tierData.map((t) => {
                        const pct = totalMatchesDist > 0 ? (t.matches / totalMatchesDist * 100).toFixed(1) : 0;
                        const heightPct = (t.matches / maxMatches * 100).toFixed(1);
                        const hue = 200 + (t.tier * 15);
                        return (
                          <div key={t.tier} className="badge-bar-col">
                            <div className="badge-bar-wrapper">
                              <div
                                className="badge-bar-fill"
                                style={{
                                  height: `${heightPct}%`,
                                  background: `linear-gradient(to top, hsla(${hue}, 85%, 45%, 0.4), hsla(${hue}, 95%, 60%, 0.8))`
                                }}
                              >
                                <span className="badge-bar-tooltip">
                                  <strong>{t.name} (Tier {t.tier})</strong>
                                  <br />
                                  {pct}% ({t.matches.toLocaleString()} part.)
                                </span>
                              </div>
                            </div>
                            <span className="badge-bar-label" title={t.name}>{t.name.substring(0, 3)}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <p style={{ color: "var(--text-muted)" }}>Distribución no disponible</p>
                )}
              </div>
            );
          } else if (widgetId === "patches") {
            return (
              <div
                key="patches"
                className={`glass-card dashboard-patches ${customizeMode ? "dashboard-widget-draggable" : ""}`}
                draggable={customizeMode}
                onDragStart={(e) => handleWidgetDragStart(e, index)}
                onDragOver={(e) => customizeMode && e.preventDefault()}
                onDrop={(e) => handleWidgetDrop(e, index)}
              >
                {customizeMode && <div className="widget-drag-handle">⋮⋮</div>}
                <div className="section-title">
                  <h2>📰 Últimos Parches</h2>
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
                    <p style={{ color: "var(--text-muted)" }}>No hay parches disponibles</p>
                  )}
                </div>
              </div>
            );
          }
          return null;
        })}
      </div>
      <Tour steps={tourSteps} isActive={tourActive} onComplete={completeTour} onSkip={skipTour} />
    </div>
  );
}
