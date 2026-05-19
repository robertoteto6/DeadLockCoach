/* global html2canvas */
import { useState, useMemo, useEffect } from "react";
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

  const [selectedHeroes, setSelectedHeroes] = useState(urlHeroes);
  const [search, setSearch] = useState("");

  // Update URL when selection changes
  useEffect(() => {
    if (selectedHeroes.length > 0) {
      setSearchParams({ heroes: selectedHeroes.join(",") }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  }, [selectedHeroes, setSearchParams]);

  // Track comparison when active
  useEffect(() => {
    if (selectedHeroes.length >= 2) {
      trackComparison();
    }
  }, [selectedHeroes.length, trackComparison]);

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
    setSelectedHeroes((prev) => {
      if (prev.includes(heroId)) {
        return prev.filter((id) => id !== heroId);
      }
      if (prev.length >= 4) return prev;
      return [...prev, heroId];
    });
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

      // Use html2canvas if available, otherwise try basic canvas approach
      if (typeof html2canvas !== "undefined") {
        const canvas = await html2canvas(tableElement, {
          backgroundColor: "#1a1a2e",
          scale: 2,
        });
        const link = document.createElement("a");
        link.download = `deadlock-comparison-${Date.now()}.png`;
        link.href = canvas.toDataURL();
        link.click();
        success("Comparación exportada como imagen");
      } else {
        // Fallback: try to use browser's print to PDF
        const printWindow = window.open("", "", "width=800,height=600");
        const content = tableElement.innerHTML;
        printWindow.document.write(`
          <html>
            <head>
              <title>Comparación de Héroes - DeadlockCoach</title>
              <style>
                body { font-family: Arial, sans-serif; background: #1a1a2e; color: white; padding: 20px; }
                .compare-table { width: 100%; border-collapse: collapse; }
                .compare-row { display: flex; border-bottom: 1px solid #333; }
                .compare-cell { flex: 1; padding: 10px; }
                .compare-header { font-weight: bold; background: #2a2a4e; }
                .compare-best { color: #4ade80; font-weight: bold; }
                .compare-worst { color: #f87171; font-weight: bold; }
              </style>
            </head>
            <body>
              <h2>Comparación de Héroes - DeadlockCoach</h2>
              ${content}
            </body>
          </html>
        `);
        printWindow.document.close();
        printWindow.print();
        success("Ventana de impresión abierta. Guarda como PDF.");
      }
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

    return {
      hero,
      winRate: ((stats.wins / stats.matches) * 100).toFixed(1),
      kda: ((stats.total_kills + stats.total_assists) / Math.max(stats.total_deaths, 1)).toFixed(2),
      avgKills: (stats.total_kills / stats.matches).toFixed(1),
      avgDeaths: (stats.total_deaths / stats.matches).toFixed(1),
      avgAssists: (stats.total_assists / stats.matches).toFixed(1),
      avgDamage: Math.round(stats.total_player_damage / stats.matches),
      avgLastHits: Math.round(stats.total_last_hits / stats.matches),
      matches: stats.matches,
    };
  };

  const comparisonData = selectedHeroes.map(getHeroComparisonData).filter(Boolean);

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
  const worstDeaths = getWorstValue(deaths, false);
  const bestAssists = getBestValue(assists);
  const bestDamage = getBestValue(damage);
  const bestLastHits = getBestValue(lastHits);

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
        <h3>Seleccionar Héroes ({selectedHeroes.length}/4)</h3>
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
              className={`compare-hero-option ${selectedHeroes.includes(hero.id) ? "selected" : ""}`}
              onClick={() => toggleHero(hero.id)}
              role="button"
              tabIndex={0}
              aria-pressed={selectedHeroes.includes(hero.id)}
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
              {selectedHeroes.includes(hero.id) && <span className="compare-check">✓</span>}
            </div>
          ))}
        </div>
        {selectedHeroes.length > 0 && (
          <button className="btn btn-ghost btn-sm" onClick={() => setSelectedHeroes([])}>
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
              {comparisonData.map((data, i) => (
                <div
                  key={i}
                  className={`compare-cell ${parseFloat(data.winRate) === bestWinRate ? "compare-best" : ""} ${parseFloat(data.winRate) === worstWinRate ? "compare-worst" : ""}`}
                >
                  <WinRateIndicator winRate={parseFloat(data.winRate)} size="md" />
                </div>
              ))}
            </div>

            <div className="compare-row">
              <div className="compare-cell">KDA</div>
              {comparisonData.map((data, i) => (
                <div
                  key={i}
                  className={`compare-cell ${parseFloat(data.kda) === bestKDA ? "compare-best" : ""} ${parseFloat(data.kda) === worstKDA ? "compare-worst" : ""}`}
                  style={{ fontFamily: "var(--font-display)", fontWeight: 600 }}
                >
                  {data.kda}
                </div>
              ))}
            </div>

            <div className="compare-row">
              <div className="compare-cell">Kills Avg</div>
              {comparisonData.map((data, i) => (
                <div
                  key={i}
                  className={`compare-cell ${parseFloat(data.avgKills) === bestKills ? "compare-best" : ""}`}
                >
                  {data.avgKills}
                </div>
              ))}
            </div>

            <div className="compare-row">
              <div className="compare-cell">Deaths Avg</div>
              {comparisonData.map((data, i) => (
                <div
                  key={i}
                  className={`compare-cell ${parseFloat(data.avgDeaths) === worstDeaths ? "compare-worst" : ""}`}
                >
                  {data.avgDeaths}
                </div>
              ))}
            </div>

            <div className="compare-row">
              <div className="compare-cell">Assists Avg</div>
              {comparisonData.map((data, i) => (
                <div
                  key={i}
                  className={`compare-cell ${parseFloat(data.avgAssists) === bestAssists ? "compare-best" : ""}`}
                >
                  {data.avgAssists}
                </div>
              ))}
            </div>

            <div className="compare-row">
              <div className="compare-cell">Daño Avg</div>
              {comparisonData.map((data, i) => (
                <div
                  key={i}
                  className={`compare-cell ${data.avgDamage === bestDamage ? "compare-best" : ""}`}
                >
                  {data.avgDamage.toLocaleString()}
                </div>
              ))}
            </div>

            <div className="compare-row">
              <div className="compare-cell">Last Hits Avg</div>
              {comparisonData.map((data, i) => (
                <div
                  key={i}
                  className={`compare-cell ${data.avgLastHits === bestLastHits ? "compare-best" : ""}`}
                >
                  {data.avgLastHits}
                </div>
              ))}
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
