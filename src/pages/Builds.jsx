/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useMemo, useCallback, useEffect } from "react";
import { useApi } from "../hooks/useApi";
import { useData } from "../context/DataContext";
import { searchBuilds, getHeroImageUrl, getItemImageUrl } from "../api/deadlockApi";
import { getHeroRole } from "../utils/coachingEngine";
import ImageWithFallback from "../components/common/ImageWithFallback";
import { PageLoader } from "../components/common/LoadingSkeleton";
import ErrorMessage from "../components/common/ErrorMessage";
import Breadcrumb from "../components/common/Breadcrumb";
import useKeyboardShortcuts from "../hooks/useKeyboardShortcuts";
import { asArray } from "../utils/shared";
import { getBuildItems } from "../components/common/buildHelpers";
import "./Builds.css";

const ROLE_MAP = {
  carries: { label: "Carry", badge: "badge-weapon", color: "var(--color-weapon)", icon: "⚔️" },
  tanks: { label: "Tank", badge: "badge-vitality", color: "var(--color-vitality)", icon: "🛡️" },
  supports: { label: "Support", badge: "badge-spirit", color: "var(--color-spirit)", icon: "💚" },
  assassins: { label: "Asesino", badge: "badge-weapon", color: "var(--accent-red)", icon: "🗡️" },
  unknown: { label: "Flexible", badge: "badge-spirit", color: "var(--text-muted)", icon: "❔" },
};

function BuildIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      width="48"
      height="48"
    >
      <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
    </svg>
  );
}

function GridIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      width="16"
      height="16"
    >
      <rect x="3" y="3" width="7" height="7" />
      <rect x="14" y="3" width="7" height="7" />
      <rect x="3" y="14" width="7" height="7" />
      <rect x="14" y="14" width="7" height="7" />
    </svg>
  );
}

function ListIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      width="16"
      height="16"
    >
      <line x1="3" y1="6" x2="21" y2="6" />
      <line x1="3" y1="12" x2="21" y2="12" />
      <line x1="3" y1="18" x2="21" y2="18" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      width="14"
      height="14"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function CompareIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      width="16"
      height="16"
    >
      <line x1="18" y1="20" x2="18" y2="10" />
      <line x1="12" y1="20" x2="12" y2="4" />
      <line x1="6" y1="20" x2="6" y2="14" />
    </svg>
  );
}

