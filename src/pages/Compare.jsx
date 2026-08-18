import { useState, useMemo, useEffect, useCallback } from "react";
import html2canvas from "html2canvas";
import { useSearchParams } from "react-router-dom";
import { useData } from "../context/DataContext";
import { useToast } from "../components/common/Toast";
import { getHeroImageUrl } from "../api/deadlockApi";
import { useAchievements } from "../hooks/useAchievements";
import { WinRateIndicator } from "../components/common/StatBar";
import { PageLoader } from "../components/common/LoadingSkeleton";
import ErrorMessage from "../components/common/ErrorMessage";
import Breadcrumb from "../components/common/Breadcrumb";
import ImageWithFallback from "../components/common/ImageWithFallback";
import { asIdMap, asNamedEntityList } from "../utils/shared";
import { fuzzySearch } from "../utils/fuzzySearch";
import VirtualList from "../components/common/VirtualList";
import { BarChartIcon, SearchIcon } from "../components/common/Icon";
import { useI18n } from "../i18n/I18nProvider";
import "./Compare.css";

const COMPARE_GRID_COLS = 4;
const COMPARE_ROW_HEIGHT = 118;

export default function Compare() {
  const { t, formatNumber } = useI18n();
  const { success, error: showError, info } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const { trackComparison } = useAchievements();
  const {
    heroes,
    heroesList: contextHeroesList,
    heroMap,
    heroStats,
    statsMap: contextStatsMap,
    heroesLoading,
    statsLoading,
    heroesError,
    statsError,
    refetchHeroes,
    refetchStats,
  } = useData();

  // Parse heroes from URL query params
  const urlHeroes = useMemo(() => {
    const heroesParam = searchParams.get("heroes");
    if (heroesParam) {
      return heroesParam
        .split(",")
        .map((id) => Number.parseInt(id, 10))
        .filter((id) => Number.isFinite(id))
        .slice(0, 4);
    }
    return [];
  }, [searchParams]);

  const [search, setSearch] = useState("");

  // Track comparison when active
  useEffect(() => {
    if (urlHeroes.length >= 2) {
      trackComparison();
    }
  }, [urlHeroes.length, trackComparison]);

  const loading = heroesLoading || statsLoading;
  const error = heroesError || statsError;

  const heroesList = useMemo(() => {
    if (Array.isArray(contextHeroesList) && contextHeroesList.length > 0) return contextHeroesList;
    return asNamedEntityList(heroes);
  }, [contextHeroesList, heroes]);

  const statsMap = useMemo(() => {
    if (contextStatsMap && Object.keys(contextStatsMap).length > 0) return contextStatsMap;
    return asIdMap(heroStats, "hero_id");
  }, [contextStatsMap, heroStats]);

  const filteredHeroes = useMemo(() => {
    if (!search.trim()) return heroesList;
    return fuzzySearch(search, heroesList, (h) => h.name);
  }, [heroesList, search]);

  // Chunk heroes into grid rows for virtualized rendering
  const heroRows = useMemo(() => {
    const rows = [];
    for (let i = 0; i < filteredHeroes.length; i += COMPARE_GRID_COLS) {
      rows.push(filteredHeroes.slice(i, i + COMPARE_GRID_COLS));
    }
    return rows;
  }, [filteredHeroes]);

  const isHeroSelected = useCallback(
    (heroId) => urlHeroes.some((id) => String(id) === String(heroId)),
    [urlHeroes]
  );

  const toggleHero = useCallback(
    (heroId) => {
      let nextHeroes;
      if (isHeroSelected(heroId)) {
        nextHeroes = urlHeroes.filter((id) => String(id) !== String(heroId));
      } else {
        if (urlHeroes.length >= 4) {
          info(t("compare.maxHeroes"));
          return;
        }
        nextHeroes = [...urlHeroes, heroId];
      }
      if (nextHeroes.length > 0) {
        setSearchParams({ heroes: nextHeroes.join(",") }, { replace: true });
      } else {
        setSearchParams({}, { replace: true });
      }
    },
    [info, isHeroSelected, setSearchParams, t, urlHeroes]
  );

  const shareComparison = () => {
    const url = window.location.href;
    navigator.clipboard
      .writeText(url)
      .then(() => {
        success(t("compare.copied"));
      })
      .catch(() => {
        showError(t("compare.shareFail"));
      });
  };

  const exportComparisonAsImage = async () => {
    try {
      const tableElement = document.querySelector(".compare-table-container");
      if (!tableElement) {
        showError(t("compare.tableMissing"));
        return;
      }

      const canvas = await html2canvas(tableElement, {
        backgroundColor: "#1a1a2e",
        scale: 2,
      });
      const link = document.createElement("a");
      link.download = `deadlock-comparison-${Date.now()}.png`;
      link.href = canvas.toDataURL();
      link.click();
      success(t("compare.exported"));
    } catch (err) {
      showError(t("compare.exportError"));
      console.error(err);
    }
  };

  const getBestValue = (values, higherIsBetter = true) => {
    if (values.length === 0) return null;
    const numericValues = values.map((v) => parseFloat(v)).filter((v) => !isNaN(v));
    if (numericValues.length === 0) return null;
    return higherIsBetter ? Math.max(...numericValues) : Math.min(...numericValues);
  };

  const getWorstValue = (values, higherIsBetter = true) => {
    if (values.length === 0) return null;
    const numericValues = values.map((v) => parseFloat(v)).filter((v) => !isNaN(v));
    if (numericValues.length === 0) return null;
    return higherIsBetter ? Math.min(...numericValues) : Math.max(...numericValues);
  };

  const comparisonData = useMemo(() => {
    return urlHeroes.map((heroId) => {
      const hero =
        heroMap[heroId] ||
        heroesList.find((candidate) => String(candidate.id) === String(heroId)) || {
          id: heroId,
          name: t("common.unknownHero", { id: heroId }),
          images: {},
        };
      const stats = statsMap[heroId] || statsMap[String(heroId)];
      const matches = Number(stats?.matches) || 0;
      if (!stats || matches <= 0) {
        return {
          hero,
          missing: true,
          winRate: null,
          kda: null,
          avgKills: null,
          avgDeaths: null,
          avgAssists: null,
          avgDamage: null,
          avgLastHits: null,
          matches: 0,
        };
      }

      return {
        hero,
        missing: false,
        winRate: (((Number(stats.wins) || 0) / matches) * 100).toFixed(1),
        kda: (
          ((Number(stats.total_kills) || 0) + (Number(stats.total_assists) || 0)) /
          Math.max(Number(stats.total_deaths) || 0, 1)
        ).toFixed(2),
        avgKills: ((Number(stats.total_kills) || 0) / matches).toFixed(1),
        avgDeaths: ((Number(stats.total_deaths) || 0) / matches).toFixed(1),
        avgAssists: ((Number(stats.total_assists) || 0) / matches).toFixed(1),
        avgDamage: Math.round((Number(stats.total_player_damage) || 0) / matches),
        avgLastHits: Math.round((Number(stats.total_last_hits) || 0) / matches),
        matches,
      };
    });
  }, [urlHeroes, heroMap, statsMap, heroesList, t]);

  // Calculate best/worst values for highlighting
  const highlights = useMemo(() => {
    const withStats = comparisonData.filter((d) => !d.missing);
    const winRates = withStats.map((d) => parseFloat(d.winRate));
    const kdas = withStats.map((d) => parseFloat(d.kda));
    const kills = withStats.map((d) => parseFloat(d.avgKills));
    const deaths = withStats.map((d) => parseFloat(d.avgDeaths));
    const assists = withStats.map((d) => parseFloat(d.avgAssists));
    const damage = withStats.map((d) => d.avgDamage);
    const lastHits = withStats.map((d) => d.avgLastHits);

    return {
      bestWinRate: getBestValue(winRates),
      worstWinRate: getWorstValue(winRates),
      bestKDA: getBestValue(kdas),
      worstKDA: getWorstValue(kdas),
      bestKills: getBestValue(kills),
      worstKills: getWorstValue(kills),
      bestDeaths: getBestValue(deaths, false),
      worstDeaths: getWorstValue(deaths, false),
      bestAssists: getBestValue(assists),
      worstAssists: getWorstValue(assists),
      bestDamage: getBestValue(damage),
      worstDamage: getWorstValue(damage),
      bestLastHits: getBestValue(lastHits),
      worstLastHits: getWorstValue(lastHits),
    };
  }, [comparisonData]);

  const {
    bestWinRate,
    worstWinRate,
    bestKDA,
    worstKDA,
    bestKills,
    worstKills,
    bestDeaths,
    worstDeaths,
    bestAssists,
    worstAssists,
    bestDamage,
    worstDamage,
    bestLastHits,
    worstLastHits,
  } = highlights;

  const showBest = (value, best, worst) => {
    return comparisonData.length > 1 && best !== worst && value === best;
  };

  const showWorst = (value, best, worst) => {
    return comparisonData.length > 1 && best !== worst && value === worst;
  };

  const renderMetricCell = (data, index, value, formatted, best, worst, extraClass = "") => (
    <div
      key={index}
      className={`compare-cell ${extraClass} ${data.missing ? "compare-missing" : ""} ${
        !data.missing && showBest(value, best, worst) ? "compare-best" : ""
      } ${!data.missing && showWorst(value, best, worst) ? "compare-worst" : ""}`.trim()}
    >
      {data.missing ? "—" : formatted}
    </div>
  );

  const hasHeroData = heroesList.length > 0;
  const retryCompare = () => {
    refetchHeroes();
    refetchStats();
  };

  if (error && !hasHeroData && !loading)
    return (
      <div className="page-content animate-in">
        <ErrorMessage error={error} onRetry={retryCompare} />
      </div>
    );

  if (loading && !hasHeroData) return <PageLoader />;

  return (
    <div className="page-content animate-in">
      <Breadcrumb items={[{ label: t("nav.compare") }]} />
      {error && <ErrorMessage error={error} onRetry={retryCompare} />}
      <div className="catalog-header">
        <div className="catalog-heading">
          <h1>
            <BarChartIcon className="catalog-title-icon" />
            {t("compare.title")}
          </h1>
          <p>{t("compare.subtitle")}</p>
        </div>
      </div>

      {/* Hero Selection */}
      <div className="glass-card compare-selection">
        <h3>{t("compare.select", { count: urlHeroes.length })}</h3>
        <div className="compare-search">
          <div className="catalog-search-wrap">
            <SearchIcon className="catalog-search-icon" size={16} />
            <input
              type="search"
              className="input catalog-search"
              placeholder={t("compare.searchPlaceholder")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              id="compare-search"
              aria-label={t("compare.searchAria")}
            />
          </div>
          {search.trim() && (
            <span className="compare-search-count">
              {filteredHeroes.length} resultado{filteredHeroes.length === 1 ? "" : "s"}
            </span>
          )}
        </div>
        <VirtualList
          className="compare-hero-virtual"
          items={heroRows}
          itemHeight={COMPARE_ROW_HEIGHT}
          height={300}
          emptyMessage={t("compare.emptySearch")}
          ariaLabel={t("compare.listAria")}
          getItemKey={(row, index) => row.map((h) => h.id).join("-") || index}
          renderItem={(row) => (
            <div className="compare-hero-grid-row">
              {row.map((hero) => (
                <button
                  key={hero.id}
                  type="button"
                  className={`compare-hero-option ${isHeroSelected(hero.id) ? "selected" : ""}`}
                  onClick={() => toggleHero(hero.id)}
                  aria-pressed={isHeroSelected(hero.id)}
                >
                  <ImageWithFallback
                    src={getHeroImageUrl(hero)}
                    alt={hero.name}
                    fallbackIcon="⚔️"
                    className="compare-hero-img"
                  />
                  <span>{hero.name}</span>
                  {isHeroSelected(hero.id) && <span className="compare-check">✓</span>}
                </button>
              ))}
            </div>
          )}
        />
        {urlHeroes.length > 0 && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setSearchParams({}, { replace: true })}
          >
            {t("compare.clear")}
          </button>
        )}
        {urlHeroes.length === 0 && (
          <p className="compare-hint">{t("compare.needTwo")}</p>
        )}
        {urlHeroes.length === 1 && (
          <p className="compare-hint">{t("compare.addSecond")}</p>
        )}
      </div>

      {/* Comparison Table */}
      {comparisonData.length > 0 && (
        <div className="glass-card compare-table-container">
          <div className="compare-table-header">
            <h3>{t("compare.stats")}</h3>
            <div className="compare-table-actions">
              <button type="button" className="btn btn-ghost btn-sm" onClick={exportComparisonAsImage}>
                📷 Exportar Imagen
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={shareComparison}>
                📋 Compartir
              </button>
            </div>
          </div>
          <div className="compare-table">
            <div className="compare-row compare-header">
              <div className="compare-cell">{t("compare.metric")}</div>
              {comparisonData.map((data, i) => (
                <div key={i} className="compare-cell compare-hero-cell">
                  <ImageWithFallback
                    src={getHeroImageUrl(data.hero)}
                    alt={data.hero.name}
                    fallbackIcon="⚔️"
                    className="compare-table-img"
                  />
                  <span>{data.hero.name}</span>
                </div>
              ))}
            </div>

            <div className="compare-row">
              <div className="compare-cell">Tasa de victoria</div>
              {comparisonData.map((data, i) => {
                if (data.missing) {
                  return (
                    <div key={i} className="compare-cell compare-missing">
                      {t("compare.noStats")}
                    </div>
                  );
                }
                const val = parseFloat(data.winRate);
                return (
                  <div
                    key={i}
                    className={`compare-cell ${showBest(val, bestWinRate, worstWinRate) ? "compare-best" : ""} ${showWorst(val, bestWinRate, worstWinRate) ? "compare-worst" : ""}`}
                  >
                    <WinRateIndicator winRate={val} size="md" />
                  </div>
                );
              })}
            </div>

            <div className="compare-row">
              <div className="compare-cell">KDA</div>
              {comparisonData.map((data, i) =>
                renderMetricCell(
                  data,
                  i,
                  parseFloat(data.kda),
                  data.kda,
                  bestKDA,
                  worstKDA,
                  "compare-metric-value"
                )
              )}
            </div>

            <div className="compare-row">
              <div className="compare-cell">Bajas promedio</div>
              {comparisonData.map((data, i) =>
                renderMetricCell(data, i, parseFloat(data.avgKills), data.avgKills, bestKills, worstKills)
              )}
            </div>

            <div className="compare-row">
              <div className="compare-cell">Muertes promedio</div>
              {comparisonData.map((data, i) =>
                renderMetricCell(
                  data,
                  i,
                  parseFloat(data.avgDeaths),
                  data.avgDeaths,
                  bestDeaths,
                  worstDeaths
                )
              )}
            </div>

            <div className="compare-row">
              <div className="compare-cell">Asistencias promedio</div>
              {comparisonData.map((data, i) =>
                renderMetricCell(
                  data,
                  i,
                  parseFloat(data.avgAssists),
                  data.avgAssists,
                  bestAssists,
                  worstAssists
                )
              )}
            </div>

            <div className="compare-row">
              <div className="compare-cell">{t("compare.avgDamage")}</div>
              {comparisonData.map((data, i) =>
                renderMetricCell(
                  data,
                  i,
                  data.avgDamage,
                  formatNumber(data.avgDamage),
                  bestDamage,
                  worstDamage
                )
              )}
            </div>

            <div className="compare-row">
              <div className="compare-cell">{t("compare.avgLastHits")}</div>
              {comparisonData.map((data, i) =>
                renderMetricCell(
                  data,
                  i,
                  data.avgLastHits,
                  data.avgLastHits,
                  bestLastHits,
                  worstLastHits
                )
              )}
            </div>

            <div className="compare-row">
              <div className="compare-cell">Partidas</div>
              {comparisonData.map((data, i) => (
                <div key={i} className={`compare-cell ${data.missing ? "compare-missing" : ""}`}>
                  {data.matches > 0 ? formatNumber(data.matches) : "—"}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
