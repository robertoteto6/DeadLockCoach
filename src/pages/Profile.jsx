import { useState, useMemo, useEffect, useRef } from "react";
import { useApi } from "../hooks/useApi";
import { useLazyApi } from "../hooks/useApi";
import { useFavorites } from "../hooks/useFavorites";
import {
  searchSteamPlayer,
  getPlayerMatchHistory,
  getPlayerHeroStats,
  getHeroes,
  getSteamProfiles,
  getPlayerMMRHistory,
  getMMRDistribution,
  getPlayerEnemyStats,
  getPlayerMateStats,
  getHeroImageUrl,
} from "../api/deadlockApi";
import { WinRateIndicator } from "../components/common/StatBar";
import { LoadingSpinner } from "../components/common/LoadingSkeleton";
import Breadcrumb from "../components/common/Breadcrumb";
import { exportPlayerStats } from "../utils/exportData";
import { useToast } from "../components/common/Toast";
import "./Profile.css";

export default function Profile() {
  const { data: heroes } = useApi((opts) => getHeroes(opts));
  const { success, info } = useToast();
  const { addPlayerProfile, removePlayerProfile, isPlayerFavorite } = useFavorites();
  const [searchQuery, setSearchQuery] = useState("");
  const [accountId, setAccountId] = useState("");
  const [activeTab, setActiveTab] = useState("stats");
  const [compareMode, setCompareMode] = useState(false);
  const [compareAccountId, setCompareAccountId] = useState("");
  const [compareProfile, setCompareProfile] = useState(null);
  const [compareStats, setCompareStats] = useState(null);
  const {
    data: searchResults,
    loading: searchLoading,
    execute: doSearch,
  } = useLazyApi(searchSteamPlayer);
  const {
    data: matchHistory,
    loading: historyLoading,
    execute: fetchHistory,
  } = useLazyApi(getPlayerMatchHistory);
  const {
    data: playerStats,
    loading: statsLoading,
    execute: fetchStats,
  } = useLazyApi((id) => getPlayerHeroStats(id));
  const { data: profile, execute: fetchProfile } = useLazyApi((id) => getSteamProfiles(id));
  const {
    data: mmrHistory,
    loading: mmrLoading,
    execute: fetchMMR,
  } = useLazyApi((id) => getPlayerMMRHistory(id));
  const {
    data: mmrDistribution,
    loading: mmrDistLoading,
    execute: fetchMMRDistribution,
  } = useLazyApi(() => getMMRDistribution());
  const {
    data: enemyStats,
    loading: enemyLoading,
    execute: fetchEnemyStats,
  } = useLazyApi((id) => getPlayerEnemyStats(id));
  const {
    data: mateStats,
    loading: mateLoading,
    execute: fetchMateStats,
  } = useLazyApi((id) => getPlayerMateStats(id));

  const debounceRef = useRef(null);

  // Debounced auto-search for Steam names
  useEffect(() => {
    if (!searchQuery.trim() || /^\d+$/.test(searchQuery.trim())) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      doSearch(searchQuery.trim());
    }, 500);
    return () => clearTimeout(debounceRef.current);
  }, [searchQuery, doSearch]);

  const heroMap = useMemo(() => {
    if (!heroes) return {};
    const map = {};
    Object.values(heroes).forEach((h) => {
      map[h.id] = h;
    });
    return map;
  }, [heroes]);

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;

    // Check if it's a SteamID3 (numeric)
    if (/^\d+$/.test(searchQuery.trim())) {
      const id = searchQuery.trim();
      setAccountId(id);
      await Promise.all([
        fetchHistory(id),
        fetchStats(id),
        fetchProfile(id),
        fetchMMR(id),
        fetchMMRDistribution(),
        fetchEnemyStats(id),
        fetchMateStats(id),
      ]);
    } else {
      await doSearch(searchQuery.trim());
    }
  };

  const selectPlayer = async (player) => {
    const id = String(player.account_id);
    setAccountId(id);
    await Promise.all([
      fetchHistory(id),
      fetchStats(id),
      fetchProfile(id),
      fetchMMR(id),
      fetchMMRDistribution(),
      fetchEnemyStats(id),
      fetchMateStats(id),
    ]);
  };

  const toggleFavorite = () => {
    if (playerProfile && accountId) {
      if (isPlayerFavorite(accountId)) {
        removePlayerProfile(accountId);
        info("Jugador eliminado de favoritos");
      } else {
        addPlayerProfile(accountId, playerProfile[0]?.personaname, playerProfile[0]?.avatarfull);
        success("Jugador añadido a favoritos");
      }
    }
  };

  const startCompare = async () => {
    if (!accountId || !compareAccountId || accountId === compareAccountId) {
      info("Selecciona un jugador diferente para comparar");
      return;
    }
    const [compProfile, compStats] = await Promise.all([
      fetchProfile(compareAccountId),
      fetchStats(compareAccountId),
    ]);
    setCompareProfile(compProfile);
    setCompareStats(compStats);
    setCompareMode(true);
    success("Modo comparación activado");
  };

  const clearCompare = () => {
    setCompareMode(false);
    setCompareAccountId("");
    setCompareProfile(null);
    setCompareStats(null);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") handleSearch();
  };

  // Sort player hero stats by matches
  const sortedStats = useMemo(() => {
    if (!playerStats) return [];
    return [...playerStats].sort((a, b) => (b.matches_played || 0) - (a.matches_played || 0));
  }, [playerStats]);

  // Sort match history
  const sortedHistory = useMemo(() => {
    if (!matchHistory) return [];
    return [...matchHistory].sort((a, b) => (b.start_time || 0) - (a.start_time || 0));
  }, [matchHistory]);

  const playerProfile = profile?.[0];

  return (
    <div className="page-content animate-in">
      <Breadcrumb items={[{ label: "Perfil" }]} />
      <div className="page-header">
        <h1>👤 Perfil del Jugador</h1>
        <p>
          Busca tu perfil por nombre de Steam o SteamID3 para ver tus estadísticas y match history.
        </p>
      </div>

      {/* Search */}
      <div className="glass-card profile-search-section">
        <div className="profile-search-row">
          <input
            type="text"
            className="input profile-search-input"
            placeholder="Nombre de Steam o SteamID3 (ej: 123456789)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            id="player-search"
          />
          <button className="btn btn-primary" onClick={handleSearch} disabled={searchLoading}>
            {searchLoading ? "..." : "Buscar"}
          </button>
        </div>

        {/* Search Results */}
        {searchResults && searchResults.length > 0 && !accountId && (
          <div className="profile-search-results">
            <h4>Resultados:</h4>
            {searchResults.map((player, i) => (
              <div key={i} className="search-result-item" onClick={() => selectPlayer(player)}>
                {player.avatarfull && (
                  <img src={player.avatarfull} alt="" className="search-result-avatar" />
                )}
                <div>
                  <span className="search-result-name">{player.personaname}</span>
                  <span className="search-result-id">ID: {player.account_id}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Profile Content */}
      {accountId && (
        <>
          {/* Player Banner */}
          {playerProfile && (
            <div className="glass-card profile-banner">
              {playerProfile.avatarfull && (
                <img src={playerProfile.avatarfull} alt="" className="profile-avatar" />
              )}
              <div className="profile-banner-info">
                <h2>{playerProfile.personaname || `Jugador #${accountId}`}</h2>
                <span className="profile-steam-id">SteamID3: {accountId}</span>
              </div>
              <div className="profile-banner-actions">
                <button
                  className={`btn btn-ghost btn-sm ${isPlayerFavorite(accountId) ? "active" : ""}`}
                  onClick={toggleFavorite}
                  aria-label={
                    isPlayerFavorite(accountId) ? "Eliminar de favoritos" : "Añadir a favoritos"
                  }
                >
                  {isPlayerFavorite(accountId) ? "⭐" : "☆"}
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => setCompareMode(!compareMode)}
                  aria-label={
                    compareMode ? "Salir de modo comparación" : "Activar modo comparación"
                  }
                >
                  ⚖️ Comparar
                </button>
              </div>
            </div>
          )}

          {/* Compare Mode */}
          {compareMode && (
            <div className="glass-card profile-compare-section">
              <h3>⚖️ Modo Comparación</h3>
              <div className="compare-input-row">
                <input
                  type="text"
                  className="input"
                  placeholder="ID del jugador a comparar..."
                  value={compareAccountId}
                  onChange={(e) => setCompareAccountId(e.target.value)}
                />
                <button className="btn btn-primary" onClick={startCompare}>
                  Comparar
                </button>
                <button className="btn btn-ghost" onClick={clearCompare}>
                  ✕
                </button>
              </div>
              {compareProfile && compareStats && (
                <div className="compare-results">
                  <div className="compare-player-card">
                    <h4>{playerProfile[0]?.personaname || `Jugador #${accountId}`}</h4>
                    <div className="compare-stats">
                      <div className="compare-stat">
                        <span className="compare-stat-label">MMR Actual</span>
                        <span className="compare-stat-value">
                          {mmrHistory?.[mmrHistory.length - 1]?.mmr || "—"}
                        </span>
                      </div>
                      <div className="compare-stat">
                        <span className="compare-stat-label">Win Rate Global</span>
                        <span className="compare-stat-value">
                          {playerStats
                            ? (
                                (playerStats.reduce((acc, s) => acc + s.wins, 0) /
                                  playerStats.reduce(
                                    (acc, s) => acc + (s.matches_played || 0),
                                    0
                                  )) *
                                100
                              ).toFixed(1)
                            : "—"}
                          %
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="compare-player-card">
                    <h4>{compareProfile[0]?.personaname || `Jugador #${compareAccountId}`}</h4>
                    <div className="compare-stats">
                      <div className="compare-stat">
                        <span className="compare-stat-label">MMR Actual</span>
                        <span className="compare-stat-value">—</span>
                      </div>
                      <div className="compare-stat">
                        <span className="compare-stat-label">Win Rate Global</span>
                        <span className="compare-stat-value">
                          {compareStats
                            ? (
                                (compareStats.reduce((acc, s) => acc + s.wins, 0) /
                                  compareStats.reduce(
                                    (acc, s) => acc + (s.matches_played || 0),
                                    0
                                  )) *
                                100
                              ).toFixed(1)
                            : "—"}
                          %
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Tabs */}
          <div className="tabs" style={{ marginTop: "var(--space-lg)" }}>
            <button
              className={`tab ${activeTab === "stats" ? "active" : ""}`}
              onClick={() => setActiveTab("stats")}
            >
              Estadísticas
            </button>
            <button
              className={`tab ${activeTab === "history" ? "active" : ""}`}
              onClick={() => setActiveTab("history")}
            >
              Historial
            </button>
            <button
              className={`tab ${activeTab === "mmr" ? "active" : ""}`}
              onClick={() => setActiveTab("mmr")}
            >
              MMR
            </button>
            <button
              className={`tab ${activeTab === "social" ? "active" : ""}`}
              onClick={() => setActiveTab("social")}
            >
              Social
            </button>
            {activeTab === "stats" && playerStats && playerStats.length > 0 && (
              <button
                className="btn btn-ghost btn-sm"
                onClick={() =>
                  exportPlayerStats(playerStats, playerProfile?.[0]?.personaname || accountId)
                }
                style={{ marginLeft: "auto" }}
                aria-label="Exportar estadísticas del jugador a CSV"
              >
                📥 Exportar CSV
              </button>
            )}
          </div>

          {/* Hero Stats */}
          {activeTab === "stats" && (
            <div className="glass-card">
              <h3>📊 Estadísticas por Héroe</h3>
              {statsLoading ? (
                <LoadingSpinner text="Cargando estadísticas..." />
              ) : sortedStats.length > 0 ? (
                <table className="data-table" style={{ marginTop: "var(--space-md)" }}>
                  <thead>
                    <tr>
                      <th>Héroe</th>
                      <th>Partidas</th>
                      <th>Win Rate</th>
                      <th>Kills Avg</th>
                      <th>Deaths Avg</th>
                      <th>Assists Avg</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedStats.map((stat, i) => {
                      const hero = heroMap[stat.hero_id];
                      const matches = stat.matches_played ?? 0;
                      const wr = matches > 0 ? (stat.wins / matches) * 100 : 0;
                      return (
                        <tr key={i}>
                          <td style={{ fontWeight: 600 }}>
                            {hero?.name || `Hero #${stat.hero_id}`}
                          </td>
                          <td>{matches}</td>
                          <td>
                            <WinRateIndicator winRate={wr} size="sm" />
                          </td>
                          <td>{matches > 0 ? (stat.kills / matches).toFixed(1) : "—"}</td>
                          <td>{matches > 0 ? (stat.deaths / matches).toFixed(1) : "—"}</td>
                          <td>{matches > 0 ? (stat.assists / matches).toFixed(1) : "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                <div className="empty-state">
                  <span className="empty-icon">📊</span>
                  <p>No se encontraron estadísticas para este jugador</p>
                </div>
              )}
            </div>
          )}

          {/* MMR History */}
          {activeTab === "mmr" && (
            <div className="glass-card">
              <h3>📈 Historial de MMR</h3>
              {mmrLoading ? (
                <LoadingSpinner text="Cargando historial MMR..." />
              ) : mmrHistory && mmrHistory.length > 0 ? (
                <div className="mmr-chart-container" style={{ marginTop: "var(--space-md)" }}>
                  <div className="mmr-summary">
                    <div className="mmr-stat">
                      <span className="mmr-stat-label">MMR Actual</span>
                      <span className="mmr-stat-value" style={{ color: "var(--accent-amber)" }}>
                        {mmrHistory[mmrHistory.length - 1]?.mmr || "—"}
                      </span>
                    </div>
                    <div className="mmr-stat">
                      <span className="mmr-stat-label">MMR Más Alto</span>
                      <span className="mmr-stat-value" style={{ color: "var(--accent-green)" }}>
                        {Math.max(...mmrHistory.map((e) => e.mmr))}
                      </span>
                    </div>
                    <div className="mmr-stat">
                      <span className="mmr-stat-label">MMR Más Bajo</span>
                      <span className="mmr-stat-value" style={{ color: "var(--accent-red)" }}>
                        {Math.min(...mmrHistory.map((e) => e.mmr))}
                      </span>
                    </div>
                  </div>
                  <div className="mmr-svg-chart">
                    {(() => {
                      const data = mmrHistory.slice(-60);
                      if (data.length < 2) return null;
                      const maxMmr = Math.max(...data.map((e) => e.mmr));
                      const minMmr = Math.min(...data.map((e) => e.mmr));
                      const range = maxMmr - minMmr || 1;
                      const w = 600;
                      const h = 200;
                      const padX = 40;
                      const padY = 20;
                      const chartW = w - padX * 2;
                      const chartH = h - padY * 2;

                      const points = data.map((entry, i) => ({
                        x: padX + (i / (data.length - 1)) * chartW,
                        y: padY + chartH - ((entry.mmr - minMmr) / range) * chartH,
                        mmr: entry.mmr,
                        date: new Date(entry.match_time * 1000).toLocaleDateString("es-ES"),
                      }));

                      const linePath = points
                        .map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`)
                        .join(" ");
                      const areaPath =
                        linePath +
                        ` L${points[points.length - 1].x},${padY + chartH} L${points[0].x},${padY + chartH} Z`;

                      return (
                        <svg
                          viewBox={`0 0 ${w} ${h}`}
                          className="mmr-line-chart"
                          preserveAspectRatio="xMidYMid meet"
                        >
                          <defs>
                            <linearGradient id="mmrGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="var(--accent-amber)" stopOpacity="0.3" />
                              <stop offset="100%" stopColor="var(--accent-amber)" stopOpacity="0" />
                            </linearGradient>
                          </defs>
                          {/* Grid lines */}
                          {[0, 0.25, 0.5, 0.75, 1].map((frac) => (
                            <line
                              key={frac}
                              x1={padX}
                              y1={padY + chartH * (1 - frac)}
                              x2={w - padX}
                              y2={padY + chartH * (1 - frac)}
                              stroke="rgba(255,255,255,0.06)"
                            />
                          ))}
                          {/* Y-axis labels */}
                          {[0, 0.5, 1].map((frac) => (
                            <text
                              key={frac}
                              x={padX - 6}
                              y={padY + chartH * (1 - frac) + 4}
                              textAnchor="end"
                              fill="var(--text-muted)"
                              fontSize="10"
                              fontFamily="var(--font-display)"
                            >
                              {Math.round(minMmr + range * frac)}
                            </text>
                          ))}
                          {/* Area fill */}
                          <path d={areaPath} fill="url(#mmrGrad)" />
                          {/* Line */}
                          <path
                            d={linePath}
                            fill="none"
                            stroke="var(--accent-amber)"
                            strokeWidth="2"
                            strokeLinejoin="round"
                          />
                          {/* Data points with tooltips */}
                          {points.map((p, i) => (
                            <circle
                              key={i}
                              cx={p.x}
                              cy={p.y}
                              r="3"
                              fill="var(--accent-amber)"
                              stroke="var(--bg-primary)"
                              strokeWidth="1.5"
                            >
                              <title>
                                {p.date}: {p.mmr} MMR
                              </title>
                            </circle>
                          ))}
                        </svg>
                      );
                    })()}
                  </div>
                  <table className="data-table" style={{ marginTop: "var(--space-lg)" }}>
                    <thead>
                      <tr>
                        <th>Fecha</th>
                        <th>MMR</th>
                        <th>Cambio</th>
                      </tr>
                    </thead>
                    <tbody>
                      {mmrHistory
                        .slice(-30)
                        .reverse()
                        .map((entry, i) => {
                          const prevEntry = mmrHistory[mmrHistory.length - 30 + i - 1] || entry;
                          const change = entry.mmr - prevEntry.mmr;
                          return (
                            <tr key={i}>
                              <td style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>
                                {new Date(entry.match_time * 1000).toLocaleDateString("es-ES")}
                              </td>
                              <td style={{ fontFamily: "var(--font-display)", fontWeight: 600 }}>
                                {entry.mmr}
                              </td>
                              <td>
                                <span
                                  style={{
                                    color:
                                      change >= 0 ? "var(--accent-green)" : "var(--accent-red)",
                                    fontWeight: 600,
                                    fontFamily: "var(--font-display)",
                                  }}
                                >
                                  {change >= 0 ? "+" : ""}
                                  {change}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="empty-state">
                  <span className="empty-icon">📈</span>
                  <p>No se encontró historial de MMR</p>
                </div>
              )}

              {/* MMR Distribution */}
              <div style={{ marginTop: "var(--space-xl)" }}>
                <h3>📊 Distribución de MMR</h3>
                {mmrDistLoading ? (
                  <LoadingSpinner text="Cargando distribución..." />
                ) : mmrDistribution && mmrDistribution.length > 0 ? (
                  <div className="mmr-distribution-chart">
                    {(() => {
                      const currentMMR = mmrHistory?.[mmrHistory.length - 1]?.mmr || 0;
                      const maxCount = Math.max(...mmrDistribution.map((d) => d.count));
                      return (
                        <div className="dist-bars">
                          {mmrDistribution.map((bucket, i) => {
                            const isPlayerRange =
                              currentMMR >= bucket.min_mmr && currentMMR <= bucket.max_mmr;
                            const height = (bucket.count / maxCount) * 150;
                            return (
                              <div key={i} className="dist-bar-wrapper">
                                <div
                                  className={`dist-bar ${isPlayerRange ? "player-range" : ""}`}
                                  style={{ height: `${height}px` }}
                                  title={`${bucket.min_mmr} - ${bucket.max_mmr}: ${bucket.count} jugadores`}
                                >
                                  {isPlayerRange && <span className="dist-marker">▼</span>}
                                </div>
                                <span className="dist-label">{bucket.min_mmr}</span>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()}
                    <p className="dist-legend">
                      🔷 Tu MMR actual:{" "}
                      <strong>{mmrHistory?.[mmrHistory.length - 1]?.mmr || "?"}</strong>
                    </p>
                  </div>
                ) : (
                  <div className="empty-state">
                    <span className="empty-icon">📊</span>
                    <p>No se encontró datos de distribución de MMR</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Match History */}
          {activeTab === "history" && (
            <div className="glass-card">
              <h3>📜 Historial de Partidas</h3>
              {historyLoading ? (
                <LoadingSpinner text="Cargando historial..." />
              ) : sortedHistory.length > 0 ? (
                <table className="data-table" style={{ marginTop: "var(--space-md)" }}>
                  <thead>
                    <tr>
                      <th>Héroe</th>
                      <th>Resultado</th>
                      <th>K/D/A</th>
                      <th>Duración</th>
                      <th>Fecha</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedHistory.slice(0, 50).map((match, i) => {
                      const hero = heroMap[match.hero_id];
                      const isWin = match.player_team === match.match_result;
                      const duration = match.match_duration_s
                        ? `${Math.floor(match.match_duration_s / 60)}:${String(match.match_duration_s % 60).padStart(2, "0")}`
                        : "—";
                      const date = match.start_time
                        ? new Date(match.start_time * 1000).toLocaleDateString("es-ES")
                        : "—";
                      return (
                        <tr key={i}>
                          <td style={{ fontWeight: 500 }}>
                            {hero?.name || `Hero #${match.hero_id}`}
                          </td>
                          <td>
                            <span className={`badge ${isWin ? "badge-win" : "badge-loss"}`}>
                              {isWin ? "Victoria" : "Derrota"}
                            </span>
                          </td>
                          <td style={{ fontFamily: "var(--font-display)", fontWeight: 600 }}>
                            {match.player_kills ?? "?"}/{match.player_deaths ?? "?"}/
                            {match.player_assists ?? "?"}
                          </td>
                          <td style={{ color: "var(--text-muted)" }}>{duration}</td>
                          <td style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>
                            {date}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                <div className="empty-state">
                  <span className="empty-icon">📜</span>
                  <p>No se encontró historial de partidas</p>
                </div>
              )}
            </div>
          )}

          {/* Social Tab */}
          {activeTab === "social" && (
            <div className="social-tabs-grid">
              {/* Enemies */}
              <div className="glass-card">
                <h3>⚠️ Enemigos Frecuentes</h3>
                {enemyLoading ? (
                  <LoadingSpinner text="Cargando enemigos..." />
                ) : enemyStats && enemyStats.length > 0 ? (
                  <div className="social-list">
                    {enemyStats.slice(0, 15).map((enemy, i) => {
                      const hero = heroMap[enemy.hero_id];
                      const matches = enemy.matches_played || 0;
                      const wr = matches > 0 ? (enemy.wins / matches) * 100 : 0;
                      return (
                        <div key={i} className="social-row">
                          <img
                            src={getHeroImageUrl(hero)}
                            alt={hero?.name}
                            className="social-hero-img"
                            onError={(e) => {
                              e.target.style.display = "none";
                            }}
                          />
                          <span className="social-hero-name">
                            {hero?.name || `Hero #${enemy.hero_id}`}
                          </span>
                          <span className="social-matches">{matches} partidas</span>
                          <span className={`social-winrate ${wr >= 50 ? "positive" : "negative"}`}>
                            {wr.toFixed(1)}% WR
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="empty-state">
                    <span className="empty-icon">⚠️</span>
                    <p>No se encontraron datos de enemigos frecuentes</p>
                  </div>
                )}
              </div>

              {/* Mates */}
              <div className="glass-card">
                <h3>🤝 Compañeros Frecuentes</h3>
                {mateLoading ? (
                  <LoadingSpinner text="Cargando compañeros..." />
                ) : mateStats && mateStats.length > 0 ? (
                  <div className="social-list">
                    {mateStats.slice(0, 15).map((mate, i) => {
                      const hero = heroMap[mate.hero_id];
                      const matches = mate.matches_played || 0;
                      const wr = matches > 0 ? (mate.wins / matches) * 100 : 0;
                      return (
                        <div key={i} className="social-row">
                          <img
                            src={getHeroImageUrl(hero)}
                            alt={hero?.name}
                            className="social-hero-img"
                            onError={(e) => {
                              e.target.style.display = "none";
                            }}
                          />
                          <span className="social-hero-name">
                            {hero?.name || `Hero #${mate.hero_id}`}
                          </span>
                          <span className="social-matches">{matches} partidas</span>
                          <span className={`social-winrate ${wr >= 50 ? "positive" : "negative"}`}>
                            {wr.toFixed(1)}% WR
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="empty-state">
                    <span className="empty-icon">🤝</span>
                    <p>No se encontraron datos de compañeros frecuentes</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