export default function Builds() {
  const {
    heroes,
    heroesList,
    heroMap,
    items,
    itemMap: contextItemMap,
    heroesLoading,
    itemsLoading,
    heroesError,
    itemsError,
    refetchHeroes,
    refetchItems,
  } = useData();
  const [selectedHero, setSelectedHero] = useState("");
  const [sortBy, setSortBy] = useState("weekly_favorites");
  const [compareMode, setCompareMode] = useState(false);
  const [selectedBuilds, setSelectedBuilds] = useState([]);
  const [viewMode, setViewMode] = useState("grid");
  const [isComparisonModalOpen, setIsComparisonModalOpen] = useState(false);

  // Clear selected builds when filters change to avoid stale selection
  useEffect(() => {
    setSelectedBuilds([]);
  }, [selectedHero, sortBy]);

  const getBuildId = useCallback(
    (build, index = 0) =>
      build.hero_build?.hero_build_id ??
      build.hero_build?.origin_build_id ??
      build.origin_build_id ??
      `build-${index}`,
    []
  );

  const fetchBuilds = useCallback(
    (opts) =>
      searchBuilds(
        {
          ...(selectedHero ? { hero_id: selectedHero } : {}),
          sort_by: sortBy,
          sort_direction: "desc",
          only_latest: true,
          limit: 30,
        },
        opts
      ),
    [selectedHero, sortBy]
  );

  const {
    data: builds,
    loading: buildsLoading,
    error: buildsError,
    refetch: refetchBuilds,
  } = useApi(fetchBuilds, [fetchBuilds]);
  const buildList = asArray(builds);

  const heroList = useMemo(() => {
    if (Array.isArray(heroesList) && heroesList.length > 0) return heroesList;
    return asArray(heroes)
      .filter((h) => h?.name && h?.id != null)
      .sort((a, b) => String(a.name).localeCompare(String(b.name), "es"));
  }, [heroesList, heroes]);

  const itemMap = useMemo(() => {
    if (contextItemMap && Object.keys(contextItemMap).length > 0) return contextItemMap;
    const map = {};
    asArray(items).forEach((i) => {
      if (i?.id != null) map[i.id] = i;
    });
    return map;
  }, [contextItemMap, items]);

  const selectedBuildData = useMemo(() => {
    const buildById = new Map(
      buildList.map((build, index) => [getBuildId(build, index), build])
    );
    return selectedBuilds
      .map((buildId) => {
        const build = buildById.get(buildId);
        if (!build) return null;
        const hero = heroMap[build.hero_build?.hero_id];
        const buildItems = getBuildItems(build, itemMap);
        const totalCost = buildItems.reduce((sum, item) => sum + (Number(item.cost) || 0), 0);

        return {
          build,
          hero,
          items: buildItems,
          totalCost,
        };
      })
      .filter(Boolean);
  }, [selectedBuilds, buildList, getBuildId, heroMap, itemMap]);

  const toggleBuildSelection = useCallback(
    (buildId) => {
      setSelectedBuilds((prev) => {
        if (prev.includes(buildId)) {
          return prev.filter((id) => id !== buildId);
        }
        if (prev.length >= 3) return prev;
        return [...prev, buildId];
      });
    },
    []
  );

  const clearBuildSelection = useCallback(() => {
    setSelectedBuilds([]);
  }, []);

  useKeyboardShortcuts({
    onCycleSort: () => {
      const fields = ["weekly_favorites", "favorites", "updated_at"];
      const nextIndex = (fields.indexOf(sortBy) + 1) % fields.length;
      setSortBy(fields[nextIndex]);
    },
    onToggleView: () => setViewMode((v) => (v === "grid" ? "list" : "grid")),
  });

  const loading = heroesLoading || itemsLoading;
  const pageError = heroesError || itemsError;
  const hasBaseData =
    (Array.isArray(heroesList) && heroesList.length > 0) ||
    asArray(heroes).length > 0;

  const retryBuildsBase = () => {
    refetchHeroes();
    refetchItems();
  };

  if (pageError && !hasBaseData && !loading)
    return (
      <div className="page-content animate-in">
        <ErrorMessage error={pageError} onRetry={retryBuildsBase} />
      </div>
    );

  if (loading && !hasBaseData) return <PageLoader />;

  return (
    <div className="page-content animate-in">
      <Breadcrumb items={[{ label: "Builds" }]} />
      {pageError && <ErrorMessage error={pageError} onRetry={retryBuildsBase} />}
      <div className="builds-page-header">
        <div className="builds-header-icon">
          <BuildIcon />
        </div>
        <div className="builds-header-content">
          <h1>Builds</h1>
          <p>Explora builds creados por la comunidad para cada héroe.</p>
        </div>
      </div>

      {/* Controls */}
      <div className="builds-controls">
        <div className="builds-controls-left">
          <select
            className="input builds-hero-select"
            value={selectedHero}
            onChange={(e) => setSelectedHero(e.target.value)}
            id="build-hero-select"
            aria-label="Filtrar builds por héroe"
          >
            <option value="">Todos los héroes</option>
            {heroList.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>

          <div className="builds-tabs">
            <button
              className={`tab ${sortBy === "weekly_favorites" ? "active" : ""}`}
              onClick={() => setSortBy("weekly_favorites")}
            >
              <span className="tab-icon">🔥</span>
              <span className="tab-label">Tendencias</span>
            </button>
            <button
              className={`tab ${sortBy === "favorites" ? "active" : ""}`}
              onClick={() => setSortBy("favorites")}
            >
              <span className="tab-icon">⭐</span>
              <span className="tab-label">Favoritos</span>
            </button>
            <button
              className={`tab ${sortBy === "updated_at" ? "active" : ""}`}
              onClick={() => setSortBy("updated_at")}
            >
              <span className="tab-icon">🕐</span>
              <span className="tab-label">Recientes</span>
            </button>
          </div>
          <kbd title="Presiona 'S' para cambiar orden" style={{ marginLeft: '6px', fontSize: '0.75em', padding: '2px 5px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '3px', color: 'var(--text-muted)', fontFamily: 'monospace', alignSelf: 'center' }}>S</kbd>
        </div>

        <div className="builds-controls-right">
          <div className="builds-view-toggle">
            <button
              className={`btn btn-ghost btn-sm ${viewMode === "grid" ? "active" : ""}`}
              onClick={() => setViewMode("grid")}
              aria-label="Vista de cuadrícula"
              title="Vista de cuadrícula"
            >
              <GridIcon />
            </button>
            <button
              className={`btn btn-ghost btn-sm ${viewMode === "list" ? "active" : ""}`}
              onClick={() => setViewMode("list")}
              aria-label="Vista de lista"
              title="Vista de lista"
            >
              <ListIcon />
            </button>
            <kbd title="Presiona 'V' para alternar vista" style={{ marginLeft: '6px', fontSize: '0.75em', padding: '2px 5px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '3px', color: 'var(--text-muted)', fontFamily: 'monospace', alignSelf: 'center' }}>V</kbd>
          </div>

          <button
            className={`btn btn-ghost btn-sm builds-compare-btn ${compareMode ? "active" : ""}`}
            onClick={() => setCompareMode(!compareMode)}
            title={compareMode ? "Salir de modo comparación" : "Activar modo comparación"}
          >
            <CompareIcon />
            <span>Comparar</span>
          </button>

          {compareMode && selectedBuilds.length > 0 && (
            <button
              className="btn btn-ghost btn-sm"
              onClick={clearBuildSelection}
              title="Limpiar selección"
            >
              Limpiar ({selectedBuilds.length}/3)
            </button>
          )}
        </div>
      </div>

      {compareMode && selectedBuilds.length > 0 && (
        <div className="builds-comparison-bar">
          <span className="compare-count">
            <CompareIcon />
            {selectedBuilds.length}/3 seleccionados
          </span>
          {selectedBuilds.length >= 2 && (
            <button className="btn btn-primary btn-sm" onClick={() => setIsComparisonModalOpen(true)}>
              Ver comparación
            </button>
          )}
        </div>
      )}

      {buildsError && <ErrorMessage error={buildsError} onRetry={refetchBuilds} />}

      {/* Builds List */}
      {buildsLoading ? (
        <PageLoader />
      ) : !buildsError ? (
        <div
          className={`builds-container ${viewMode === "grid" ? "builds-grid" : "builds-list"} stagger-children`}
        >
          {buildList.length > 0 ? (
            buildList.map((build, i) => {
              const hero = heroMap[build.hero_build?.hero_id];
              const buildId = getBuildId(build, i);
              const isSelected = selectedBuilds.includes(buildId);
              const heroRole = hero ? getHeroRole(hero.name) : null;
              const roleInfo = heroRole ? ROLE_MAP[heroRole] : null;
              const buildItems = getBuildItems(build, itemMap, 6);
              const buildKey = buildId;

              if (viewMode === "grid") {
                return (
                  <div
                    key={buildKey}
                    className={`glass-card build-card ${isSelected ? "build-card-selected" : ""} ${compareMode ? "build-card-compare" : ""}`}
                  >
                    {compareMode && (
                      <button
                        className={`build-select-toggle ${isSelected ? "checked" : ""}`}
                        onClick={() => toggleBuildSelection(buildId)}
                        aria-label={isSelected ? "Deseleccionar build" : "Seleccionar build"}
                        type="button"
                      >
                        {isSelected && <CheckIcon />}
                      </button>
                    )}

                    <div className="build-card-hero">
                      {hero && (
                        <ImageWithFallback
                          src={getHeroImageUrl(hero)}
                          alt={hero.name}
                          fallbackIcon="⚔️"
                          className="build-hero-img"
                          loading="lazy"
                        />
                      )}
                      {roleInfo && (
                        <span
                          className={`build-role-badge ${roleInfo.badge}`}
                          title={roleInfo.label}
                        >
                          {roleInfo.icon}
                        </span>
                      )}
                    </div>

                    <div className="build-card-body">
                      <div className="build-card-header">
                        <div className="build-card-titles">
                          <h3 className="build-name">
                            {build.hero_build?.name || "Build sin nombre"}
                          </h3>
                          {hero && (
                            <span
                              className="build-hero-tag"
                              style={roleInfo ? { color: roleInfo.color } : undefined}
                            >
                              {hero.name}
                            </span>
                          )}
                        </div>
                        <div className="build-card-badges">
                          {build.num_weekly_favorites > 0 && (
                            <span className="badge badge-trending">
                              <span className="badge-icon">🔥</span>
                              {build.num_weekly_favorites}
                            </span>
                          )}
                          {build.num_favorites > 0 && (
                            <span className="badge badge-fav">
                              <span className="badge-icon">⭐</span>
                              {build.num_favorites}
                            </span>
                          )}
                        </div>
                      </div>

                      {build.hero_build?.description && (
                        <p className="build-card-desc">{build.hero_build.description}</p>
                      )}

                      {buildItems.length > 0 && (
                        <div className="build-items-row">
                          {buildItems.map((slotItem, idx) => (
                            <div key={idx} className="build-item-thumb" title={slotItem.name}>
                              <img
                                src={getItemImageUrl(slotItem)}
                                alt={slotItem.name}
                                loading="lazy"
                                onError={(e) => {
                                  e.target.style.display = "none";
                                }}
                              />
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="build-card-footer">
                        {build.hero_build?.last_updated_timestamp && (
                          <span className="build-date">
                            {new Date(
                              build.hero_build.last_updated_timestamp * 1000
                            ).toLocaleDateString("es-ES")}
                          </span>
                        )}
                        <span className="build-version">v{build.hero_build?.version || "?"}</span>
                      </div>
                    </div>
                  </div>
                );
              }

              // List view
              return (
                <div
                  key={buildKey}
                  className={`glass-card build-list-item ${isSelected ? "build-card-selected" : ""} ${compareMode ? "build-card-compare" : ""}`}
                >
                  {compareMode && (
                    <button
                      className={`build-select-toggle ${isSelected ? "checked" : ""}`}
                      onClick={() => toggleBuildSelection(buildId)}
                      aria-label={isSelected ? "Deseleccionar build" : "Seleccionar build"}
                      type="button"
                    >
                      {isSelected && <CheckIcon />}
                    </button>
                  )}

                  <div className="build-list-hero">
                    {hero && (
                      <ImageWithFallback
                        src={getHeroImageUrl(hero)}
                        alt={hero.name}
                        fallbackIcon="⚔️"
                        className="build-list-hero-img"
                        loading="lazy"
                      />
                    )}
                  </div>

                  <div className="build-list-content">
                    <div className="build-list-main">
                      <div className="build-list-titles">
                        <h3 className="build-name">
                          {build.hero_build?.name || "Build sin nombre"}
                        </h3>
                        {hero && (
                          <span
                            className="build-hero-tag"
                            style={roleInfo ? { color: roleInfo.color } : undefined}
                          >
                            {hero.name}
                          </span>
                        )}
                      </div>
                      {build.hero_build?.description && (
                        <p className="build-list-desc">{build.hero_build.description}</p>
                      )}
                    </div>

                    {buildItems.length > 0 && (
                      <div className="build-list-items">
                        {buildItems.map((slotItem, idx) => (
                          <div key={idx} className="build-item-thumb" title={slotItem.name}>
                            <img
                              src={getItemImageUrl(slotItem)}
                              alt={slotItem.name}
                              loading="lazy"
                              onError={(e) => {
                                e.target.style.display = "none";
                              }}
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="build-list-meta">
                      <div className="build-list-badges">
                        {build.num_weekly_favorites > 0 && (
                          <span className="badge badge-trending">
                            <span className="badge-icon">🔥</span>
                            {build.num_weekly_favorites}
                          </span>
                        )}
                        {build.num_favorites > 0 && (
                          <span className="badge badge-fav">
                            <span className="badge-icon">⭐</span>
                            {build.num_favorites}
                          </span>
                        )}
                      </div>
                      <div className="build-list-date">
                        {build.hero_build?.last_updated_timestamp && (
                          <span className="build-date">
                            {new Date(
                              build.hero_build.last_updated_timestamp * 1000
                            ).toLocaleDateString("es-ES")}
                          </span>
                        )}
                        <span className="build-version">v{build.hero_build?.version || "?"}</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="empty-state" style={{ gridColumn: "1 / -1" }}>
              <span className="empty-icon">📋</span>
              <p>No se encontraron builds{selectedHero ? " para este héroe" : ""}</p>
            </div>
          )}
        </div>
      ) : null}

      {/* Build Comparison Modal */}
      {isComparisonModalOpen && (
        <div className="builds-compare-modal-overlay" onClick={() => setIsComparisonModalOpen(false)}>
          <div className="builds-compare-modal" onClick={(e) => e.stopPropagation()}>
            <div className="builds-compare-modal-header">
              <h3>⚖️ Comparación de Builds ({selectedBuildData.length})</h3>
              <button
                className="builds-compare-modal-close"
                onClick={() => setIsComparisonModalOpen(false)}
                aria-label="Cerrar modal"
              >
                ✕
              </button>
            </div>
            <div className="builds-compare-columns">
              {selectedBuildData.map((data, idx) => (
                <div key={getBuildId(data.build, idx)} className="builds-compare-col">
                  <div className="builds-compare-col-header">
                    {data.hero && (
                      <ImageWithFallback
                        src={getHeroImageUrl(data.hero)}
                        alt={data.hero.name}
                        fallbackIcon="⚔️"
                        className="builds-compare-col-hero-img"
                      />
                    )}
                    <div className="builds-compare-col-info">
                      <h4>{data.build.hero_build?.name || "Build sin nombre"}</h4>
                      <span>
                        {data.hero?.name || "Héroe desconocido"} • v{data.build.hero_build?.version || "?"}
                      </span>
                    </div>
                  </div>
                  <div className="builds-compare-col-items">
                    {data.items.length === 0 ? (
                      <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>
                        Sin ítems en este build
                      </p>
                    ) : (
                      data.items.map((item, itemIdx) => (
                        <div key={itemIdx} className="builds-compare-item-row">
                          <img
                            src={getItemImageUrl(item)}
                            alt={item.name}
                            className="builds-compare-item-img"
                            onError={(e) => {
                              e.target.style.display = "none";
                            }}
                          />
                          <span className="builds-compare-item-name">{item.name}</span>
                          <span className="builds-compare-item-cost">{item.cost || 0}</span>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="builds-compare-totals">
                    <span className="label">Costo Total</span>
                    <span className="val">{data.totalCost.toLocaleString()} souls</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
