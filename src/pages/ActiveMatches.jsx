import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useApi } from "../hooks/useApi";
import { useData } from "../context/DataContext";
import { getActiveMatches, getHeroImageUrl, getMatchLiveUrl } from "../api/deadlockApi";
import { PageLoader } from "../components/common/LoadingSkeleton";
import ErrorMessage from "../components/common/ErrorMessage";
import Breadcrumb from "../components/common/Breadcrumb";
import Pagination from "../components/common/Pagination";
import { useToast } from "../components/common/Toast";
import {
  asArray,
  formatDuration,
  getGamePhaseFromElapsed,
  isAmberPlayer,
  isSapphirePlayer,
  phaseLabel,
} from "../utils/shared";
import { RadioIcon } from "../components/common/Icon";
import { useI18n } from "../i18n/I18nProvider";
import "./ActiveMatches.css";

const MATCHES_PER_PAGE = 12;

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
  const { t } = useI18n();
  const navigate = useNavigate();
  const { error: showError } = useToast();
  const [expandedMatch, setExpandedMatch] = useState(null);
  const [refreshCountdown, setRefreshCountdown] = useState(30);
  const [page, setPage] = useState(1);

  const fetchMatches = useCallback(
    (opts) => getActiveMatches({}, { ...opts, skipCache: true, retries: 0 }),
    []
  );
  const {
    data: matches,
    loading: matchesLoading,
    error: matchesError,
    refetch: refetchMatches,
  } = useApi(fetchMatches, [fetchMatches]);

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
          showError(t("activeMatches.popupBlocked"));
        }
      } else {
        showError(t("activeMatches.noSpectatorUrl"));
      }
    } catch {
      showError(t("activeMatches.spectateFail"));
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

  const getPhaseLabel = (phase) => {
    const icon = phase === "mid" ? "☀️" : phase === "late" ? "🌙" : "🌅";
    return `${icon} ${phaseLabel(phase)}`;
  };

  const getPhaseClass = (phase) => `phase-${phase}`;

  // Soft loading: keep list visible while refreshing if we already have matches
  if (loading && matchList.length === 0) return <PageLoader />;

  return (
    <div className="page-content animate-in">
      <Breadcrumb items={[{ label: t("nav.activeMatches") }]} />

      <div className="catalog-header">
        <div className="catalog-heading">
          <h1>
            <RadioIcon className="catalog-title-icon" />
            {t("activeMatches.title")}
          </h1>
          <p>{t("activeMatches.subtitle")}</p>
        </div>
        <div className="catalog-actions">
          <span className="catalog-count" aria-live="polite">
            {t("activeMatches.refreshIn", { count: refreshCountdown })}
          </span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              refetchMatches();
              setRefreshCountdown(30);
            }}
            disabled={matchesLoading}
          >
            {t("activeMatches.refreshNow")}
          </button>
        </div>
      </div>

      {matchesError && <ErrorMessage error={matchesError} onRetry={refetchMatches} />}

      {/* Stats Summary */}
      {matchList.length > 0 && (
        <div className="glass-card matches-summary">
          <div className="summary-grid">
            <div className="summary-stat">
              <span className="summary-value">{matchList.length}</span>
              <span className="summary-label">{t("activeMatches.title")}</span>
            </div>
            <div className="summary-stat">
              <span className="summary-value">
                {matchList.filter((m) => getGamePhaseFromElapsed(getMatchDuration(m)) === "early").length}
              </span>
              <span className="summary-label">{t("activeMatches.summaryEarly")}</span>
            </div>
            <div className="summary-stat">
              <span className="summary-value">
                {matchList.filter((m) => getGamePhaseFromElapsed(getMatchDuration(m)) === "mid").length}
              </span>
              <span className="summary-label">{t("activeMatches.summaryMid")}</span>
            </div>
            <div className="summary-stat">
              <span className="summary-value">
                {matchList.filter((m) => getGamePhaseFromElapsed(getMatchDuration(m)) === "late").length}
              </span>
              <span className="summary-label">{t("activeMatches.summaryLate")}</span>
            </div>
          </div>
        </div>
      )}

      {/* Matches List */}
      <div className="matches-list">
        {matchList.length > 0 ? (
          paginatedMatches.map((match, matchIndex) => {
            const duration = getMatchDuration(match);
            const phase = getGamePhaseFromElapsed(duration);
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
                  aria-label={t(isExpanded ? "activeMatches.hideDetails" : "activeMatches.showDetails", {
                    id: match.match_id,
                  })}
                >
                  <div className="match-info">
                    <span className="live-indicator">
                      <span className="pulse"></span>
                      {t("activeMatches.live")}
                    </span>
                    <span className="match-id">{t("activeMatches.matchId", { id: match.match_id })}</span>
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
                      ?.filter(isAmberPlayer)
                      .map((player, i) => (
                        <img
                          key={i}
                          src={getHeroImageUrl(heroMap[player.hero_id])}
                          alt={heroMap[player.hero_id]?.name || t("common.unknownHeroName")}
                          className="hero-thumb"
                          title={heroMap[player.hero_id]?.name}
                          onError={(e) => {
                            e.target.style.display = "none";
                          }}
                        />
                      ))}
                    <span className="team-name">{t("common.amber")}</span>
                  </div>

                  <div className="vs-divider">VS</div>

                  <div className="team-preview sapphire">
                    <span className="team-name">{t("common.sapphire")}</span>
                    {match.players
                      ?.filter(isSapphirePlayer)
                      .map((player, i) => (
                        <img
                          key={i}
                          src={getHeroImageUrl(heroMap[player.hero_id])}
                          alt={heroMap[player.hero_id]?.name || t("common.unknownHeroName")}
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
                        <h4>{t("activeMatches.teamAmber")}</h4>
                        <div className="players-list">
                          {match.players
                            ?.filter(isAmberPlayer)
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
                                  {heroMap[player.hero_id]?.name || t("common.unknownHero", { id: player.hero_id })}
                                </span>
                              </div>
                            ))}
                        </div>
                      </div>

                      {/* Sapphire Team */}
                      <div className="team-detail sapphire">
                        <h4>{t("activeMatches.teamSapphire")}</h4>
                        <div className="players-list">
                          {match.players
                            ?.filter(isSapphirePlayer)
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
                                  {heroMap[player.hero_id]?.name || t("common.unknownHero", { id: player.hero_id })}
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
                        👁️ {t("activeMatches.watch")}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => navigate(`/live-game?match=${match.match_id}`)}
                      >
                        {t("activeMatches.analyze")}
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
            <p>{t("activeMatches.emptyNow")}</p>
            <span className="empty-hint">{t("activeMatches.empty")}</span>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => refetchMatches()}
              disabled={matchesLoading}
            >
              {t("activeMatches.retry")}
            </button>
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
          <span>{t("activeMatches.nextRefresh", { count: refreshCountdown })}</span>
        </div>
      )}
    </div>
  );
}
