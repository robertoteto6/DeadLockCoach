import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { useApi } from "../hooks/useApi";
import { useData } from "../context/DataContext";
import { useNavigate, useSearchParams } from "react-router-dom";
import { getHeroCounterStats, getHeroImageUrl, getHeroBanStats } from "../api/deadlockApi";
import { analyzeWinRate } from "../utils/coachingEngine";
import { getEloParams } from "../utils/eloParams";
import { WinRateIndicator } from "../components/common/StatBar";
import { PageLoader } from "../components/common/LoadingSkeleton";
import ErrorMessage from "../components/common/ErrorMessage";
import Breadcrumb from "../components/common/Breadcrumb";
import { useToast } from "../components/common/Toast";
import ImageWithFallback from "../components/common/ImageWithFallback";
import { useAchievements } from "../hooks/useAchievements";
import {
  asArray,
  getMatchCount,
  clamp,
  readStorageJSONMigrated,
  writeStorageJSON,
} from "../utils/shared";
import { fuzzySearch } from "../utils/fuzzySearch";
import useExternalSearchParams from "../hooks/useExternalSearchParams";
import VirtualList from "../components/common/VirtualList";
import { TargetIcon, ShareIcon } from "../components/common/Icon";
import { t as translate } from "../i18n";
import { useI18n } from "../i18n/I18nProvider";
import "./CounterPick.css";

const MAX_SELECTED_ENEMIES = 6;
const MIN_COUNTER_MATCHES = 50;
const MAX_RECOMMENDATIONS = 12;
const COUNTER_PICK_HISTORY_KEY = "deadlockcoach_counterPickHistory";
const COUNTER_PICK_HISTORY_LEGACY_KEY = "counterPickHistory";
const VALID_ELO = new Set(["all", "high", "medium", "low"]);

function parseEnemiesParam(value) {
  if (!value) return [];
  const ids = value
    .split(",")
    .map((part) => Number.parseInt(part, 10))
    .filter((id) => Number.isFinite(id) && id > 0);
  return [...new Set(ids)].slice(0, MAX_SELECTED_ENEMIES);
}

function parseEloParam(value) {
  return VALID_ELO.has(value) ? value : "all";
}

function getCounterWinRate(entry) {
  const matches = getMatchCount(entry);
  if (!matches) return 50;
  return ((Number(entry.wins) || 0) / matches) * 100;
}

function normalizeHistory(value) {
  return Array.isArray(value)
    ? value
      .filter((entry) => entry && Array.isArray(entry.enemies))
      .map((entry) => ({
        ...entry,
        id: entry.id || Date.now(),
        enemies: entry.enemies
          .filter((enemy) => enemy && enemy.id !== undefined)
          .map((enemy) => ({ id: enemy.id, name: enemy.name || translate("common.unknownHero", { id: enemy.id }) })),
        recommendations: Array.isArray(entry.recommendations) ? entry.recommendations : [],
        savedAt: typeof entry.savedAt === "string" ? entry.savedAt : new Date().toISOString(),
      }))
      .slice(0, 20)
    : [];
}

function getConfidence(totalMatches, coverage) {
  const sampleScore = clamp(Math.log10(Math.max(totalMatches, 1)) / 4, 0, 1);
  return Math.round((sampleScore * 0.55 + coverage * 0.45) * 100);
}

function getConfidenceLabel(confidence, translate) {
  if (confidence >= 78) return translate("counterPick.confidenceHigh");
  if (confidence >= 55) return translate("counterPick.confidenceMedium");
  return translate("counterPick.confidenceLow");
}

function getBanRate(entry) {
  if (!entry) return 0;
  if (entry.ban_rate !== undefined) {
    return entry.ban_rate * (entry.ban_rate <= 1 ? 100 : 1);
  }
  return (entry.bans / (entry.total_matches || 1)) * 100;
}

function getPresenceLabel(presenceRate, translate) {
  if (presenceRate >= 35) return translate("counterPick.presenceHigh");
  if (presenceRate >= 18) return translate("counterPick.presenceMid");
  return translate("counterPick.presenceLow");
}

