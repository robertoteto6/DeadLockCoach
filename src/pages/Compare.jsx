import { useState, useMemo, useEffect } from "react";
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
import "./Compare.css";

export default function Compare() {
  const { success, error: showError } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const { trackComparison } = useAchievements();
  const {
    heroes,
    heroStats,
    heroMap,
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
        .map((id) => parseInt(id))
        .filter((id) => !isNaN(id));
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

  const statsMap = useMemo(() => {
    if (!heroStats) return {};
    const map = {};
    heroStats.forEach((s) => {
      map[s.hero_id] = s;
    });
    return map;
  }, [heroStats]);

  const heroList = useMemo(() => {
    if (!heroes) return [];
    return Object.values(heroes)
      .filter((h) => h.name)
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [heroes]);

  const filteredHeroes = useMemo(() => {
    if (!search) return heroList;
    const q = search.toLowerCase();
    return heroList.filter((h) => h.name.toLowerCase().includes(q));
  }, [heroList, search]);

  const toggleHero = (heroId) => {
    let nextHeroes;
    if (urlHeroes.includes(heroId)) {
      nextHeroes = urlHeroes.filter((id) => id !== heroId);
    } else {
      if (urlHeroes.length >= 4) return;
      nextHeroes = [...urlHeroes, heroId];
    }
    if (nextHeroes.length > 0) {
      setSearchParams({ heroes: nextHeroes.join(",") }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  };

  const shareComparison = () => {
    const url = window.location.href;
    navigator.clipboard
      .writeText(url)
      .then(() => {
        success("Enlace de comparación copiado al portapapeles");
      })
      .catch(() => {
        showError("No se pudo copiar el enlace al portapapeles");
      });
  };

  const exportComparisonAsImage = async () => {
    try {
      const tableElement = document.querySelector(".compare-table-container");
      if (!tableElement) {
        showError("No se encontró la tabla de comparación");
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
      success("Comparación exportada como imagen");
    } catch (err) {
      showError("Error al exportar la comparación");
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

  const getHeroComparisonData = (heroId) => {
    const hero = heroMap[heroId];
    const stats = statsMap[heroId];
    if (!hero || !stats) return null;
    const matches = Number(stats.matches) || 0;
    if (matches <= 0) return null;

    return {
      hero,
      winRate: (((Number(stats.wins) || 0) / matches) * 100).toFixed(1),
      kda: (((Number(stats.total_kills) || 0) + (Number(stats.total_assists) || 0)) / Math.max(Number(stats.total_deaths) || 0, 1)).toFixed(2),
      avgKills: ((Number(stats.total_kills) || 0) / matches).toFixed(1),
      avgDeaths: ((Number(stats.total_deaths) || 0) / matches).toFixed(1),
      avgAssists: ((Number(stats.total_assists) || 0) / matches).toFixed(1),
      avgDamage: Math.round((Number(stats.total_player_damage) || 0) / matches),
      avgLastHits: Math.round((Number(stats.total_last_hits) || 0) / matches),
      matches,
    };
  };

  const comparisonData = urlHeroes.map(getHeroComparisonData).filter(Boolean);

  // Calculate best/worst values for highlighting
  const winRates = comparisonData.map((d) => parseFloat(d.winRate));
  const kdas = comparisonData.map((d) => parseFloat(d.kda));
  const kills = comparisonData.map((d) => parseFloat(d.avgKills));
  const deaths = comparisonData.map((d) => parseFloat(d.avgDeaths));
  const assists = comparisonData.map((d) => parseFloat(d.avgAssists));
  const damage = comparisonData.map((d) => d.avgDamage);
  const lastHits = comparisonData.map((d) => d.avgLastHits);

  const bestWinRate = getBestValue(winRates);
  const worstWinRate = getWorstValue(winRates);
  const bestKDA = getBestValue(kdas);
  const worstKDA = getWorstValue(kdas);
  const bestKills = getBestValue(kills);
  const worstKills = getWorstValue(kills);
  const bestDeaths = getBestValue(deaths, false);
  const worstDeaths = getWorstValue(deaths, false);
  const bestAssists = getBestValue(assists);
  const worstAssists = getWorstValue(assists);
  const bestDamage = getBestValue(damage);
  const worstDamage = getWorstValue(damage);
  const bestLastHits = getBestValue(lastHits);
  const worstLastHits = getWorstValue(lastHits);

  const showBest = (value, best, worst) => {
    return comparisonData.length > 1 && best !== worst && value === best;
  };

  const showWorst = (value, best, worst) => {
    return comparisonData.length > 1 && best !== worst && value === worst;
  };

  if (loading) return <PageLoader />;
  if (error)
    return (
      <div className="page-content animate-in">
        <ErrorMessage
          error={error}
          onRetry={() => {
            refetchHeroes();
            refetchStats();
          }}
        />
      </div>
    );

  return (
    <div className="page-content animate-in">
      <Breadcrumb items={[{ label: "Comparador" }]} />
      <div className="page-header">
        <h1>⚖️ Comparador de Héroes</h1>
        <p>Selecciona hasta 4 héroes para comparar sus estadísticas lado a lado.</p>
      </div>

      {/* Hero Selection */}
      <div className="glass-card compare-selection">
        <h3>Seleccionar Héroes ({urlHeroes.length}/4)</h3>
        <div className="compare-search">
          <input
            type="text"
            className="input"
            placeholder="🔍 Buscar héroe..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            id="compare-search"
          />
        </div>
        <div className="compare-hero-grid">
          {filteredHeroes.map((hero) => (
            <div
              key={hero.id}
              className={`compare-hero-option ${urlHeroes.includes(hero.id) ? "selected" : ""}`}
              onClick={() => toggleHero(hero.id)}
              role="button"
              tabIndex={0}
              aria-pressed={urlHeroes.includes(hero.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter") toggleHero(hero.id);
              }}
            >
              <ImageWithFallback
                src={getHeroImageUrl(hero)}
                alt={hero.name}
                fallbackIcon="⚔️"
                className="compare-hero-img"
              />
              <span>{hero.name}</span>
              {urlHeroes.includes(hero.id) && <span className="compare-check">✓</span>}
            </div>
          ))}
        </div>
        {urlHeroes.length > 0 && (
          <button className="btn btn-ghost btn-sm" onClick={() => setSearchParams({}, { replace: true })}>
            Limpiar selección
          </button>
        )}
      </div>

      {/* Comparison Table */}
      {comparisonData.length > 0 && (
        <div className="glass-card compare-table-container">
          <div className="compare-table-header">
            <h3>Comparación de Estadísticas</h3>
            <div style={{ display: "flex", gap: "8px" }}>
              <button className="btn btn-ghost btn-sm" onClick={exportComparisonAsImage}>
                📷 Exportar Imagen
              </button>
              <button className="btn btn-ghost btn-sm" onClick={shareComparison}>
                📋 Compartir
              </button>
            </div>
          </div>
          <div className="compare-table">
            <div className="compare-row compare-header">
              <div className="compare-cell">Métrica</div>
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
              <div className="compare-cell">Win Rate</div>
              {comparisonData.map((data, i) => {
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
              {comparisonData.map((data, i) => {
                const val = parseFloat(data.kda);
                return (
                  <div
                    key={i}
                    className={`compare-cell ${showBest(val, bestKDA, worstKDA) ? "compare-best" : ""} ${showWorst(val, bestKDA, worstKDA) ? "compare-worst" : ""}`}
                    style={{ fontFamily: "var(--font-display)", fontWeight: 600 }}
                  >
                    {data.kda}
                  </div>
                );
              })}
            </div>

            <div className="compare-row">
              <div className="compare-cell">Kills Avg</div>
              {comparisonData.map((data, i) => {
                const val = parseFloat(data.avgKills);
                return (
                  <div
                    key={i}
                    className={`compare-cell ${showBest(val, bestKills, worstKills) ? "compare-best" : ""}`}
                  >
                    {data.avgKills}
                  </div>
                );
              })}
            </div>

            <div className="compare-row">
              <div className="compare-cell">Deaths Avg</div>
              {comparisonData.map((data, i) => {
                const val = parseFloat(data.avgDeaths);
                return (
                  <div
                    key={i}
                    className={`compare-cell ${showBest(val, bestDeaths, worstDeaths) ? "compare-best" : ""} ${showWorst(val, bestDeaths, worstDeaths) ? "compare-worst" : ""}`}
                  >
                    {data.avgDeaths}
                  </div>
                );
              })}
            </div>

            <div className="compare-row">
              <div className="compare-cell">Assists Avg</div>
              {comparisonData.map((data, i) => {
                const val = parseFloat(data.avgAssists);
                return (
                  <div
                    key={i}
                    className={`compare-cell ${showBest(val, bestAssists, worstAssists) ? "compare-best" : ""}`}
                  >
                    {data.avgAssists}
                  </div>
                );
              })}
            </div>

            <div className="compare-row">
              <div className="compare-cell">Daño Avg</div>
              {comparisonData.map((data, i) => {
                const val = data.avgDamage;
                return (
                  <div
                    key={i}
                    className={`compare-cell ${showBest(val, bestDamage, worstDamage) ? "compare-best" : ""}`}
                  >
                    {val.toLocaleString()}
                  </div>
                );
              })}
            </div>

            <div className="compare-row">
              <div className="compare-cell">Last Hits Avg</div>
              {comparisonData.map((data, i) => {
                const val = data.avgLastHits;
                return (
                  <div
                    key={i}
                    className={`compare-cell ${showBest(val, bestLastHits, worstLastHits) ? "compare-best" : ""}`}
                  >
                    {val}
                  </div>
                );
              })}
            </div>

            <div className="compare-row">
              <div className="compare-cell">Partidas</div>
              {comparisonData.map((data, i) => (
                <div key={i} className="compare-cell">
                  {data.matches.toLocaleString()}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
