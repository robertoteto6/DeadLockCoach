import { useState, useMemo, useEffect, useCallback } from "react";
import { useApi } from "../hooks/useApi";
import { useData } from "../context/DataContext";
import { useNavigate } from "react-router-dom";
import { getHeroCounterStats, getHeroImageUrl } from "../api/deadlockApi";
import { analyzeWinRate } from "../utils/coachingEngine";
import { WinRateIndicator } from "../components/common/StatBar";
import { PageLoader } from "../components/common/LoadingSkeleton";
import ErrorMessage from "../components/common/ErrorMessage";
import Breadcrumb from "../components/common/Breadcrumb";
import { useToast } from "../components/common/Toast";
import ImageWithFallback from "../components/common/ImageWithFallback";
import "./CounterPick.css";

export default function CounterPick() {
  const navigate = useNavigate();
  const { success } = useToast();
  const { heroes, heroMap, heroesLoading, heroesError, refetchHeroes } = useData();
  const {
    data: counters,
    loading: countersLoading,
    error: countersError,
    refetch: refetchCounters,
  } = useApi((opts) => getHeroCounterStats({ same_lane_filter: false, min_matches: 50 }, opts));
  const [selectedEnemies, setSelectedEnemies] = useState([]);
  const [search, setSearch] = useState("");
  const [history, setHistory] = useState(() => {
    try {
      const saved = localStorage.getItem("counterPickHistory");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [showHistory, setShowHistory] = useState(false);

  // Save history to localStorage
  useEffect(() => {
    try {
      localStorage.setItem("counterPickHistory", JSON.stringify(history));
    } catch (e) {
      console.error("Failed to save counter-pick history:", e);
    }
  }, [history]);

  const heroList = useMemo(() => {
    if (!heroes) return [];
    return Object.values(heroes)
      .filter((h) => h.name)
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [heroes]);

  // Calculate best counter-picks against selected enemies
  const recommendations = useMemo(() => {
    if (!counters || selectedEnemies.length === 0) return [];

    // For each hero, calculate combined win rate against all selected enemies
    const heroScores = {};

    counters.forEach((c) => {
      if (selectedEnemies.includes(c.enemy_hero_id) && !selectedEnemies.includes(c.hero_id)) {
        if (!heroScores[c.hero_id]) {
          heroScores[c.hero_id] = { totalWr: 0, count: 0, totalMatches: 0 };
        }
        heroScores[c.hero_id].totalWr += (c.wins / c.matches) * 100;
        heroScores[c.hero_id].count += 1;
        heroScores[c.hero_id].totalMatches += c.matches;
      }
    });

    return Object.entries(heroScores)
      .map(([heroId, score]) => ({
        heroId: parseInt(heroId),
        hero: heroMap[parseInt(heroId)],
        avgWinRate: score.totalWr / score.count,
        matchupsAnalyzed: score.count,
        totalMatches: score.totalMatches,
      }))
      .filter((r) => r.hero && r.matchupsAnalyzed >= Math.min(selectedEnemies.length, 3))
      .sort((a, b) => b.avgWinRate - a.avgWinRate)
      .slice(0, 12);
  }, [counters, selectedEnemies, heroMap]);

  // Save current selection to history
  const saveToHistory = useCallback(() => {
    if (selectedEnemies.length === 0) return;
    const entry = {
      id: Date.now(),
      enemies: selectedEnemies.map((id) => ({ id, name: heroMap[id]?.name || `Hero #${id}` })),
      savedAt: new Date().toISOString(),
      recommendations: recommendations.slice(0, 5).map((r) => ({
        heroId: r.heroId,
        name: r.hero.name,
        avgWinRate: r.avgWinRate,
      })),
    };
    setHistory((prev) => [entry, ...prev].slice(0, 20)); // Keep last 20 entries
    success("Composición guardada en historial");
  }, [selectedEnemies, heroMap, recommendations, success]);

  const toggleEnemy = (heroId) => {
    setSelectedEnemies((prev) => {
      if (prev.includes(heroId)) return prev.filter((id) => id !== heroId);
      if (prev.length >= 6) return prev;
      return [...prev, heroId];
    });
  };

  const loadFromHistory = useCallback(
    (entry) => {
      setSelectedEnemies(entry.enemies.map((e) => e.id));
      setShowHistory(false);
      success("Composición cargada del historial");
    },
    [success]
  );

  const deleteFromHistory = useCallback((entryId) => {
    setHistory((prev) => prev.filter((h) => h.id !== entryId));
  }, []);

  const filteredHeroes = useMemo(() => {
    if (!search) return heroList;
    const q = search.toLowerCase();
    return heroList.filter((h) => h.name.toLowerCase().includes(q));
  }, [heroList, search]);

  if (heroesLoading) return <PageLoader />;
  if (heroesError)
    return (
      <div className="page-content animate-in">
        <ErrorMessage error={heroesError} onRetry={refetchHeroes} />
      </div>
    );

  return (
    <div className="page-content animate-in">
      <Breadcrumb items={[{ label: "Counter-Pick" }]} />
      <div className="page-header">
        <h1>🎯 Asesor de Counter-Pick</h1>
        <p>
          Selecciona los héroes enemigos y te recomendaremos los mejores counter-picks basados en
          datos estadísticos.
        </p>
      </div>

      {/* Selected Enemies */}
      <div className="glass-card cp-selected-section">
        <h3>Composición Enemiga ({selectedEnemies.length}/6)</h3>
        <div className="cp-selected-heroes">
          {selectedEnemies.length === 0 ? (
            <p className="cp-hint">Selecciona héroes enemigos de la lista inferior</p>
          ) : (
            selectedEnemies.map((id) => {
              const hero = heroMap[id];
              return (
                <div key={id} className="cp-selected-hero" onClick={() => toggleEnemy(id)}>
                  <ImageWithFallback
                    src={getHeroImageUrl(hero)}
                    alt={hero?.name}
                    fallbackIcon="⚔️"
                    style={{ width: "32px", height: "32px" }}
                  />
                  <span>{hero?.name || `#${id}`}</span>
                  <button
                    className="cp-remove"
                    aria-label={`Eliminar ${hero?.name || "héroe"} de la selección`}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleEnemy(id);
                    }}
                  >
                    ✕
                  </button>
                </div>
              );
            })
          )}
        </div>
        {selectedEnemies.length > 0 && (
          <>
            <button className="btn btn-ghost btn-sm" onClick={() => setSelectedEnemies([])}>
              Limpiar selección
            </button>
            <button className="btn btn-primary btn-sm" onClick={saveToHistory}>
              💾 Guardar en historial
            </button>
          </>
        )}
        {history.length > 0 && (
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => setShowHistory(!showHistory)}
            aria-label={showHistory ? "Ocultar historial" : "Mostrar historial"}
          >
            📜 Historial ({history.length})
          </button>
        )}
      </div>

      {/* History Panel */}
      {showHistory && history.length > 0 && (
        <div className="glass-card cp-history-panel">
          <h3>📜 Historial de Composiciones</h3>
          <div className="cp-history-list">
            {history.map((entry) => (
              <div key={entry.id} className="cp-history-entry">
                <div className="cp-history-header">
                  <span className="cp-history-date">
                    {new Date(entry.savedAt).toLocaleDateString("es-ES", {
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => deleteFromHistory(entry.id)}
                    aria-label="Eliminar del historial"
                  >
                    🗑️
                  </button>
                </div>
                <div className="cp-history-enemies">
                  {entry.enemies.map((e) => (
                    <ImageWithFallback
                      key={e.id}
                      src={getHeroImageUrl(e)}
                      alt={e.name}
                      title={e.name}
                      className="cp-history-hero-img"
                      fallbackIcon="⚔️"
                    />
                  ))}
                </div>
                <div className="cp-history-recommendations">
                  <span className="cp-history-rec-label">Top counters:</span>
                  {entry.recommendations.slice(0, 3).map((rec, j) => (
                    <span key={j} className="cp-history-rec">
                      {rec.name} ({rec.avgWinRate.toFixed(1)}%)
                    </span>
                  ))}
                </div>
                <button
                  className="btn btn-secondary btn-sm cp-history-load"
                  onClick={() => loadFromHistory(entry)}
                >
                  Cargar composición
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="cp-grid">
        {/* Hero Picker */}
        <div className="glass-card cp-picker">
          <h3>Seleccionar Enemigos</h3>
          <input
            type="text"
            className="input"
            placeholder="🔍 Buscar héroe..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            id="counter-pick-search"
          />
          <div className="cp-hero-list">
            {filteredHeroes.map((hero) => (
              <div
                key={hero.id}
                className={`cp-hero-option ${selectedEnemies.includes(hero.id) ? "selected" : ""}`}
                onClick={() => toggleEnemy(hero.id)}
                role="button"
                tabIndex={0}
                aria-pressed={selectedEnemies.includes(hero.id)}
                aria-label={`${selectedEnemies.includes(hero.id) ? "Deseleccionar" : "Seleccionar"} ${hero.name}`}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    toggleEnemy(hero.id);
                  }
                }}
              >
                <ImageWithFallback
                  src={getHeroImageUrl(hero)}
                  alt={hero.name}
                  fallbackIcon="⚔️"
                  style={{ width: "28px", height: "28px" }}
                />
                <span>{hero.name}</span>
                {selectedEnemies.includes(hero.id) && (
                  <span className="cp-check" aria-hidden="true">
                    ✓
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Recommendations */}
        <div className="cp-recommendations">
          <div className="glass-card">
            <h3>🏆 Counter-Picks Recomendados</h3>
            {countersLoading ? (
              <PageLoader />
            ) : countersError ? (
              <ErrorMessage error={countersError} onRetry={refetchCounters} />
            ) : selectedEnemies.length === 0 ? (
              <div className="empty-state">
                <span className="empty-icon">🎯</span>
                <p>Selecciona al menos un héroe enemigo para ver recomendaciones</p>
              </div>
            ) : recommendations.length === 0 ? (
              <div className="empty-state">
                <span className="empty-icon">📊</span>
                <p>Cargando datos de matchups...</p>
              </div>
            ) : (
              <div className="cp-results">
                {recommendations.map((rec, i) => {
                  const tier = analyzeWinRate(rec.avgWinRate);
                  return (
                    <div
                      key={rec.heroId}
                      className="cp-result-row"
                      onClick={() => navigate(`/heroes/${rec.heroId}`)}
                      style={{ cursor: "pointer" }}
                    >
                      <span className="cp-result-rank">#{i + 1}</span>
                      <ImageWithFallback
                        src={getHeroImageUrl(rec.hero)}
                        alt={rec.hero.name}
                        className="cp-result-img"
                        fallbackIcon="⚔️"
                      />
                      <div className="cp-result-info">
                        <span className="cp-result-name">{rec.hero.name}</span>
                        <span className="cp-result-meta">
                          {rec.matchupsAnalyzed} matchups • {rec.totalMatches.toLocaleString()}{" "}
                          games
                        </span>
                      </div>
                      <WinRateIndicator winRate={rec.avgWinRate} size="md" />
                      <div
                        className="cp-result-tier"
                        style={{ background: tier.color, color: "#0a0a0f" }}
                      >
                        {tier.tier}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
