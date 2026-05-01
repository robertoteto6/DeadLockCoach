import { useState, useMemo, useEffect, useRef } from 'react';
import { useApi } from '../hooks/useApi';
import { useLazyApi } from '../hooks/useApi';
import {
  searchSteamPlayer, getPlayerMatchHistory, getPlayerHeroStats,
  getHeroes, getSteamProfiles, getPlayerMMRHistory
} from '../api/deadlockApi';
import { WinRateIndicator } from '../components/common/StatBar';
import { LoadingSpinner } from '../components/common/LoadingSkeleton';
import Breadcrumb from '../components/common/Breadcrumb';
import { exportPlayerStats } from '../utils/exportData';
import './Profile.css';

export default function Profile() {
  const { data: heroes } = useApi(() => getHeroes());
  const [searchQuery, setSearchQuery] = useState('');
  const [accountId, setAccountId] = useState('');
  const [activeTab, setActiveTab] = useState('stats');
  const { data: searchResults, loading: searchLoading, execute: doSearch } = useLazyApi(searchSteamPlayer);
  const { data: matchHistory, loading: historyLoading, execute: fetchHistory } = useLazyApi(getPlayerMatchHistory);
  const { data: playerStats, loading: statsLoading, execute: fetchStats } = useLazyApi(
    (id) => getPlayerHeroStats(id)
  );
  const { data: profile, execute: fetchProfile } = useLazyApi(
    (id) => getSteamProfiles(id)
  );
  const { data: mmrHistory, loading: mmrLoading, execute: fetchMMR } = useLazyApi(
    (id) => getPlayerMMRHistory(id)
  );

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
    Object.values(heroes).forEach(h => { map[h.id] = h; });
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
    ]);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') handleSearch();
  };

  // Sort player hero stats by matches
  const sortedStats = useMemo(() => {
    if (!playerStats) return [];
    return [...playerStats].sort((a, b) => b.matches - a.matches);
  }, [playerStats]);

  // Sort match history
  const sortedHistory = useMemo(() => {
    if (!matchHistory) return [];
    return [...matchHistory].sort((a, b) => (b.start_time || 0) - (a.start_time || 0));
  }, [matchHistory]);

  const playerProfile = profile?.[0];

  return (
    <div className="page-content animate-in">
      <Breadcrumb items={[{ label: 'Perfil' }]} />
      <div className="page-header">
        <h1>👤 Perfil del Jugador</h1>
        <p>Busca tu perfil por nombre de Steam o SteamID3 para ver tus estadísticas y match history.</p>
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
            {searchLoading ? '...' : 'Buscar'}
          </button>
        </div>

        {/* Search Results */}
        {searchResults && searchResults.length > 0 && !accountId && (
          <div className="profile-search-results">
            <h4>Resultados:</h4>
            {searchResults.map((player, i) => (
              <div key={i} className="search-result-item" onClick={() => selectPlayer(player)}>
                {player.avatarfull && <img src={player.avatarfull} alt="" className="search-result-avatar" />}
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
            </div>
          )}

          {/* Tabs */}
          <div className="tabs" style={{ marginTop: 'var(--space-lg)' }}>
            <button className={`tab ${activeTab === 'stats' ? 'active' : ''}`} onClick={() => setActiveTab('stats')}>
              Estadísticas
            </button>
            <button className={`tab ${activeTab === 'history' ? 'active' : ''}`} onClick={() => setActiveTab('history')}>
              Historial
            </button>
            <button className={`tab ${activeTab === 'mmr' ? 'active' : ''}`} onClick={() => setActiveTab('mmr')}>
              MMR
            </button>
            {activeTab === 'stats' && playerStats && playerStats.length > 0 && (
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => exportPlayerStats(playerStats, playerProfile?.[0]?.personaname || accountId)}
                style={{ marginLeft: 'auto' }}
                aria-label="Exportar estadísticas del jugador a CSV"
              >
                📥 Exportar CSV
              </button>
            )}
          </div>

          {/* Hero Stats */}
          {activeTab === 'stats' && (
            <div className="glass-card">
              <h3>📊 Estadísticas por Héroe</h3>
              {statsLoading ? (
                <LoadingSpinner text="Cargando estadísticas..." />
              ) : sortedStats.length > 0 ? (
                <table className="data-table" style={{ marginTop: 'var(--space-md)' }}>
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
                      const wr = stat.matches > 0 ? (stat.wins / stat.matches) * 100 : 0;
                      return (
                        <tr key={i}>
                          <td style={{ fontWeight: 600 }}>{hero?.name || `Hero #${stat.hero_id}`}</td>
                          <td>{stat.matches}</td>
                          <td><WinRateIndicator winRate={wr} size="sm" /></td>
                          <td>{(stat.total_kills / stat.matches).toFixed(1)}</td>
                          <td>{(stat.total_deaths / stat.matches).toFixed(1)}</td>
                          <td>{(stat.total_assists / stat.matches).toFixed(1)}</td>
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
          {activeTab === 'mmr' && (
            <div className="glass-card">
              <h3>📈 Historial de MMR</h3>
              {mmrLoading ? (
                <LoadingSpinner text="Cargando historial MMR..." />
              ) : mmrHistory && mmrHistory.length > 0 ? (
                <div className="mmr-chart-container" style={{ marginTop: 'var(--space-md)' }}>
                  <div className="mmr-summary">
                    <div className="mmr-stat">
                      <span className="mmr-stat-label">MMR Actual</span>
                      <span className="mmr-stat-value" style={{ color: 'var(--accent-amber)' }}>
                        {mmrHistory[mmrHistory.length - 1]?.mmr || '—'}
                      </span>
                    </div>
                    <div className="mmr-stat">
                      <span className="mmr-stat-label">MMR Más Alto</span>
                      <span className="mmr-stat-value" style={{ color: 'var(--accent-green)' }}>
                        {Math.max(...mmrHistory.map(e => e.mmr))}
                      </span>
                    </div>
                    <div className="mmr-stat">
                      <span className="mmr-stat-label">MMR Más Bajo</span>
                      <span className="mmr-stat-value" style={{ color: 'var(--accent-red)' }}>
                        {Math.min(...mmrHistory.map(e => e.mmr))}
                      </span>
                    </div>
                  </div>
                  <div className="mmr-svg-chart">
                    {(() => {
                      const data = mmrHistory.slice(-60);
                      if (data.length < 2) return null;
                      const maxMmr = Math.max(...data.map(e => e.mmr));
                      const minMmr = Math.min(...data.map(e => e.mmr));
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
                        date: new Date(entry.match_time * 1000).toLocaleDateString('es-ES'),
                      }));

                      const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');
                      const areaPath = linePath + ` L${points[points.length - 1].x},${padY + chartH} L${points[0].x},${padY + chartH} Z`;

                      return (
                        <svg viewBox={`0 0 ${w} ${h}`} className="mmr-line-chart" preserveAspectRatio="xMidYMid meet">
                          <defs>
                            <linearGradient id="mmrGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="var(--accent-amber)" stopOpacity="0.3" />
                              <stop offset="100%" stopColor="var(--accent-amber)" stopOpacity="0" />
                            </linearGradient>
                          </defs>
                          {/* Grid lines */}
                          {[0, 0.25, 0.5, 0.75, 1].map(frac => (
                            <line key={frac} x1={padX} y1={padY + chartH * (1 - frac)} x2={w - padX} y2={padY + chartH * (1 - frac)} stroke="rgba(255,255,255,0.06)" />
                          ))}
                          {/* Y-axis labels */}
                          {[0, 0.5, 1].map(frac => (
                            <text key={frac} x={padX - 6} y={padY + chartH * (1 - frac) + 4} textAnchor="end" fill="var(--text-muted)" fontSize="10" fontFamily="var(--font-display)">
                              {Math.round(minMmr + range * frac)}
                            </text>
                          ))}
                          {/* Area fill */}
                          <path d={areaPath} fill="url(#mmrGrad)" />
                          {/* Line */}
                          <path d={linePath} fill="none" stroke="var(--accent-amber)" strokeWidth="2" strokeLinejoin="round" />
                          {/* Data points with tooltips */}
                          {points.map((p, i) => (
                            <circle key={i} cx={p.x} cy={p.y} r="3" fill="var(--accent-amber)" stroke="var(--bg-primary)" strokeWidth="1.5">
                              <title>{p.date}: {p.mmr} MMR</title>
                            </circle>
                          ))}
                        </svg>
                      );
                    })()}
                  </div>
                  <table className="data-table" style={{ marginTop: 'var(--space-lg)' }}>
                    <thead>
                      <tr>
                        <th>Fecha</th>
                        <th>MMR</th>
                        <th>Cambio</th>
                      </tr>
                    </thead>
                    <tbody>
                      {mmrHistory.slice(-30).reverse().map((entry, i) => {
                        const prevEntry = mmrHistory[mmrHistory.length - 30 + i - 1] || entry;
                        const change = entry.mmr - prevEntry.mmr;
                        return (
                          <tr key={i}>
                            <td style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                              {new Date(entry.match_time * 1000).toLocaleDateString('es-ES')}
                            </td>
                            <td style={{ fontFamily: 'var(--font-display)', fontWeight: 600 }}>
                              {entry.mmr}
                            </td>
                            <td>
                              <span style={{
                                color: change >= 0 ? 'var(--accent-green)' : 'var(--accent-red)',
                                fontWeight: 600,
                                fontFamily: 'var(--font-display)',
                              }}>
                                {change >= 0 ? '+' : ''}{change}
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
            </div>
          )}

          {/* Match History */}
          {activeTab === 'history' && (
            <div className="glass-card">
              <h3>📜 Historial de Partidas</h3>
              {historyLoading ? (
                <LoadingSpinner text="Cargando historial..." />
              ) : sortedHistory.length > 0 ? (
                <table className="data-table" style={{ marginTop: 'var(--space-md)' }}>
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
                      const isWin = match.player_team === match.winner;
                      const duration = match.duration_s 
                        ? `${Math.floor(match.duration_s / 60)}:${String(match.duration_s % 60).padStart(2, '0')}`
                        : '—';
                      const date = match.start_time
                        ? new Date(match.start_time * 1000).toLocaleDateString('es-ES')
                        : '—';
                      return (
                        <tr key={i}>
                          <td style={{ fontWeight: 500 }}>{hero?.name || `Hero #${match.hero_id}`}</td>
                          <td>
                            <span className={`badge ${isWin ? 'badge-win' : 'badge-loss'}`}>
                              {isWin ? 'Victoria' : 'Derrota'}
                            </span>
                          </td>
                          <td style={{ fontFamily: 'var(--font-display)', fontWeight: 600 }}>
                            {match.kills ?? '?'}/{match.deaths ?? '?'}/{match.assists ?? '?'}
                          </td>
                          <td style={{ color: 'var(--text-muted)' }}>{duration}</td>
                          <td style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>{date}</td>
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
        </>
      )}
    </div>
  );
}
