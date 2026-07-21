import { useState, useEffect } from "react";
import { useApi } from "../hooks/useApi";
import { useData } from "../context/DataContext";
import { getActiveMatches, getHeroImageUrl, getMatchLiveUrl } from "../api/deadlockApi";
import { PageLoader } from "../components/common/LoadingSkeleton";
import ErrorMessage from "../components/common/ErrorMessage";
import Breadcrumb from "../components/common/Breadcrumb";
import Pagination from "../components/common/Pagination";
import { useToast } from "../components/common/Toast";
import { asArray } from "../utils/shared";
import "./ActiveMatches.css";

const MATCHES_PER_PAGE = 12;
const isAmber = (p) =>
  p &&
  (p.team === 0 ||
    p.team === "0" ||
    p.team === 2 ||
    p.team === "amber" ||
    p.team === "Team0" ||
    p.team_parsed === "Team0" ||
    p.team_id === 0 ||
    p.team_id === 2);
const isSapphire = (p) =>
  p &&
  (p.team === 1 ||
    p.team === "1" ||
    p.team === 3 ||
    p.team === "sapphire" ||
    p.team === "Team1" ||
    p.team_parsed === "Team1" ||
    p.team_id === 1 ||
    p.team_id === 3);

const getMatchDuration = (match) => {
  const explicitDuration = match?.duration_s ?? match?.duration_seconds ?? match?.duration;
  if (explicitDuration !== null && explicitDuration !== undefined) {
    return Math.max(0, Number(explicitDuration) || 0);
  }
  const startTime = Number(match?.start_time);
  return Number.isFinite(startTime) && startTime > 0
    ? Math.max(0, Math.floor(Date.now() / 1000 - startTime))
    : 0;
};

