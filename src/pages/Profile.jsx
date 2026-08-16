import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { useLazyApi } from "../hooks/useApi";
import { useFavorites } from "../hooks/useFavorites";
import { useAchievements } from "../hooks/useAchievements";
import { useData } from "../context/DataContext";
import {
  searchSteamPlayer,
  getPlayerMatchHistory,
  getPlayerHeroStats,
  getSteamProfiles,
  getPlayerMMRHistory,
  getMMRDistribution,
  getPlayerEnemyStats,
  getPlayerMateStats,
  getPlayerRankPredict,
  getPlayerRankPredictImageUrl,
  getPlayerAccountStats,
  getPlayerCard,
  getPlayerHeroMMRHistory,
  getHeroMMRDistribution,
} from "../api/deadlockApi";
import { ApiError } from "../api/errors";
import { WinRateIndicator } from "../components/common/StatBar";
import { LoadingSpinner } from "../components/common/LoadingSkeleton";
import Breadcrumb from "../components/common/Breadcrumb";
import { UserIcon, SearchIcon } from "../components/common/Icon";
import { exportPlayerStats } from "../utils/exportData";
import { useToast } from "../components/common/Toast";
import { asArray, getMatchCount, readStorage, writeStorage } from "../utils/shared";
import "./Profile.css";

const LAST_PROFILE_KEY = "deadlockcoach_last_profile_id";

function getSocialAccountId(entry) {
  return entry?.enemy_id ?? entry?.mate_id ?? entry?.account_id ?? entry?.player_id ?? null;
}

