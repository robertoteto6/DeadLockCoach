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
import { useToast } from "../components/common/Toast";
import useKeyboardShortcuts from "../hooks/useKeyboardShortcuts";
import { asArray, timestampToDate } from "../utils/shared";
import useFocusTrap from "../hooks/useFocusTrap";
import { getBuildItems } from "../components/common/buildHelpers";
import { ClipboardIcon, StarIcon } from "../components/common/Icon";
import { useFavorites } from "../hooks/useFavorites";
import { useI18n } from "../i18n/I18nProvider";
import "./Builds.css";

const ROLE_STYLE = {
  carries: { badge: "badge-weapon", color: "var(--color-weapon)", icon: "⚔️" },
  tanks: { badge: "badge-vitality", color: "var(--color-vitality)", icon: "🛡️" },
  supports: { badge: "badge-spirit", color: "var(--color-spirit)", icon: "💚" },
  assassins: { badge: "badge-weapon", color: "var(--accent-red)", icon: "🗡️" },
  unknown: { badge: "badge-spirit", color: "var(--text-muted)", icon: "❔" },
};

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
  const { t, formatDate, formatNumber, locale } = useI18n();
  const { success, info } = useToast();
  const { isBuildFavorite, toggleBuild } = useFavorites();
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
  const compareModalRef = useFocusTrap(isComparisonModalOpen);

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
      .sort((a, b) => String(a.name).localeCompare(String(b.name), locale));
  }, [heroesList, heroes, locale]);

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
        if (prev.length >= 3) {
          info(t("builds.maxCompare"));
          return prev;
        }
        return [...prev, buildId];
      });
    },
    [info, t]
  );

  const clearBuildSelection = useCallback(() => {
    setSelectedBuilds([]);
  }, []);

  useEffect(() => {
    if (!isComparisonModalOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setIsComparisonModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isComparisonModalOpen]);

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
      <Breadcrumb items={[{ label: t("nav.builds") }]} />
      {pageError && <ErrorMessage error={pageError} onRetry={retryBuildsBase} />}
      <div className="catalog-header">
        <div className="catalog-heading">
          <h1>
            <ClipboardIcon className="catalog-title-icon" />
            {t("builds.title")}
          </h1>
          <p>{t("builds.subtitle")}</p>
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
            aria-label={t("builds.filterHero")}
          >
            <option value="">{t("builds.allHeroes")}</option>
            {heroList.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>

          <div className="catalog-chip-group" role="group" aria-label={t("builds.sortBuilds")}>
            <button
              type="button"
              className={`catalog-chip ${sortBy === "weekly_favorites" ? "is-active" : ""}`}
              onClick={() => setSortBy("weekly_favorites")}
            >
              {t("builds.trending")}
            </button>
            <button
              type="button"
              className={`catalog-chip ${sortBy === "favorites" ? "is-active" : ""}`}
              onClick={() => setSortBy("favorites")}
            >
              {t("builds.popular")}
            </button>
            <button
              type="button"
              className={`catalog-chip ${sortBy === "updated_at" ? "is-active" : ""}`}
              onClick={() => setSortBy("updated_at")}
            >
              {t("builds.recent")}
            </button>
          </div>
          <kbd title={t("builds.sortShortcut")} style={{ marginLeft: '6px', fontSize: '0.75em', padding: '2px 5px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '3px', color: 'var(--text-muted)', fontFamily: 'monospace', alignSelf: 'center' }}>S</kbd>
        </div>

        <div className="builds-controls-right">
          <div className="builds-view-toggle">
            <button
              type="button"
              className={`btn btn-ghost btn-sm ${viewMode === "grid" ? "active" : ""}`}
              onClick={() => setViewMode("grid")}
              aria-label={t("builds.gridView")}
              aria-pressed={viewMode === "grid"}
              title={t("builds.gridView")}
            >
              <GridIcon />
            </button>
            <button
              type="button"
              className={`btn btn-ghost btn-sm ${viewMode === "list" ? "active" : ""}`}
              onClick={() => setViewMode("list")}
              aria-label={t("builds.listView")}
              aria-pressed={viewMode === "list"}
              title={t("builds.listView")}
            >
              <ListIcon />
            </button>
            <kbd title={t("builds.viewShortcut")} style={{ marginLeft: '6px', fontSize: '0.75em', padding: '2px 5px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '3px', color: 'var(--text-muted)', fontFamily: 'monospace', alignSelf: 'center' }}>V</kbd>
          </div>

          <button
            type="button"
            className={`btn btn-ghost btn-sm builds-compare-btn ${compareMode ? "active" : ""}`}
            onClick={() => setCompareMode(!compareMode)}
            aria-pressed={compareMode}
            title={compareMode ? t("builds.compareOff") : t("builds.compareOn")}
          >
            <CompareIcon />
            <span>{t("builds.compare")}</span>
          </button>

          {compareMode && selectedBuilds.length > 0 && (
            <button
              className="btn btn-ghost btn-sm"
              onClick={clearBuildSelection}
              title={t("builds.clear")}
            >
              {t("builds.clearCount", { count: selectedBuilds.length })}
            </button>
          )}
        </div>
      </div>

      {compareMode && selectedBuilds.length > 0 && (
        <div className="builds-comparison-bar">
          <span className="compare-count">
            <CompareIcon />
            {t("builds.selectedCount", { count: selectedBuilds.length })}
          </span>
          {selectedBuilds.length >= 2 && (
            <button className="btn btn-primary btn-sm" onClick={() => setIsComparisonModalOpen(true)}>
              {t("builds.viewCompare")}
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
              const roleInfo = heroRole ? ROLE_STYLE[heroRole] : null;
              const buildName = build.hero_build?.name || t("builds.unnamed");
              const isFav = isBuildFavorite(buildId);
              const buildItems = getBuildItems(build, itemMap, 6);
              const buildKey = buildId;
              const favoriteButton = (
                <button
                  type="button"
                  className={`build-fav ${isFav ? "is-active" : ""}`}
                  onClick={() => {
                    toggleBuild(buildId);
                    if (isFav) info(t("builds.removedFav", { name: buildName }));
                    else success(t("builds.addedFav", { name: buildName }));
                  }}
                  aria-pressed={isFav}
                  aria-label={
                    isFav
                      ? t("builds.removeFav", { name: buildName })
                      : t("builds.addFav", { name: buildName })
                  }
                >
                  <StarIcon size={16} filled={isFav} />
                </button>
              );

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
                        aria-label={isSelected ? t("builds.deselectBuild") : t("builds.selectBuild")}
                        type="button"
                      >
                        {isSelected && <CheckIcon />}
                      </button>
                    )}

                    {favoriteButton}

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
                          title={t(`roles.${heroRole}`)}
                        >
                          {roleInfo.icon}
                        </span>
                      )}
                    </div>

                    <div className="build-card-body">
                      <div className="build-card-header">
                        <div className="build-card-titles">
                          <h3 className="build-name">{buildName}</h3>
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
                            {formatDate(
                              timestampToDate(build.hero_build.last_updated_timestamp)
                            )}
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
                      aria-label={isSelected ? t("builds.deselectBuild") : t("builds.selectBuild")}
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
                        <h3 className="build-name">{buildName}</h3>
                        {favoriteButton}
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
                            {formatDate(
                              timestampToDate(build.hero_build.last_updated_timestamp)
                            )}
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
              <p>{selectedHero ? t("builds.emptyHero") : t("builds.empty")}</p>
            </div>
          )}
        </div>
      ) : null}

      {/* Build Comparison Modal */}
      {isComparisonModalOpen && (
        <div className="builds-compare-modal-overlay" onClick={() => setIsComparisonModalOpen(false)}>
          <div
            className="builds-compare-modal"
            onClick={(e) => e.stopPropagation()}
            ref={compareModalRef}
            role="dialog"
            aria-modal="true"
            aria-label={t("builds.compareAria")}
          >
            <div className="builds-compare-modal-header">
              <h3>{t("builds.compareTitle", { count: selectedBuildData.length })}</h3>
              <button
                type="button"
                className="builds-compare-modal-close"
                onClick={() => setIsComparisonModalOpen(false)}
                aria-label={t("builds.closeModal")}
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
                      <h4>{data.build.hero_build?.name || t("builds.unnamed")}</h4>
                      <span>
                        {data.hero?.name || t("builds.unknownHero")} • v{data.build.hero_build?.version || "?"}
                      </span>
                    </div>
                  </div>
                  <div className="builds-compare-col-items">
                    {data.items.length === 0 ? (
                      <p style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>
                        {t("builds.noItems")}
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
                    <span className="label">{t("builds.totalCost")}</span>
                    <span className="val">
                      {t("builds.souls", { count: formatNumber(data.totalCost) })}
                    </span>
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