export default function ActiveMatches() {
  const { error: showError } = useToast();
  const [expandedMatch, setExpandedMatch] = useState(null);
  const [refreshCountdown, setRefreshCountdown] = useState(30);
  const [page, setPage] = useState(1);

  const {
    data: matches,
    loading: matchesLoading,
    error: matchesError,
    refetch: refetchMatches,
  } = useApi(getActiveMatches);

  const { heroMap, heroesLoading } = useData();
  const matchList = asArray(matches);
  const totalPages = Math.ceil(matchList.length / MATCHES_PER_PAGE);
  const currentPage = Math.min(page, Math.max(totalPages, 1));
  const paginatedMatches = matchList.slice(
    (currentPage - 1) * MATCHES_PER_PAGE,
    currentPage * MATCHES_PER_PAGE
  );

  const loading = matchesLoading || heroesLoading;

  const handleWatchMatch = async (matchId) => {
    try {
      const liveUrl = await getMatchLiveUrl(matchId);
      if (liveUrl?.url) {
        const opened = window.open(liveUrl.url, "_blank", "noopener,noreferrer");
        if (!opened) {
          showError("El navegador bloqueó la ventana de espectador");
        }
      } else {
        showError("URL de espectador no disponible para esta partida");
      }
    } catch {
      showError("No se pudo obtener el enlace de espectador");
    }
  };

  // Auto-refresh every 30 seconds (paused when the tab is hidden)
  useEffect(() => {
    let nextRefreshAt = Date.now() + 30000;
    let pausedRemaining = null;

    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) {
        if (pausedRemaining === null) {
          pausedRemaining = Math.max(1, Math.ceil((nextRefreshAt - Date.now()) / 1000));
        }
        setRefreshCountdown(pausedRemaining);
        return;
      }

      if (pausedRemaining !== null) {
        nextRefreshAt = Date.now() + pausedRemaining * 1000;
        pausedRemaining = null;
      }

      const secondsRemaining = Math.ceil((nextRefreshAt - Date.now()) / 1000);
      if (secondsRemaining <= 0) {
        refetchMatches();
        nextRefreshAt = Date.now() + 30000;
        setRefreshCountdown(30);
      } else {
        setRefreshCountdown(secondsRemaining);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [refetchMatches]);

  const toggleExpand = (matchId) => {
    setExpandedMatch(expandedMatch === matchId ? null : matchId);
  };

  const formatDuration = (seconds) => {
    if (!seconds && seconds !== 0) return "—";
    const totalSeconds = Math.max(0, Math.floor(Number(seconds) || 0));
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const getGamePhase = (durationSeconds) => {
    if (!durationSeconds) return "early";
    if (durationSeconds < 300) return "early";
    if (durationSeconds < 900) return "mid";
    return "late";
  };

  const getPhaseLabel = (phase) =>
    ({
      early: "🌅 Early Game",
      mid: "☀️ Mid Game",
      late: "🌙 Late Game",
    })[phase];

  const getPhaseClass = (phase) => `phase-${phase}`;

  if (loading) return <PageLoader />;

  return (
    <div className="page-content animate-in">
      <Breadcrumb items={[{ label: "Partidas Activas" }]} />

      <div className="page-header">
        <h1>🔴 Partidas en Vivo</h1>
        <p>Observa las partidas que se están jugando ahora mismo en Deadlock.</p>
      </div>

      {matchesError && <ErrorMessage error={matchesError} onRetry={refetchMatches} />}

      {/* Stats Summary */}
      {matchList.length > 0 && (
        <div className="glass-card matches-summary">
          <div className="summary-grid">
            <div className="summary-stat">
              <span className="summary-value">{matchList.length}</span>
              <span className="summary-label">Partidas Activas</span>
            </div>
            <div className="summary-stat">
              <span className="summary-value">
                {matchList.filter((m) => getGamePhase(getMatchDuration(m)) === "early").length}
              </span>
              <span className="summary-label">Early Game</span>
            </div>
            <div className="summary-stat">
              <span className="summary-value">
                {matchList.filter((m) => getGamePhase(getMatchDuration(m)) === "mid").length}
              </span>
              <span className="summary-label">Mid Game</span>
            </div>
            <div className="summary-stat">
              <span className="summary-value">
                {matchList.filter((m) => getGamePhase(getMatchDuration(m)) === "late").length}
              </span>
              <span className="summary-label">Late Game</span>
            </div>
          </div>
        </div>
      )}

      {/* Matches List */}
      <div className="matches-list">
        {matchList.length > 0 ? (
          paginatedMatches.map((match, matchIndex) => {
            const duration = getMatchDuration(match);
            const phase = getGamePhase(duration);
            const isExpanded = expandedMatch === match.match_id;

            return (
              <div
                key={match.match_id ?? `${currentPage}-${matchIndex}`}
                className={`glass-card match-card ${getPhaseClass(phase)}`}
              >
                {/* Match Header */}
                <button
                  className="match-header-row"
                  onClick={() => toggleExpand(match.match_id)}
                  type="button"
                  aria-expanded={isExpanded}
                  aria-label={`${isExpanded ? "Ocultar" : "Mostrar"} detalles de la partida ${match.match_id}`}
                >
                  <div className="match-info">
                    <span className="live-indicator">
                      <span className="pulse"></span>
                      EN VIVO
                    </span>
                    <span className="match-id">Partida #{match.match_id}</span>
                    <span className={`phase-badge ${getPhaseClass(phase)}`}>
                      {getPhaseLabel(phase)}
                    </span>
                  </div>

                  <div className="match-timer">
                    <span className="timer-icon">⏱️</span>
                    <span className="timer-value">{formatDuration(duration)}</span>
                  </div>

                  <span className="expand-btn" aria-hidden="true">
                    {isExpanded ? "▼" : "▶"}
                  </span>
                </button>

                {/* Quick Team Preview */}
                <div className="match-teams-preview">
                  <div className="team-preview amber">
                    {match.players
                      ?.filter(isAmber)
                      .slice(0, 3)
                      .map((player, i) => (
                        <img
                          key={i}
                          src={getHeroImageUrl(heroMap[player.hero_id])}
                          alt={heroMap[player.hero_id]?.name || "Hero"}
                          className="hero-thumb"
                          title={heroMap[player.hero_id]?.name}
                          onError={(e) => {
                            e.target.style.display = "none";
                          }}
                        />
                      ))}
                    <span className="team-name">Ámbar</span>
                  </div>

                  <div className="vs-divider">VS</div>

                  <div className="team-preview sapphire">
                    <span className="team-name">Zafiro</span>
                    {match.players
                      ?.filter(isSapphire)
                      .slice(0, 3)
                      .map((player, i) => (
                        <img
                          key={i}
                          src={getHeroImageUrl(heroMap[player.hero_id])}
                          alt={heroMap[player.hero_id]?.name || "Hero"}
                          className="hero-thumb"
                          title={heroMap[player.hero_id]?.name}
                          onError={(e) => {
                            e.target.style.display = "none";
                          }}
                        />
                      ))}
                  </div>
                </div>

                {/* Expanded Match Details */}
                {isExpanded && (
                  <div className="match-details-expanded">
                    <div className="teams-detailed">
                      {/* Amber Team */}
                      <div className="team-detail amber">
                        <h4>🔶 Equipo Ámbar</h4>
                        <div className="players-list">
                          {match.players
                            ?.filter(isAmber)
                            .map((player, i) => (
                              <div key={i} className="player-row">
                                <img
                                  src={getHeroImageUrl(heroMap[player.hero_id])}
                                  alt={heroMap[player.hero_id]?.name}
                                  className="player-hero-img"
                                  onError={(e) => {
                                    e.target.style.display = "none";
                                  }}
                                />
                                <span className="player-hero-name">
                                  {heroMap[player.hero_id]?.name || `Hero #${player.hero_id}`}
                                </span>
                              </div>
                            ))}
                        </div>
                      </div>

                      {/* Sapphire Team */}
                      <div className="team-detail sapphire">
                        <h4>🔷 Equipo Zafiro</h4>
                        <div className="players-list">
                          {match.players
                            ?.filter(isSapphire)
                            .map((player, i) => (
                              <div key={i} className="player-row">
                                <img
                                  src={getHeroImageUrl(heroMap[player.hero_id])}
                                  alt={heroMap[player.hero_id]?.name}
                                  className="player-hero-img"
                                  onError={(e) => {
                                    e.target.style.display = "none";
                                  }}
                                />
                                <span className="player-hero-name">
                                  {heroMap[player.hero_id]?.name || `Hero #${player.hero_id}`}
                                </span>
                              </div>
                            ))}
                        </div>
                      </div>
                    </div>

                    <div className="match-actions">
                      <button
                        className="btn btn-primary"
                        onClick={() => handleWatchMatch(match.match_id)}
                      >
                        👁️ Ver Partida
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        ) : (
          <div className="empty-state">
            <span className="empty-icon">🔴</span>
            <p>No hay partidas activas en este momento</p>
            <span className="empty-hint">Las partidas aparecerán cuando haya juegos en curso</span>
          </div>
        )}
      </div>

      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={(nextPage) => {
          setPage(nextPage);
          setExpandedMatch(null);
        }}
      />

      {/* Auto-refresh hint */}
      {matchList.length > 0 && (
        <div className="refresh-hint">
          <span>🔄 Próxima actualización en {refreshCountdown}s</span>
        </div>
      )}
    </div>
  );
}