export default function CounterPick() {
  const { t, formatDate, formatNumber } = useI18n();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { success, error: showError } = useToast();
  const {
    heroes,
    heroesList,
    heroMap,
    heroesLoading,
    heroesError,
    refetchHeroes,
    heroStats,
    heroStatsList,
  } = useData();
  const { trackCounterPickUse } = useAchievements();
  const trackedCompositionsRef = useRef(new Set());

  const [eloFilter, setEloFilter] = useState(() => parseEloParam(searchParams.get("elo")));
  const [selectedEnemies, setSelectedEnemies] = useState(() =>
    parseEnemiesParam(searchParams.get("enemies"))
  );

  const eloParams = useMemo(() => getEloParams(eloFilter), [eloFilter]);

  const fetchCounters = useCallback(
    (opts) =>
      getHeroCounterStats(
        { same_lane_filter: false, min_matches: MIN_COUNTER_MATCHES, ...eloParams },
        opts
      ),
    [eloParams]
  );

  const {
    data: counters,
    loading: countersLoading,
    error: countersError,
    refetch: refetchCounters,
  } = useApi(fetchCounters, [fetchCounters]);

  const fetchBanStats = useCallback(
    (opts) => getHeroBanStats(eloParams, opts),
    [eloParams]
  );

  const {
    data: banStats,
  } = useApi(fetchBanStats, [fetchBanStats]);

  const [search, setSearch] = useState("");
  const [history, setHistory] = useState(() =>
    normalizeHistory(
      readStorageJSONMigrated(COUNTER_PICK_HISTORY_KEY, COUNTER_PICK_HISTORY_LEGACY_KEY, [])
    )
  );
  const [showHistory, setShowHistory] = useState(false);
  const [historySearch, setHistorySearch] = useState("");

  const applySearchParams = useCallback((params) => {
    setSelectedEnemies(parseEnemiesParam(params.get("enemies")));
    setEloFilter(parseEloParam(params.get("elo")));
  }, []);
  const markUrlWritten = useExternalSearchParams(searchParams, applySearchParams);

  // Persist shareable draft state in the URL
  useEffect(() => {
    const next = new URLSearchParams();
    if (selectedEnemies.length > 0) next.set("enemies", selectedEnemies.join(","));
    if (eloFilter !== "all") next.set("elo", eloFilter);
    const nextStr = next.toString();
    markUrlWritten(nextStr);
    if (nextStr !== searchParams.toString()) {
      setSearchParams(next, { replace: true });
    }
  }, [selectedEnemies, eloFilter, markUrlWritten, searchParams, setSearchParams]);

  // Save history to localStorage
  useEffect(() => {
    writeStorageJSON(COUNTER_PICK_HISTORY_KEY, history);
  }, [history]);

  const heroList = useMemo(() => {
    if (Array.isArray(heroesList) && heroesList.length > 0) return heroesList;
    return asArray(heroes)
      .filter((h) => h?.name && h?.id != null)
      .sort((a, b) => String(a.name).localeCompare(String(b.name), "es"));
  }, [heroesList, heroes]);

  const statsList = useMemo(() => {
    if (Array.isArray(heroStatsList) && heroStatsList.length > 0) return heroStatsList;
    return asArray(heroStats);
  }, [heroStatsList, heroStats]);

  // Calculate best counter-picks against selected enemies
  const recommendations = useMemo(() => {
    const counterList = asArray(counters);
    if (counterList.length === 0 || selectedEnemies.length === 0) return [];

    const selectedSet = new Set(selectedEnemies);
    const heroScores = {};
    const addedMatchups = new Set();

    const addScore = (counterId, enemyId, winRate, matches) => {
      const key = `${counterId}_${enemyId}`;
      if (addedMatchups.has(key)) return;
      addedMatchups.add(key);

      if (!heroScores[counterId]) {
        heroScores[counterId] = {
          weightedWr: 0,
          count: 0,
          totalMatches: 0,
          matchups: [],
        };
      }
      heroScores[counterId].weightedWr += winRate * matches;
      heroScores[counterId].count += 1;
      heroScores[counterId].totalMatches += matches;
      heroScores[counterId].matchups.push({
        enemyId,
        enemyName: heroMap[enemyId]?.name || t("common.unknownHero", { id: enemyId }),
        winRate,
        matches,
      });
    };

    counterList.forEach((c) => {
      const matches = getMatchCount(c);
      if (matches > 0) {
        if (selectedSet.has(c.enemy_hero_id) && !selectedSet.has(c.hero_id)) {
          const winRate = getCounterWinRate(c);
          addScore(c.hero_id, c.enemy_hero_id, winRate, matches);
        } else if (selectedSet.has(c.hero_id) && !selectedSet.has(c.enemy_hero_id)) {
          const winRate = 100 - getCounterWinRate(c);
          addScore(c.enemy_hero_id, c.hero_id, winRate, matches);
        }
      }
    });

    return Object.entries(heroScores)
      .map(([heroId, score]) => {
        const coverage = selectedEnemies.length > 0 ? score.count / selectedEnemies.length : 0;
        const avgWinRate = score.weightedWr / score.totalMatches;
        const confidence = getConfidence(score.totalMatches, coverage);
        const sortedMatchups = [...score.matchups].sort((a, b) => b.winRate - a.winRate);

        return {
          heroId: parseInt(heroId),
          hero: heroMap[parseInt(heroId)],
          avgWinRate,
          score: avgWinRate + coverage * 3 + confidence * 0.03,
          confidence,
          confidenceLabel: getConfidenceLabel(confidence, t),
          coverage,
          matchupsAnalyzed: score.count,
          totalMatches: score.totalMatches,
          bestMatchup: sortedMatchups[0],
          weakestMatchup: sortedMatchups[sortedMatchups.length - 1],
          matchups: sortedMatchups,
        };
      })
      .filter((r) => r.hero && r.matchupsAnalyzed >= Math.min(selectedEnemies.length, 3))
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_RECOMMENDATIONS);
  }, [counters, selectedEnemies, heroMap, t]);

  const banMap = useMemo(() => {
    const map = {};
    if (!banStats) return map;
    const list = asArray(banStats);
    list.forEach((b) => {
      map[b.hero_id] = b;
    });
    return map;
  }, [banStats]);

  const recWithStats = useMemo(() => {
    const totalMatchesSum = statsList.reduce((acc, s) => acc + (Number(s.matches) || 0), 0);
    const approxTotalGames = totalMatchesSum / 12 || 1;

    return recommendations.map((rec) => {
      const hStats = statsList.find((s) => s.hero_id === rec.heroId);
      const hBans = banMap[rec.heroId];
      const pickRate = hStats ? clamp((hStats.matches / approxTotalGames) * 100, 0, 100) : 0;
      const banRate = clamp(getBanRate(hBans), 0, 100);
      const presenceRate = clamp(pickRate + banRate, 0, 100);

      return {
        ...rec,
        pickRate,
        banRate,
        presenceRate,
        presenceLabel: getPresenceLabel(presenceRate, t),
      };
    });
  }, [recommendations, statsList, banMap, t]);

  // Track a completed analysis once per enemy composition and Elo filter.
  useEffect(() => {
    if (selectedEnemies.length === 0 || recWithStats.length === 0) return;
    const compositionKey = `${eloFilter}:${[...selectedEnemies].sort((a, b) => a - b).join("-")}`;
    if (trackedCompositionsRef.current.has(compositionKey)) return;
    trackedCompositionsRef.current.add(compositionKey);
    trackCounterPickUse();
  }, [eloFilter, selectedEnemies, recWithStats.length, trackCounterPickUse]);

  const draftSummary = useMemo(() => {
    if (selectedEnemies.length === 0 || recWithStats.length === 0) return null;
    const topPick = recWithStats[0];
    const highConfidenceCount = recWithStats.filter((rec) => rec.confidence >= 78).length;
    const averageCoverage =
      recWithStats.reduce((acc, rec) => acc + rec.coverage, 0) / recWithStats.length;

    return {
      topPick,
      highConfidenceCount,
      averageCoverage: Math.round(averageCoverage * 100),
      poolSize: recWithStats.length,
    };
  }, [selectedEnemies.length, recWithStats]);

  // Save current selection to history
  const saveToHistory = useCallback(() => {
    if (selectedEnemies.length === 0) return;
    const entry = {
      id: Date.now(),
      enemies: selectedEnemies.map((id) => ({ id, name: heroMap[id]?.name || t("common.unknownHero", { id }) })),
      savedAt: new Date().toISOString(),
      recommendations: recommendations.slice(0, 5).map((r) => ({
        heroId: r.heroId,
        name: r.hero.name,
        avgWinRate: r.avgWinRate,
      })),
    };
    setHistory((prev) => [entry, ...normalizeHistory(prev)].slice(0, 20)); // Keep last 20 entries
    success(t("counterPick.saved"));
  }, [selectedEnemies, heroMap, recommendations, success, t]);

  const shareComposition = useCallback(async () => {
    if (selectedEnemies.length === 0) {
      showError(t("counterPick.shareNeedOne"));
      return;
    }
    try {
      await navigator.clipboard.writeText(window.location.href);
      success(t("counterPick.copied"));
    } catch {
      showError(t("counterPick.shareFail"));
    }
  }, [selectedEnemies.length, showError, success, t]);

  const toggleEnemy = (heroId) => {
    setSelectedEnemies((prev) => {
      if (prev.includes(heroId)) return prev.filter((id) => id !== heroId);
      if (prev.length >= MAX_SELECTED_ENEMIES) return prev;
      return [...prev, heroId];
    });
  };

  const clearEnemies = () => setSelectedEnemies([]);

  const loadFromHistory = useCallback(
    (entry) => {
      setSelectedEnemies(normalizeHistory([entry])[0]?.enemies.map((e) => e.id) || []);
      setShowHistory(false);
      success(t("counterPick.loaded"));
    },
    [success, t]
  );

  const deleteFromHistory = useCallback((entryId) => {
    setHistory((prev) => normalizeHistory(prev).filter((h) => h.id !== entryId));
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
    setHistorySearch("");
    success(t("counterPick.historyCleared"));
  }, [success, t]);

  const filteredHeroes = useMemo(() => {
    if (!search.trim()) return heroList;
    return fuzzySearch(search, heroList, (h) => h.name);
  }, [heroList, search]);

  const filteredHistory = useMemo(() => {
    const list = normalizeHistory(history);
    if (!historySearch.trim()) return list;
    const q = historySearch.trim().toLowerCase();
    return list.filter((entry) => {
      const enemyNames = entry.enemies.map((e) => String(e.name || "").toLowerCase()).join(" ");
      const recNames = entry.recommendations
        .map((r) => String(r.name || "").toLowerCase())
        .join(" ");
      return enemyNames.includes(q) || recNames.includes(q);
    });
  }, [history, historySearch]);

  const hasHeroData = heroList.length > 0;
  if (heroesLoading && !hasHeroData) return <PageLoader />;
  if (heroesError && !hasHeroData)
    return (
      <div className="page-content animate-in">
        <ErrorMessage error={heroesError} onRetry={refetchHeroes} />
      </div>
    );

  return (
    <div className="page-content animate-in">
      <Breadcrumb items={[{ label: t("nav.counterPick") }]} />
      {heroesError && <ErrorMessage error={heroesError} onRetry={refetchHeroes} />}
      <div className="catalog-header">
        <div className="catalog-heading">
          <h1>
            <TargetIcon className="catalog-title-icon" />
            {t("counterPick.title")}
          </h1>
          <p>
            {t("counterPick.subtitle")}
          </p>
        </div>
        <div className="catalog-actions">
          <select
            value={eloFilter}
            onChange={(e) => setEloFilter(parseEloParam(e.target.value))}
            className="elo-select"
            aria-label={t("counterPick.filterElo")}
          >
            <option value="all">{t("counterPick.eloAllAll")}</option>
            <option value="high">{t("counterPick.eloHighObelisk")}</option>
            <option value="medium">{t("counterPick.eloMediumRange")}</option>
            <option value="low">{t("counterPick.eloLowRange")}</option>
          </select>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={shareComposition}
            disabled={selectedEnemies.length === 0}
            title={t("counterPick.copyLink")}
          >
            <ShareIcon size={16} />
            {t("common.share")}
          </button>
          {selectedEnemies.length > 0 && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={clearEnemies}>
              {t("common.clear")}
            </button>
          )}
        </div>
      </div>

      {/* Selected Enemies */}
      <div className="glass-card cp-selected-section">
        <div className="cp-section-header">
          <div>
            <h3>{t("counterPick.enemyComp", { count: selectedEnemies.length, max: MAX_SELECTED_ENEMIES })}</h3>
            <span className="cp-section-kicker">
              {t("counterPick.rankingHint")}
            </span>
          </div>
          {draftSummary && (
            <div className="cp-draft-score" aria-label={t("counterPick.analysis")}>
              <strong>{draftSummary.topPick.hero.name}</strong>
              <span>{t("counterPick.wrAdjusted", { wr: draftSummary.topPick.avgWinRate.toFixed(1) })}</span>
            </div>
          )}
        </div>
        <div className="cp-selected-heroes">
          {selectedEnemies.length === 0 ? (
            <p className="cp-hint">{t("counterPick.hint")}</p>
          ) : (
            selectedEnemies.map((id) => {
              const hero = heroMap[id];
              return (
                <button
                  key={id}
                  type="button"
                  className="cp-selected-hero"
                  onClick={() => toggleEnemy(id)}
                  aria-label={t("counterPick.remove", { name: hero?.name || t("common.unknownHero", { id }) })}
                >
                  <ImageWithFallback
                    src={getHeroImageUrl(hero)}
                    alt=""
                    fallbackIcon="⚔️"
                    style={{ width: "32px", height: "32px" }}
                  />
                  <span>{hero?.name || `#${id}`}</span>
                  <span className="cp-remove" aria-hidden="true">
                    ✕
                  </span>
                </button>
              );
            })
          )}
        </div>
        {selectedEnemies.length > 0 && (
          <>
            <button className="btn btn-ghost btn-sm" onClick={() => setSelectedEnemies([])}>
              {t("counterPick.clear")}
            </button>
            <button className="btn btn-primary btn-sm" onClick={saveToHistory}>
              {t("counterPick.saveHistory")}
            </button>
          </>
        )}
        {history.length > 0 && (
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => setShowHistory(!showHistory)}
            aria-label={showHistory ? t("counterPick.hideHistory") : t("counterPick.showHistory")}
          >
            {t("counterPick.historyCount", { count: history.length })}
          </button>
        )}
      </div>

      {/* History Panel */}
      {showHistory && history.length > 0 && (
        <div className="glass-card cp-history-panel" role="region" aria-label={t("counterPick.historyPanel")}>
          <div className="cp-history-toolbar">
            <h3>{t("counterPick.historyTitle")}</h3>
            <div className="cp-history-toolbar-actions">
              <input
                type="search"
                className="input cp-history-search"
                placeholder={t("counterPick.filterHistory")}
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                aria-label={t("counterPick.filterHistoryAria")}
              />
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={clearHistory}
                aria-label={t("counterPick.clearAllHistory")}
              >
                {t("counterPick.emptyHistory")}
              </button>
            </div>
          </div>
          {filteredHistory.length === 0 ? (
            <p className="cp-empty-inline">{t("counterPick.noHistoryMatch", { query: historySearch })}</p>
          ) : (
            <div className="cp-history-list">
              {filteredHistory.map((entry) => (
                <article key={entry.id} className="cp-history-entry">
                  <div className="cp-history-header">
                    <span className="cp-history-date">
                      {formatDate(entry.savedAt, {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => deleteFromHistory(entry.id)}
                      aria-label={t("counterPick.deleteHistory")}
                    >
                      🗑️
                    </button>
                  </div>
                  <div className="cp-history-enemies" aria-label={t("counterPick.savedEnemies")}>
                    {entry.enemies.map((e) => (
                      <ImageWithFallback
                        key={e.id}
                        src={getHeroImageUrl(heroMap[e.id])}
                        alt={e.name}
                        title={e.name}
                        className="cp-history-hero-img"
                        fallbackIcon="⚔️"
                      />
                    ))}
                  </div>
                  <div className="cp-history-recommendations">
                    <span className="cp-history-rec-label">{t("counterPick.topCounters")}</span>
                    {entry.recommendations.slice(0, 3).map((rec, j) => (
                      <span key={`${rec.heroId ?? rec.name}-${j}`} className="cp-history-rec">
                        {rec.name} ({Number(rec.avgWinRate).toFixed(1)}%)
                      </span>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm cp-history-load"
                    onClick={() => loadFromHistory(entry)}
                  >
                    {t("counterPick.loadComp")}
                  </button>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {draftSummary && (
        <div className="cp-insight-strip" aria-label={t("counterPick.insightAria")}>
          <div>
            <span className="cp-insight-label">{t("counterPick.bestPick")}</span>
            <strong>{draftSummary.topPick.hero.name}</strong>
          </div>
          <div>
            <span className="cp-insight-label">{t("counterPick.avgCoverage")}</span>
            <strong>{draftSummary.averageCoverage}%</strong>
          </div>
          <div>
            <span className="cp-insight-label">{t("counterPick.reliableOptions")}</span>
            <strong>{draftSummary.highConfidenceCount}/{draftSummary.poolSize}</strong>
          </div>
          <div>
            <span className="cp-insight-label">{t("counterPick.availability")}</span>
            <strong>{draftSummary.topPick.presenceLabel}</strong>
          </div>
        </div>
      )}

      <div className="cp-grid">
        {/* Hero Picker */}
        <div className="glass-card cp-picker">
          <div className="cp-picker-title">
            <h3>{t("counterPick.selectEnemies")}</h3>
            {search && <button className="btn btn-ghost btn-sm" onClick={() => setSearch("")}>{t("common.clear")}</button>}
          </div>
          <input
            type="text"
            className="input"
            placeholder={t("counterPick.searchPlaceholder")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            id="counter-pick-search"
          />
          <VirtualList
            className="cp-hero-virtual-list"
            items={filteredHeroes}
            itemHeight={44}
            height={500}
            emptyMessage={t("counterPick.emptySearch")}
            ariaLabel={t("counterPick.listAria")}
            getItemKey={(hero) => hero.id}
            renderItem={(hero) => {
              const selected = selectedEnemies.includes(hero.id);
              return (
                <div
                  className={`cp-hero-option ${selected ? "selected" : ""}`}
                  onClick={() => toggleEnemy(hero.id)}
                  role="button"
                  tabIndex={0}
                  aria-pressed={selected}
                  aria-label={selected ? t("counterPick.deselectHero", { name: hero.name }) : t("counterPick.selectHero", { name: hero.name })}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      toggleEnemy(hero.id);
                    }
                  }}
                >
                  <ImageWithFallback
                    src={getHeroImageUrl(hero)}
                    alt=""
                    fallbackIcon="⚔️"
                    className="cp-hero-option-img"
                  />
                  <span>{hero.name}</span>
                  {selected && (
                    <span className="cp-check" aria-hidden="true">
                      ✓
                    </span>
                  )}
                </div>
              );
            }}
          />
        </div>

        {/* Recommendations */}
        <div className="cp-recommendations">
          <div className="glass-card">
            <div className="cp-results-header">
              <div>
                <h3>{t("counterPick.recommendedTitle")}</h3>
                {selectedEnemies.length > 0 && !countersLoading && !countersError && (
                  <span>{t("counterPick.optionsSorted", { count: recWithStats.length })}</span>
                )}
              </div>
            </div>
            {countersLoading ? (
              <PageLoader />
            ) : countersError ? (
              <ErrorMessage error={countersError} onRetry={refetchCounters} />
            ) : selectedEnemies.length === 0 ? (
              <div className="empty-state">
                <span className="empty-icon">🎯</span>
                <p>{t("counterPick.needOne")}</p>
              </div>
            ) : recommendations.length === 0 ? (
              <div className="empty-state">
                <span className="empty-icon">📊</span>
                <p>{t("counterPick.noMatchups")}</p>
              </div>
            ) : (
              <div className="cp-results">
                {recWithStats.map((rec, i) => {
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
                        <div className="cp-result-meta">
                          <span>{rec.matchupsAnalyzed}/{selectedEnemies.length} matchups</span>
                          <span>{t("counterPick.matchesCount", { count: formatNumber(rec.totalMatches) })}</span>
                          <span>{t("counterPick.confidence", { level: rec.confidenceLabel })}</span>
                        </div>
                        <div className="cp-matchup-line">
                          <span>
                            {t("counterPick.bestVs", { name: rec.bestMatchup?.enemyName })}{" "}
                            <strong>{rec.bestMatchup?.winRate.toFixed(1)}%</strong>
                          </span>
                          {rec.weakestMatchup && rec.weakestMatchup.enemyId !== rec.bestMatchup?.enemyId && (
                            <span>
                              {t("counterPick.riskVs", { name: rec.weakestMatchup.enemyName })}{" "}
                              <strong>{rec.weakestMatchup.winRate.toFixed(1)}%</strong>
                            </span>
                          )}
                        </div>
                        <span className="cp-result-presence" title={t("counterPick.presenceTitle")}>
                          {t("counterPick.presence", { label: rec.presenceLabel, rate: rec.presenceRate.toFixed(1) })}
                        </span>
                      </div>
                      <div className="cp-result-metrics">
                        <WinRateIndicator winRate={rec.avgWinRate} size="md" />
                        <span className="cp-confidence-meter" title={t("counterPick.confidenceTitle")}>
                          {rec.confidence}%
                        </span>
                      </div>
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