export default function Profile() {
  const { heroMap } = useData();
  const { success, info } = useToast();
  const { addPlayerProfile, removePlayerProfile, isPlayerFavorite, playerProfiles } =
    useFavorites();
  const { trackProfileView, trackComparison } = useAchievements();
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState(() => searchParams.get("id") || "");
  const [accountId, setAccountId] = useState("");
  const [lastProfileId, setLastProfileId] = useState(() => readStorage(LAST_PROFILE_KEY, ""));
  const [activeTab, setActiveTab] = useState("stats");
  const [compareMode, setCompareMode] = useState(false);
  const [compareAccountId, setCompareAccountId] = useState("");
  const [compareProfile, setCompareProfile] = useState(null);
  const [compareStats, setCompareStats] = useState(null);
  const [compareMMR, setCompareMMR] = useState(null);
  const [socialProfiles, setSocialProfiles] = useState({});
  const loadedAccountRef = useRef("");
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

  // Advanced Analytis & Patreon features
  const [rankPredict, setRankPredict] = useState(null);
  const [playerCard, setPlayerCard] = useState(null);
  const [playerAccountStats, setPlayerAccountStats] = useState(null);
  const [patreonError, setPatreonError] = useState(false);
  const [selectedHeroMMR, setSelectedHeroMMR] = useState("");
  const [heroMMRHistory, setHeroMMRHistory] = useState(null);
  const [heroMMRDist, setHeroMMRDist] = useState(null);
  const [heroMMRLoading, setHeroMMRLoading] = useState(false);

  const { execute: fetchRankPredict } = useLazyApi(getPlayerRankPredict);
  const { execute: fetchPlayerCard } = useLazyApi(getPlayerCard);
  const { execute: fetchPlayerAccountStats } = useLazyApi(getPlayerAccountStats);
  const { execute: fetchPlayerHeroMMRHistory } = useLazyApi(getPlayerHeroMMRHistory);
  const { execute: fetchHeroMMRDistribution } = useLazyApi(getHeroMMRDistribution);

  const loadAdvancedProfileData = useCallback(async (id) => {
    setPatreonError(false);
    setRankPredict(null);
    setPlayerCard(null);
    setPlayerAccountStats(null);
    setSelectedHeroMMR("");
    setHeroMMRHistory(null);
    setHeroMMRDist(null);

    const results = await Promise.allSettled([
      fetchRankPredict(id),
      fetchPlayerCard(id),
      fetchPlayerAccountStats(id),
    ]);

    if (results[0].status === "fulfilled") setRankPredict(results[0].value);

    const isPatreonError = (err) =>
      err instanceof ApiError && (err.status === 400 || err.status === 403);

    if (results[1].status === "fulfilled") {
      setPlayerCard(results[1].value);
    } else if (isPatreonError(results[1].reason)) {
      setPatreonError(true);
    }

    if (results[2].status === "fulfilled") {
      setPlayerAccountStats(results[2].value);
    } else if (isPatreonError(results[2].reason)) {
      setPatreonError(true);
    }
  }, [fetchPlayerAccountStats, fetchPlayerCard, fetchRankPredict]);

  const handleHeroMMRChange = async (heroId) => {
    setSelectedHeroMMR(heroId);
    if (!heroId) {
      setHeroMMRHistory(null);
      setHeroMMRDist(null);
      return;
    }
    setHeroMMRLoading(true);
    try {
      const results = await Promise.allSettled([
        fetchPlayerHeroMMRHistory(accountId, heroId),
        fetchHeroMMRDistribution(heroId),
      ]);
      if (results[0].status === "fulfilled") setHeroMMRHistory(results[0].value);
      if (results[1].status === "fulfilled") setHeroMMRDist(results[1].value);
    } catch {
      // Errors handled per-settlement above
    } finally {
      setHeroMMRLoading(false);
    }
  };

  const debounceRef = useRef(null);

  const loadPlayerData = useCallback(
    async (id) => {
      const normalizedId = String(id || "").trim();
      if (!normalizedId || !/^\d+$/.test(normalizedId)) return;
      if (loadedAccountRef.current === normalizedId && accountId === normalizedId) return;

      loadedAccountRef.current = normalizedId;
      setAccountId(normalizedId);
      setLastProfileId(normalizedId);
      setSearchParams({ id: normalizedId }, { replace: true });
      writeStorage(LAST_PROFILE_KEY, normalizedId);

      await Promise.allSettled([
        fetchHistory(normalizedId),
        fetchStats(normalizedId),
        fetchProfile(normalizedId),
        fetchMMR(normalizedId),
        fetchMMRDistribution(),
        fetchEnemyStats(normalizedId),
        fetchMateStats(normalizedId),
        loadAdvancedProfileData(normalizedId),
      ]);
    },
    [
      accountId,
      fetchEnemyStats,
      fetchHistory,
      fetchMMR,
      fetchMMRDistribution,
      fetchMateStats,
      fetchProfile,
      fetchStats,
      loadAdvancedProfileData,
      setSearchParams,
    ]
  );

  // Deep-link: /profile?id=123 (from leaderboard links or shared URLs)
  useEffect(() => {
    const fromUrl = searchParams.get("id");
    if (!fromUrl || !/^\d+$/.test(fromUrl)) return;
    if (loadedAccountRef.current === fromUrl) return;
    void loadPlayerData(fromUrl);
  }, [loadPlayerData, searchParams]);

  // Track profile view when loaded successfully
  useEffect(() => {
    if (accountId && profile) {
      trackProfileView();
    }
  }, [accountId, profile, trackProfileView]);

  // Debounced auto-search for Steam names
  useEffect(() => {
    if (!searchQuery.trim() || /^\d+$/.test(searchQuery.trim())) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      doSearch(searchQuery.trim());
    }, 500);
    return () => clearTimeout(debounceRef.current);
  }, [searchQuery, doSearch]);

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;

    // Check if it's a SteamID3 (numeric)
    if (/^\d+$/.test(searchQuery.trim())) {
      await loadPlayerData(searchQuery.trim());
    } else {
      await doSearch(searchQuery.trim());
    }
  };

  const selectPlayer = async (player) => {
    const id = String(player.account_id);
    setSearchQuery(id);
    await loadPlayerData(id);
  };

  const toggleFavorite = () => {
    if (playerProfile && accountId) {
      if (isPlayerFavorite(accountId)) {
        removePlayerProfile(accountId);
        info("Jugador eliminado de favoritos");
      } else {
        addPlayerProfile(accountId, playerProfile?.personaname, playerProfile?.avatarfull);
        success("Jugador añadido a favoritos");
      }
    }
  };

  const startCompare = async () => {
    if (!accountId || !compareAccountId || accountId === compareAccountId) {
      info("Selecciona un jugador diferente para comparar");
      return;
    }
    setCompareMode(true);
    trackComparison();
    const results = await Promise.allSettled([
      getSteamProfiles(compareAccountId),
      getPlayerHeroStats(compareAccountId),
      getPlayerMMRHistory(compareAccountId),
    ]);
    const compProfile = results[0].status === "fulfilled" ? results[0].value?.[0] : null;
    const compStats = results[1].status === "fulfilled" ? results[1].value : null;
    const compMMRHistory = results[2].status === "fulfilled" ? asArray(results[2].value) : [];

    setCompareProfile(compProfile);
    setCompareStats(compStats);
    setCompareMMR(compMMRHistory.length > 0 ? compMMRHistory[compMMRHistory.length - 1].mmr : null);
    success("Modo comparación activado");
  };

  const clearCompare = () => {
    setCompareMode(false);
    setCompareAccountId("");
    setCompareProfile(null);
    setCompareStats(null);
    setCompareMMR(null);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") handleSearch();
  };

  const playerStatsList = useMemo(() => asArray(playerStats), [playerStats]);
  const matchHistoryList = useMemo(() => asArray(matchHistory), [matchHistory]);
  const searchResultsList = useMemo(() => asArray(searchResults), [searchResults]);
  const enemyStatsList = useMemo(() => asArray(enemyStats), [enemyStats]);
  const mateStatsList = useMemo(() => asArray(mateStats), [mateStats]);

  useEffect(() => {
    const ids = [
      ...new Set(
        [...enemyStatsList, ...mateStatsList]
          .map(getSocialAccountId)
          .filter((id) => id != null && String(id).trim() !== "")
          .map(String)
      ),
    ];
    if (ids.length === 0) return undefined;

    let cancelled = false;
    getSteamProfiles(ids)
      .then((result) => {
        if (cancelled) return;
        const map = {};
        asArray(result).forEach((entry) => {
          const id = entry?.account_id ?? entry?.accountId;
          if (id != null) map[String(id)] = entry;
        });
        setSocialProfiles(map);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [enemyStatsList, mateStatsList]);
  const mmrHistoryList = useMemo(() => asArray(mmrHistory), [mmrHistory]);

  // Sort player hero stats by matches
  const sortedStats = useMemo(() => {
    return [...playerStatsList].sort(
      (a, b) => getMatchCount(b) - getMatchCount(a)
    );
  }, [playerStatsList]);

  // Sort match history
  const sortedHistory = useMemo(() => {
    return [...matchHistoryList].sort(
      (a, b) => (Number(b.start_time) || 0) - (Number(a.start_time) || 0)
    );
  }, [matchHistoryList]);

  const profileList = useMemo(() => asArray(profile), [profile]);
  const playerProfile = profileList[0] || (profile && !Array.isArray(profile) ? profile : null);

  const getGlobalWinRate = (stats) => {
    const list = asArray(stats);
    const wins = list.reduce((acc, s) => acc + (Number(s.wins) || 0), 0);
    const matches = list.reduce((acc, s) => acc + getMatchCount(s), 0);
    return matches > 0 ? ((wins / matches) * 100).toFixed(1) : null;
  };

  const formatGlobalWinRate = (stats) => {
    const winRate = getGlobalWinRate(stats);
    return winRate !== null ? `${winRate}%` : "—";
  };

  return (
    <div className="page-content animate-in">
      <Breadcrumb items={[{ label: "Perfil" }]} />
      <div className="catalog-header">
        <div className="catalog-heading">
          <h1>
            <UserIcon className="catalog-title-icon" />
            Perfil del Jugador
          </h1>
          <p>
            Busca tu perfil por nombre de Steam o SteamID3 para ver tus estadísticas e historial de
            partidas.
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="glass-card profile-search-section">
        <div className="profile-search-row">
          <div className="catalog-search-wrap profile-search-wrap">
            <SearchIcon className="catalog-search-icon" size={16} />
            <input
              type="text"
              className="input catalog-search profile-search-input"
              placeholder="Nombre de Steam o SteamID3..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              id="player-search"
              autoComplete="off"
              aria-label="Buscar jugador por nombre de Steam o SteamID"
            />
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSearch}
            disabled={searchLoading}
          >
            {searchLoading ? "..." : "Buscar"}
          </button>
        </div>

        {!accountId && (lastProfileId || playerProfiles.length > 0) && (
          <div className="profile-quick-access">
            {lastProfileId && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => loadPlayerData(lastProfileId)}
              >
                ↩ Último perfil ({lastProfileId})
              </button>
            )}
            {playerProfiles.slice(0, 4).map((profile) => (
              <button
                key={profile.accountId}
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => loadPlayerData(String(profile.accountId))}
                title={profile.playerName || profile.accountId}
              >
                ⭐ {profile.playerName || profile.accountId}
              </button>
            ))}
          </div>
        )}

        {/* Search Results */}
        {searchResultsList.length > 0 && !accountId && (
          <div className="profile-search-results">
            <h4>Resultados:</h4>
            {searchResultsList.map((player) => (
              <div
                key={player.account_id}
                className="search-result-item"
                role="button"
                tabIndex={0}
                onClick={() => selectPlayer(player)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    selectPlayer(player);
                  }
                }}
              >
                {player.avatarfull && (
                  <img
                    src={player.avatarfull}
                    alt=""
                    className="search-result-avatar"
                    loading="lazy"
                    width="40"
                    height="40"
                  />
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
          <div className="profile-banner-grid animate-in">
            {/* Player Banner */}
            {playerProfile && (
              <div className="glass-card profile-banner" style={{ margin: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: "var(--space-xl)" }}>
                  {playerProfile.avatarfull && (
                    <img src={playerProfile.avatarfull} alt="" className="profile-avatar" loading="lazy" width="80" height="80" />
                  )}
                  <div className="profile-banner-info">
                    <h2>{playerProfile.personaname || `Jugador #${accountId}`}</h2>
                    <span className="profile-steam-id">SteamID3: {accountId}</span>
                    {playerCard && (
                      <div className="profile-card-badges" style={{ display: "flex", gap: "var(--space-xs)", marginTop: "8px", flexWrap: "wrap" }}>
                        {playerCard.level && (
                          <span className="badge badge-level" style={{ background: "var(--accent-amber-dim)", color: "var(--accent-amber)", border: "1px solid rgba(245, 166, 35, 0.3)" }}>
                            Nivel {playerCard.level}
                          </span>
                        )}
                        {playerCard.badges?.map((badge, idx) => (
                          <span key={idx} className="badge badge-premium" title={badge.description || ""} style={{ background: "var(--accent-purple-dim)", color: "var(--accent-purple)", border: "1px solid rgba(168, 85, 247, 0.3)" }}>
                            🏆 {badge.name || badge}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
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
                    onClick={() => {
                      if (compareMode) {
                        clearCompare();
                      } else {
                        setCompareMode(true);
                      }
                    }}
                    aria-label={
                      compareMode ? "Salir de modo comparación" : "Activar modo comparación"
                    }
                    aria-pressed={compareMode}
                  >
                    Comparar
                  </button>
                </div>
              </div>
            )}

            {/* AI Holographic Rank Card */}
            {rankPredict && (
              <div className="glass-card holographic-rank-card" style={{ margin: 0 }}>
                <div className="holo-glare"></div>
                <div className="holo-content">
                  <span className="holo-label">Predicción de Rango IA (ML)</span>
                  <div className="holo-badge-container">
                    <img
                      src={getPlayerRankPredictImageUrl(accountId)}
                      alt={`Badge Level ${rankPredict.badge_level}`}
                      className="holo-badge-img"
                      onError={(e) => {
                        e.target.style.display = "none";
                      }}
                    />
                    <div className="holo-rank-info">
                      <h4>Nivel Estimado: {rankPredict.badge_level || "—"}</h4>
                      <p>Precisión: <strong>{rankPredict.confidence ? `${(rankPredict.confidence * 100).toFixed(1)}%` : "Nivel de confianza alto"}</strong></p>
                    </div>
                  </div>
                  <p className="holo-desc">
                    Este rango se estima analizando tu telemetría (KDA, precisión, daño y net worth avg) mediante modelos predictivos de Machine Learning.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Premium Account Stats Card */}
          {playerAccountStats && (
            <div className="glass-card profile-premium-stats animate-in" style={{ marginTop: "var(--space-lg)" }}>
              <div className="premium-stats-header" style={{ display: "flex", alignItems: "center", gap: "var(--space-sm)", marginBottom: "var(--space-md)" }}>
                <span className="premium-sparkle" style={{ color: "var(--accent-amber)", fontSize: "1.2rem", filter: "drop-shadow(0 0 4px var(--accent-amber))" }}>✦</span>
                <h3 style={{ margin: 0, fontSize: "1.1rem", fontFamily: "var(--font-display)", letterSpacing: "0.03em" }}>Estadísticas Avanzadas de Cuenta (Patreon)</h3>
              </div>
              <div className="premium-stats-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "var(--space-md)" }}>
                <div className="premium-stat-item" style={{ padding: "var(--space-md)", background: "rgba(255, 255, 255, 0.02)", border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-md)", display: "flex", flexDirection: "column", gap: "4px" }}>
                  <span className="premium-label" style={{ fontSize: "0.72rem", color: "var(--text-muted)", textTransform: "uppercase", fontFamily: "var(--font-display)", letterSpacing: "0.05em" }}>KDA Promedio</span>
                  <span className="premium-value" style={{ fontSize: "1.3rem", fontWeight: 700, fontFamily: "var(--font-display)", color: "var(--accent-cyan)" }}>{(playerAccountStats.kda ?? 0).toFixed(2)}</span>
                </div>
                <div className="premium-stat-item" style={{ padding: "var(--space-md)", background: "rgba(255, 255, 255, 0.02)", border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-md)", display: "flex", flexDirection: "column", gap: "4px" }}>
                  <span className="premium-label" style={{ fontSize: "0.72rem", color: "var(--text-muted)", textTransform: "uppercase", fontFamily: "var(--font-display)", letterSpacing: "0.05em" }}>Tasa de Victoria</span>
                  <span className="premium-value" style={{ fontSize: "1.3rem", fontWeight: 700, fontFamily: "var(--font-display)", color: "var(--accent-green)" }}>{((playerAccountStats.win_rate ?? 0) * 100).toFixed(1)}%</span>
                </div>
                <div className="premium-stat-item" style={{ padding: "var(--space-md)", background: "rgba(255, 255, 255, 0.02)", border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-md)", display: "flex", flexDirection: "column", gap: "4px" }}>
                  <span className="premium-label" style={{ fontSize: "0.72rem", color: "var(--text-muted)", textTransform: "uppercase", fontFamily: "var(--font-display)", letterSpacing: "0.05em" }}>Partidas Totales</span>
                  <span className="premium-value" style={{ fontSize: "1.3rem", fontWeight: 700, fontFamily: "var(--font-display)", color: "var(--text-primary)" }}>{playerAccountStats.matches_played ?? 0}</span>
                </div>
                <div className="premium-stat-item" style={{ padding: "var(--space-md)", background: "rgba(255, 255, 255, 0.02)", border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-md)", display: "flex", flexDirection: "column", gap: "4px" }}>
                  <span className="premium-label" style={{ fontSize: "0.72rem", color: "var(--text-muted)", textTransform: "uppercase", fontFamily: "var(--font-display)", letterSpacing: "0.05em" }}>Net Worth Promedio</span>
                  <span className="premium-value" style={{ fontSize: "1.3rem", fontWeight: 700, fontFamily: "var(--font-display)", color: "var(--accent-amber)" }}>💰 {playerAccountStats.average_net_worth ?? 0}</span>
                </div>
              </div>
            </div>
          )}

          {/* Patreon Steam Bot Fallback Card */}
          {patreonError && (
            <div className="glass-card patreon-fallback-card animate-in">
              <div className="patreon-fallback-header">
                <span className="patreon-icon">🤖</span>
                <h3>Seguimiento Avanzado de Bot de Steam (Patreon)</h3>
              </div>
              <p>
                No hemos podido obtener los metadatos premium de tu tarjeta de jugador o estadísticas
                exclusivas. Esto se debe a que tu cuenta no está vinculada al bot oficial de Steam.
              </p>
              <div className="patreon-instructions">
                <p><strong>Sigue estos sencillos pasos para activarlo gratis:</strong></p>
                <ol>
                  <li>Envía una solicitud de amistad al Bot Oficial en Steam.</li>
                  <li>Asegúrate de que tu perfil y detalles de juego sean <strong>Públicos</strong> en Steam.</li>
                  <li>Una vez que el bot acepte tu solicitud, tu tarjeta y medallas se sincronizarán de forma instantánea.</li>
                </ol>
                <a
                  href="https://deadlock-api.com/link"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary btn-sm patreon-btn"
                >
                  🔗 Vincular en deadlock-api.com
                </a>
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
                    <h4>{playerProfile?.personaname || `Jugador #${accountId}`}</h4>
                    <div className="compare-stats">
                      <div className="compare-stat">
                        <span className="compare-stat-label">MMR Actual</span>
                        <span className="compare-stat-value">
                          {mmrHistoryList[mmrHistoryList.length - 1]?.mmr || "—"}
                        </span>
                      </div>
                      <div className="compare-stat">
                        <span className="compare-stat-label">Tasa de victoria global</span>
                        <span className="compare-stat-value">
                          {playerStatsList.length ? formatGlobalWinRate(playerStatsList) : "—"}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="compare-player-card">
                    <h4>{compareProfile?.personaname || `Jugador #${compareAccountId}`}</h4>
                    <div className="compare-stats">
                      <div className="compare-stat">
                        <span className="compare-stat-label">MMR Actual</span>
                        <span className="compare-stat-value">{compareMMR || "—"}</span>
                      </div>
                      <div className="compare-stat">
                        <span className="compare-stat-label">Tasa de victoria global</span>
                        <span className="compare-stat-value">
                          {compareStats?.length ? formatGlobalWinRate(compareStats) : "—"}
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
            {activeTab === "stats" && playerStatsList.length > 0 && (
              <button
                className="btn btn-ghost btn-sm"
                onClick={() =>
                  exportPlayerStats(playerStatsList, playerProfile?.personaname || accountId)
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
                      <th>Tasa de victoria</th>
                      <th>Bajas promedio</th>
                      <th>Muertes promedio</th>
                      <th>Asistencias promedio</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedStats.map((stat) => {
                      const hero = heroMap[stat.hero_id];
                      const matches = getMatchCount(stat);
                      const kills = Number(stat.total_kills ?? stat.kills) || 0;
                      const deaths = Number(stat.total_deaths ?? stat.deaths) || 0;
                      const assists = Number(stat.total_assists ?? stat.assists) || 0;
                      const wr = matches > 0 ? (Number(stat.wins) / matches) * 100 : 0;
                      return (
                        <tr key={stat.hero_id}>
                          <td style={{ fontWeight: 600 }}>
                            {hero?.name || `Héroe #${stat.hero_id}`}
                          </td>
                          <td>{matches}</td>
                          <td>
                            <WinRateIndicator winRate={wr} size="sm" />
                          </td>
                          <td>{matches > 0 ? (kills / matches).toFixed(1) : "—"}</td>
                          <td>{matches > 0 ? (deaths / matches).toFixed(1) : "—"}</td>
                          <td>{matches > 0 ? (assists / matches).toFixed(1) : "—"}</td>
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
              ) : mmrHistoryList.length > 0 ? (
                <div className="mmr-chart-container" style={{ marginTop: "var(--space-md)" }}>
                  <div className="mmr-summary">
                    <div className="mmr-stat">
                      <span className="mmr-stat-label">MMR Actual</span>
                      <span className="mmr-stat-value" style={{ color: "var(--accent-amber)" }}>
                        {mmrHistoryList[mmrHistoryList.length - 1]?.mmr || "—"}
                      </span>
                    </div>
                    <div className="mmr-stat">
                      <span className="mmr-stat-label">MMR Más Alto</span>
                      <span className="mmr-stat-value" style={{ color: "var(--accent-green)" }}>
                        {Math.max(...mmrHistoryList.map((e) => Number(e.mmr) || 0))}
                      </span>
                    </div>
                    <div className="mmr-stat">
                      <span className="mmr-stat-label">MMR Más Bajo</span>
                      <span className="mmr-stat-value" style={{ color: "var(--accent-red)" }}>
                        {Math.min(...mmrHistoryList.map((e) => Number(e.mmr) || 0))}
                      </span>
                    </div>
                  </div>
                  <div className="mmr-svg-chart">
                    <MMRLineChart
                      data={mmrHistoryList}
                      gradientId="mmrGrad"
                      strokeColor="var(--accent-amber)"
                    />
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
                      {mmrHistoryList
                        .slice(-30)
                        .reverse()
                        .map((entry, i, recent) => {
                          // recent is newest-first; next item is the previous match chronologically
                          const previous = recent[i + 1];
                          const change =
                            previous && Number.isFinite(Number(entry.mmr)) && Number.isFinite(Number(previous.mmr))
                              ? Number(entry.mmr) - Number(previous.mmr)
                              : 0;
                          return (
                            <tr key={`${entry.match_time ?? i}-${entry.mmr}`}>
                              <td style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>
                                {entry.match_time
                                  ? new Date(entry.match_time * 1000).toLocaleDateString("es-ES")
                                  : "—"}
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
                      const currentMMR = mmrHistoryList[mmrHistoryList.length - 1]?.mmr || 0;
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
                      <strong>{mmrHistoryList[mmrHistoryList.length - 1]?.mmr || "?"}</strong>
                    </p>
                  </div>
                ) : (
                  <div className="empty-state">
                    <span className="empty-icon">📊</span>
                    <p>No se encontró datos de distribución de MMR</p>
                  </div>
                )}
              </div>

              {/* Hero Specific MMR Selector */}
              <div style={{ marginTop: "var(--space-xl)", borderTop: "1px solid rgba(255,255,255,0.05)", paddingTop: "var(--space-xl)" }}>
                <h3>📈 Historial de MMR por Héroe Específico</h3>
                <p style={{ marginBottom: "var(--space-md)", fontSize: "0.85rem" }}>
                  Analiza tu progresión de MMR y percentil de habilidad con héroes específicos.
                </p>
                <div style={{ display: "flex", gap: "var(--space-md)", alignItems: "center", marginBottom: "var(--space-lg)" }}>
                  <label htmlFor="hero-mmr-select" style={{ fontSize: "0.9rem", color: "var(--text-muted)" }}>Selecciona Héroe:</label>
                  <select
                    id="hero-mmr-select"
                    value={selectedHeroMMR}
                    onChange={(e) => handleHeroMMRChange(e.target.value)}
                    className="elo-select"
                  >
                    <option value="">-- Elige un Héroe --</option>
                    {sortedStats.map((stat) => {
                      const hero = heroMap[stat.hero_id];
                      return (
                        <option key={stat.hero_id} value={stat.hero_id}>
                          {hero?.name || `Héroe #${stat.hero_id}`}
                        </option>
                      );
                    })}
                  </select>
                </div>

                {heroMMRLoading && <LoadingSpinner text="Cargando datos de MMR del héroe..." />}

                {!heroMMRLoading && selectedHeroMMR && heroMMRHistory && heroMMRHistory.length > 0 && (
                  <div className="mmr-chart-container animate-in">
                    <div className="mmr-summary">
                      <div className="mmr-stat">
                        <span className="mmr-stat-label">MMR del Héroe</span>
                        <span className="mmr-stat-value" style={{ color: "var(--accent-cyan)" }}>
                          {heroMMRHistory[heroMMRHistory.length - 1]?.mmr || "—"}
                        </span>
                      </div>
                      <div className="mmr-stat">
                        <span className="mmr-stat-label">Rango MMR Héroe</span>
                        <span className="mmr-stat-value" style={{ color: "var(--accent-amber)" }}>
                          {Math.max(...heroMMRHistory.map((e) => e.mmr))} (Máx)
                        </span>
                      </div>
                      {heroMMRDist && heroMMRDist.percentile !== undefined && (
                        <div className="mmr-stat">
                          <span className="mmr-stat-label">Percentil Global</span>
                          <span className="mmr-stat-value" style={{ color: "var(--accent-green)" }}>
                            Top {(100 - heroMMRDist.percentile).toFixed(1)}%
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="mmr-svg-chart">
                      <MMRLineChart
                        data={heroMMRHistory}
                        gradientId="heroMmrGrad"
                        strokeColor="var(--accent-cyan)"
                      />
                    </div>
                  </div>
                )}

                {!heroMMRLoading && selectedHeroMMR && (!heroMMRHistory || heroMMRHistory.length === 0) && (
                  <p
                    role="status"
                    style={{ color: "var(--text-muted)", fontStyle: "italic", padding: "10px 0" }}
                  >
                    No hay suficientes datos históricos de MMR para este héroe.
                  </p>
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
                            {hero?.name || `Héroe #${match.hero_id}`}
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
                ) : enemyStatsList.length > 0 ? (
                  <div className="social-list">
                    {enemyStatsList.slice(0, 15).map((enemy) => (
                      <SocialPlayerRow
                        key={getSocialAccountId(enemy) ?? enemy.hero_id}
                        entry={enemy}
                        profiles={socialProfiles}
                        onOpen={loadPlayerData}
                      />
                    ))}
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
                ) : mateStatsList.length > 0 ? (
                  <div className="social-list">
                    {mateStatsList.slice(0, 15).map((mate) => (
                      <SocialPlayerRow
                        key={getSocialAccountId(mate) ?? mate.hero_id}
                        entry={mate}
                        profiles={socialProfiles}
                        onOpen={loadPlayerData}
                      />
                    ))}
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

function SocialPlayerRow({ entry, profiles, onOpen }) {
  const accountId = getSocialAccountId(entry);
  const profile = accountId != null ? profiles[String(accountId)] : null;
  const name =
    profile?.personaname ||
    (accountId != null ? `Jugador #${accountId}` : "Jugador desconocido");
  const avatar = profile?.avatarfull || profile?.avatarmedium || profile?.avatar;
  const matches = getMatchCount(entry);
  const wr = matches > 0 ? (Number(entry.wins) / matches) * 100 : 0;

  return (
    <button
      type="button"
      className="social-row social-row-button"
      onClick={() => accountId && onOpen(String(accountId))}
      disabled={!accountId}
    >
      {avatar ? (
        <img src={avatar} alt="" className="social-hero-img" />
      ) : (
        <span className="social-hero-img social-hero-img-placeholder" aria-hidden="true" />
      )}
      <span className="social-hero-name">{name}</span>
      <span className="social-matches">{matches} partidas</span>
      <span className={`social-winrate ${wr >= 50 ? "positive" : "negative"}`}>
        {wr.toFixed(1)}%
      </span>
    </button>
  );
}

function MMRLineChart({ data, gradientId, strokeColor }) {
  const points = data.slice(-60);
  if (points.length < 2) return null;
  const maxMmr = Math.max(...points.map((e) => e.mmr));
  const minMmr = Math.min(...points.map((e) => e.mmr));
  const range = maxMmr - minMmr || 1;
  const w = 600;
  const h = 200;
  const padX = 40;
  const padY = 20;
  const chartW = w - padX * 2;
  const chartH = h - padY * 2;

  const dots = points.map((entry, i) => ({
    x: padX + (i / (points.length - 1)) * chartW,
    y: padY + chartH - ((entry.mmr - minMmr) / range) * chartH,
    mmr: entry.mmr,
    date: entry.match_time
      ? new Date(entry.match_time * 1000).toLocaleDateString("es-ES")
      : new Date(entry.created_at).toLocaleDateString("es-ES"),
  }));

  const linePath = dots.map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`).join(" ");
  const areaPath = `${linePath} L${dots[dots.length - 1].x},${padY + chartH} L${dots[0].x},${padY + chartH} Z`;

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className="mmr-line-chart"
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={strokeColor} stopOpacity="0.3" />
          <stop offset="100%" stopColor={strokeColor} stopOpacity="0" />
        </linearGradient>
      </defs>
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
      <path d={areaPath} fill={`url(#${gradientId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={strokeColor}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {dots.map((p, i) => (
        <circle
          key={i}
          cx={p.x}
          cy={p.y}
          r="3"
          fill={strokeColor}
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
}
