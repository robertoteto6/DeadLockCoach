import { useState, useMemo, useEffect, useCallback } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { useApi, useLazyApi } from "../hooks/useApi";
import { useData } from "../context/DataContext";
import { useToast } from "../components/common/Toast";
import { useAchievements } from "../hooks/useAchievements";
import useModalTransition from "../hooks/useModalTransition";
import useFocusTrap from "../hooks/useFocusTrap";
import ImageWithFallback from "../components/common/ImageWithFallback";
import {
  getHeroCounterStats,
  getHeroSynergyStats,
  getItemStats,
  getAbilityOrderStats,
  searchBuilds,
  getHeroImageUrl,
  getHeroIconUrl,
  getItemImageUrl,
  getHeroWinRateHistory,
  getKillDeathStats,
  getPatchesBigDays,
  getHeroCombStats,
  getItemPermutationStats,
} from "../api/deadlockApi";
import { useRecentHeroes } from "../hooks/useRecentHeroes";
import {
  analyzeWinRate,
  analyzeBestAbilityOrder,
  generateCounterTips,
  getHeroRole,
  getHeroRoleLabel,
} from "../utils/coachingEngine";
import StatBar, { WinRateIndicator } from "../components/common/StatBar";
import { PageLoader, LoadingSpinner } from "../components/common/LoadingSkeleton";
import ErrorMessage from "../components/common/ErrorMessage";
import Breadcrumb from "../components/common/Breadcrumb";
import { asArray, formatPercent, formatCompactNumber, getMatchCount, getItemCategory, normalizeTimestamp } from "../utils/shared";
import { fuzzySearch } from "../utils/fuzzySearch";
import { getBuildItems } from "../components/common/buildHelpers";
import { getEloParams } from "../utils/eloParams";
import { useI18n } from "../i18n/I18nProvider";
import "./HeroDetail.css";

const HERO_TAB_IDS = [
  "overview",
  "counters",
  "synergies",
  "items",
  "abilities",
  "killdeath",
  "builds",
];
const VALID_HERO_TABS = new Set(HERO_TAB_IDS);
const VALID_ELO_FILTERS = new Set(["all", "high", "medium", "low"]);

function getRecordWinRate(record) {
  const wins = Number(record?.wins ?? 0);
  const matches = getMatchCount(record);
  return matches > 0 ? (wins / matches) * 100 : null;
}

function resolveAbility(hero, itemMap, abilityId) {
  const fromHero = asArray(hero?.abilities).find(
    (ability) =>
      String(ability?.id) === String(abilityId) ||
      String(ability?.ability_id) === String(abilityId)
  );
  if (fromHero) return fromHero;
  return (
    itemMap?.[abilityId] ||
    itemMap?.[String(abilityId)] ||
    itemMap?.[Number(abilityId)] ||
    null
  );
}

function WinRateChart({ data, patchesBigDays }) {
  const { t, formatDate } = useI18n();
  const patchDates = useMemo(() => {
    if (!patchesBigDays) return [];
    const list = Array.isArray(patchesBigDays) ? patchesBigDays : patchesBigDays.data || [];
    return list
      .map((p) => {
        const val = p.date || p.created_at || p;
        if (!val) return null;
        const num = Number(val);
        const date = !Number.isNaN(num) ? new Date(normalizeTimestamp(num)) : new Date(val);
        if (Number.isNaN(date.getTime())) return null;
        return {
          dateStr: date.toISOString().split("T")[0],
          title: p.title || p.version || t("heroDetail.patchFallback", { date: formatDate(date) }),
        };
      })
      .filter(Boolean);
  }, [patchesBigDays, t, formatDate]);

  if (!data || data.length === 0) return null;

  const maxWinRate = Math.max(...data.map((d) => d.winRate));
  const minWinRate = Math.min(...data.map((d) => d.winRate));
  const range = maxWinRate - minWinRate || 10;

  const points = data
    .map((d, i) => {
      const x = data.length === 1 ? 50 : (i / (data.length - 1)) * 100;
      const y = 100 - ((d.winRate - minWinRate) / range) * 100;
      return `${x},${y}`;
    })
    .join(" ");

  const areaPoints = `0,100 ${points} 100,100`;

  return (
    <div className="win-rate-chart">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        <defs>
          <linearGradient id="chartGradient" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity={0.3} />
            <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <polygon points={areaPoints} fill="url(#chartGradient)" />
        <polyline points={points} fill="none" stroke="var(--accent-primary)" strokeWidth={2} />

        {/* Patch Lines Overlays */}
        {patchDates.map((patch) => {
          const idx = data.findIndex((d) => {
            const dDate =
              typeof d.date === "string" ? d.date : new Date(d.date).toISOString().split("T")[0];
            return dDate === patch.dateStr;
          });
          if (idx === -1) return null;
          const x = data.length === 1 ? 50 : (idx / (data.length - 1)) * 100;
          return (
            <g key={patch.dateStr}>
              <line
                x1={x}
                y1="0"
                x2={x}
                y2="100"
                stroke="var(--accent-amber)"
                strokeWidth="0.5"
                strokeDasharray="2,2"
              />
              <circle
                cx={x}
                cy={15}
                r={3}
                fill="var(--accent-amber)"
                style={{ cursor: "pointer" }}
                className="patch-chart-dot"
              >
                <title>{patch.title} (Gran Parche de Balance)</title>
              </circle>
            </g>
          );
        })}

        {data.map((d, i) => {
          const x = data.length === 1 ? 50 : (i / (data.length - 1)) * 100;
          const y = 100 - ((d.winRate - minWinRate) / range) * 100;
          return (
            <circle
              key={i}
              cx={x}
              cy={y}
              r={2}
              fill="var(--accent-primary)"
              className="chart-point"
            />
          );
        })}
      </svg>
      <div className="chart-labels">
        <span>{data[0].date}</span>
        <span>{data[data.length - 1].date}</span>
      </div>
    </div>
  );
}

export default function HeroDetail() {
  const { t, formatNumber } = useI18n();
  const eloLabels = {
    all: t("heroDetail.eloAll"),
    high: t("heroDetail.eloHigh"),
    medium: t("heroDetail.eloMedium"),
    low: t("heroDetail.eloLow"),
  };
  const heroTabs = [
    { id: "overview", label: t("heroDetail.tabOverview") },
    { id: "counters", label: t("heroDetail.tabCounters") },
    { id: "synergies", label: t("heroDetail.tabSynergies") },
    { id: "items", label: t("heroDetail.tabItems") },
    { id: "abilities", label: t("heroDetail.tabAbilities") },
    { id: "killdeath", label: t("heroDetail.tabKd") },
    { id: "builds", label: t("heroDetail.tabBuilds") },
  ];
  const { heroId } = useParams();
  const numericHeroId = Number(heroId);
  const isValidHeroId = /^\d+$/.test(heroId || "") && Number.isInteger(numericHeroId) && numericHeroId > 0;
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { success, error } = useToast();
  const { addRecentHero } = useRecentHeroes();
  const { trackHeroView, trackBuildView } = useAchievements();
  const [tabLoading, setTabLoading] = useState(false);
  const [compareModalOpen, setCompareModalOpen] = useState(false);
  const compareModalTransition = useModalTransition(compareModalOpen, 200);
  const compareModalRef = useFocusTrap(compareModalOpen);
  const [compareSearch, setCompareSearch] = useState("");
  const [showWinRateChart, setShowWinRateChart] = useState(false);

  const rawEloFilter = searchParams.get("elo") || "all";
  const eloFilter = VALID_ELO_FILTERS.has(rawEloFilter) ? rawEloFilter : "all";
  const rawTab = searchParams.get("tab") || "overview";
  const activeTab = VALID_HERO_TABS.has(rawTab) ? rawTab : "overview";

  const eloParams = useMemo(() => getEloParams(eloFilter), [eloFilter]);

  const handleEloChange = (val) => {
    const nextElo = VALID_ELO_FILTERS.has(val) ? val : "all";
    const newParams = new URLSearchParams(searchParams);
    if (nextElo === "all") {
      newParams.delete("elo");
    } else {
      newParams.set("elo", nextElo);
    }
    setSearchParams(newParams, { replace: true });
  };

  const {
    heroes,
    heroesList,
    heroMap,
    itemMap,
    heroStats,
    statsMap,
    heroesLoading,
    heroesError,
    refetchHeroes,
  } = useData();
  const hero = isValidHeroId ? heroMap[numericHeroId] : null;
  const stats = isValidHeroId
    ? statsMap?.[numericHeroId] ||
      asArray(heroStats).find((entry) => Number(entry.hero_id) === numericHeroId) ||
      null
    : null;

  useEffect(() => {
    if (rawTab === activeTab && rawEloFilter === eloFilter) return;
    const normalizedParams = new URLSearchParams(searchParams);
    if (activeTab === "overview") normalizedParams.delete("tab");
    else normalizedParams.set("tab", activeTab);
    if (eloFilter === "all") normalizedParams.delete("elo");
    else normalizedParams.set("elo", eloFilter);
    setSearchParams(normalizedParams, { replace: true });
  }, [activeTab, eloFilter, rawEloFilter, rawTab, searchParams, setSearchParams]);

  // Eager: counters, killDeathStats, patchesBigDays
  const fetchCounters = useCallback(
    (opts) => getHeroCounterStats({ same_lane_filter: false, min_matches: 50, ...eloParams }, opts),
    [eloParams]
  );
  const { data: counters, loading: countersLoading } = useApi(fetchCounters, [fetchCounters, heroId], {
    enabled: isValidHeroId,
  });

  const fetchKillDeathStats = useCallback(
    (opts) => getKillDeathStats({ hero_id: heroId, ...eloParams }, opts),
    [heroId, eloParams]
  );
  const { data: killDeathStats } = useApi(fetchKillDeathStats, [fetchKillDeathStats], {
    enabled: isValidHeroId,
  });

  const { data: patchesBigDays } = useApi(getPatchesBigDays);

  // Lazy: synergies, items, builds, abilities, combos, itemPermutations
  const [synergies, setSynergies] = useState(null);
  const [itemStats, setItemStats] = useState(null);
  const [builds, setBuilds] = useState(null);
  const [abilityOrder, setAbilityOrder] = useState(null);
  const [combStats, setCombStats] = useState(null);
  const [itemPermStats, setItemPermStats] = useState(null);
  const [tabError, setTabError] = useState(null);
  const [tabRetryKey, setTabRetryKey] = useState(0);

  const { execute: fetchSynergies } = useLazyApi(getHeroSynergyStats);
  const { execute: fetchItemStats } = useLazyApi(getItemStats);
  const { execute: fetchBuilds } = useLazyApi(searchBuilds);
  const { execute: fetchAbilityOrder } = useLazyApi(getAbilityOrderStats);
  const { execute: fetchCombStats } = useLazyApi(getHeroCombStats);
  const { execute: fetchItemPermStats } = useLazyApi(getItemPermutationStats);

  const handleTabChange = (newTab) => {
    if (!VALID_HERO_TABS.has(newTab) || newTab === activeTab) return;
    const params = new URLSearchParams(searchParams);
    if (newTab === "overview") params.delete("tab");
    else params.set("tab", newTab);
    if (eloFilter !== "all") params.set("elo", eloFilter);
    setSearchParams(params, { replace: true });
  };

  // Add to recent heroes when loaded
  useEffect(() => {
    if (hero) {
      addRecentHero({ id: hero.id, name: hero.name });
      trackHeroView(hero.id);
      window.dispatchEvent(
        new CustomEvent("app-title-update", {
          detail: t("heroDetail.titlePrefix", { name: hero.name }),
        })
      );
    }
  }, [hero, addRecentHero, trackHeroView, t]);

  // Track builds view when builds tab is active
  useEffect(() => {
    if (activeTab === "builds") {
      trackBuildView();
    }
  }, [activeTab, trackBuildView]);

  // Load only the active expensive tab. URL changes and Elo changes share this single request path.
  useEffect(() => {
    if (
      !isValidHeroId ||
      activeTab === "overview" ||
      activeTab === "counters" ||
      activeTab === "killdeath"
    ) {
      return;
    }
    let cancelled = false;
    const reloadActiveTab = async () => {
      setTabLoading(true);
      setTabError(null);
      try {
        if (activeTab === "synergies") {
          const [resS, resC] = await Promise.all([
            fetchSynergies({ same_lane_filter: false, min_matches: 50, ...eloParams }),
            fetchCombStats({
              include_hero_ids: heroId,
              comb_size: 2,
              min_matches: 30,
              ...eloParams,
            }),
          ]);
          if (!cancelled) {
            setSynergies(asArray(resS));
            setCombStats(asArray(resC));
          }
        } else if (activeTab === "items") {
          const [resI, resP] = await Promise.all([
            fetchItemStats({ hero_ids: heroId, min_matches: 50, ...eloParams }),
            fetchItemPermStats({ hero_id: heroId, comb_size: 2, min_matches: 20, ...eloParams }),
          ]);
          if (!cancelled) {
            setItemStats(asArray(resI));
            setItemPermStats(asArray(resP));
          }
        } else if (activeTab === "builds") {
          const res = await fetchBuilds({ hero_id: heroId, limit: 10, ...eloParams });
          if (!cancelled) setBuilds(asArray(res));
        } else if (activeTab === "abilities") {
          const res = await fetchAbilityOrder(heroId, { min_matches: 50, ...eloParams });
          if (!cancelled) setAbilityOrder(asArray(res));
        }
      } catch (requestError) {
        if (!cancelled) {
          setTabError(requestError?.message || t("heroDetail.tabError"));
        }
      } finally {
        if (!cancelled) setTabLoading(false);
      }
    };
    reloadActiveTab();
    return () => {
      cancelled = true;
    };
  }, [
    eloFilter,
    heroId,
    activeTab,
    eloParams,
    fetchSynergies,
    fetchCombStats,
    fetchItemStats,
    fetchItemPermStats,
    fetchBuilds,
    fetchAbilityOrder,
    isValidHeroId,
    tabRetryKey,
    t,
  ]);

  // Fetch historical win rate data from API
  const fetchWinRateHistory = useCallback(
    (opts) => getHeroWinRateHistory(heroId, { params: eloParams, ...opts }),
    [heroId, eloParams]
  );
  const {
    data: winRateHistory,
    loading: historyLoading,
    error: historyError,
  } = useApi(fetchWinRateHistory, [fetchWinRateHistory], { enabled: isValidHeroId });

  const allHeroesSorted = useMemo(() => {
    const heroList =
      Array.isArray(heroesList) && heroesList.length > 0
        ? heroesList
        : asArray(heroes).filter((h) => h?.name && h?.id != null);
    return [...heroList].sort((a, b) => String(a.name).localeCompare(String(b.name), "es"));
  }, [heroes, heroesList]);

  const adjacentHeroes = useMemo(() => {
    const index = allHeroesSorted.findIndex((h) => Number(h.id) === numericHeroId);
    if (index < 0) return { prev: null, next: null };
    return {
      prev: index > 0 ? allHeroesSorted[index - 1] : null,
      next: index < allHeroesSorted.length - 1 ? allHeroesSorted[index + 1] : null,
    };
  }, [allHeroesSorted, numericHeroId]);

  const filteredHeroes = useMemo(() => {
    const others = allHeroesSorted.filter((h) => h.id !== numericHeroId);
    if (!compareSearch.trim()) return others;
    return fuzzySearch(compareSearch, others, (h) => h.name);
  }, [allHeroesSorted, compareSearch, numericHeroId]);

  // Keyboard: ← / → to jump between heroes (when not typing)
  useEffect(() => {
    if (!isValidHeroId) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape" && compareModalOpen) {
        event.preventDefault();
        setCompareModalOpen(false);
        return;
      }
      const tag = event.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || event.target?.isContentEditable) {
        return;
      }
      if (event.key === "ArrowLeft" && adjacentHeroes.prev) {
        event.preventDefault();
        navigate(`/heroes/${adjacentHeroes.prev.id}${window.location.search}`);
      } else if (event.key === "ArrowRight" && adjacentHeroes.next) {
        event.preventDefault();
        navigate(`/heroes/${adjacentHeroes.next.id}${window.location.search}`);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [adjacentHeroes, compareModalOpen, isValidHeroId, navigate]);

  const sortedCombos = useMemo(() => {
    if (!combStats) return [];
    const list = asArray(combStats);
    return [...list]
      .filter(
        (c) =>
          getMatchCount(c) >= 10 &&
          c.hero_ids?.length === 2 &&
          c.hero_ids.some((id) => Number(id) === numericHeroId)
      )
      .sort((a, b) => (getRecordWinRate(b) || 0) - (getRecordWinRate(a) || 0))
      .slice(0, 10);
  }, [combStats, numericHeroId]);

  const sortedItemPerms = useMemo(() => {
    if (!itemPermStats) return [];
    const list = asArray(itemPermStats);
    return [...list]
      .filter((p) => getMatchCount(p) >= 5 && p.item_ids?.length === 2)
      .sort((a, b) => (getRecordWinRate(b) || 0) - (getRecordWinRate(a) || 0))
      .slice(0, 10);
  }, [itemPermStats]);

  if (!isValidHeroId) {
    return (
      <div className="page-content animate-in">
        <Breadcrumb items={[{ label: t("nav.heroes"), to: "/heroes" }, { label: t("heroDetail.invalidId") }]} />
        <div className="empty-state" role="alert">
          <span className="empty-icon" aria-hidden="true">🔍</span>
          <h1>{t("heroDetail.invalidTitle")}</h1>
          <p>{t("heroDetail.invalidBody")}</p>
          <button className="btn btn-primary" type="button" onClick={() => navigate("/heroes")}>
            {t("heroDetail.back")}
          </button>
        </div>
      </div>
    );
  }
  if (heroesLoading && !hero) return <PageLoader />;
  if (heroesError && !hero) {
    return (
      <div className="page-content animate-in">
        <ErrorMessage error={heroesError} onRetry={refetchHeroes} />
      </div>
    );
  }
  if (!hero) {
    return (
      <div className="page-content animate-in">
        <Breadcrumb items={[{ label: t("nav.heroes"), to: "/heroes" }, { label: t("heroDetail.missing") }]} />
        <div className="empty-state" role="alert">
          <span className="empty-icon" aria-hidden="true">🔍</span>
          <h1>{t("heroDetail.missingTitle")}</h1>
          <p>{t("heroDetail.missingBody")}</p>
          <button className="btn btn-primary" type="button" onClick={() => navigate("/heroes")}>
            {t("heroDetail.back")}
          </button>
        </div>
      </div>
    );
  }

  const heroImageUrl = getHeroImageUrl(hero);
  const matches = Number(stats?.matches) || 0;
  const hasMatches = matches > 0;
  const winRate = hasMatches ? ((Number(stats.wins) || 0) / matches) * 100 : 0;
  const tier = analyzeWinRate(winRate);
  const avgKills = hasMatches ? ((Number(stats.total_kills) || 0) / matches).toFixed(1) : "—";
  const avgDeaths = hasMatches ? ((Number(stats.total_deaths) || 0) / matches).toFixed(1) : "—";
  const avgAssists = hasMatches ? ((Number(stats.total_assists) || 0) / matches).toFixed(1) : "—";
  const avgNetWorth = hasMatches
    ? formatNumber(Math.round((Number(stats.total_net_worth) || 0) / matches))
    : t("common.notAvailable");
  const avgDamage = hasMatches ? Math.round((Number(stats.total_player_damage) || 0) / matches) : 0;
  const avgLastHits = hasMatches ? Math.round((Number(stats.total_last_hits) || 0) / matches) : 0;
  const shotsHit = Number(stats?.total_shots_hit) || 0;
  const shotsMissed = Number(stats?.total_shots_missed) || 0;
  const totalShots = shotsHit + shotsMissed;
  const accuracy = totalShots > 0 ? Math.round((shotsHit / totalShots) * 100) : 0;
  const totalHeroMatches = asArray(heroStats).reduce(
    (sum, entry) => sum + (Number(entry.matches) || 0),
    0
  );
  const approxTotalGames = totalHeroMatches / 12;
  const pickRate =
    stats && approxTotalGames > 0 ? (Number(stats.matches) / approxTotalGames) * 100 : null;
  const heroRole = getHeroRole(hero.name);
  const roleLabel = getHeroRoleLabel(heroRole);

  // Filter counters for this hero
  const heroCounters = asArray(counters).filter((c) => Number(c.hero_id) === numericHeroId);
  const heroSynergies = asArray(synergies).filter(
    (c) => Number(c.hero_id1) === numericHeroId || Number(c.hero_id2) === numericHeroId
  );

  // Sort counters by win rate
  const sortedCounters = [...heroCounters].sort(
    (a, b) => (getRecordWinRate(a) || 0) - (getRecordWinRate(b) || 0)
  );
  const hardCounters = sortedCounters.slice(0, 8);
  const easyMatchups = [...sortedCounters].reverse().slice(0, 8);
  const hardestCounter = hardCounters[0];
  const bestMatchup = easyMatchups[0];
  const hardestCounterHero = hardestCounter ? heroMap[hardestCounter.enemy_hero_id] : null;
  const bestMatchupHero = bestMatchup ? heroMap[bestMatchup.enemy_hero_id] : null;
  const hardestCounterWinRate = hardestCounter ? getRecordWinRate(hardestCounter) : null;
  const bestMatchupWinRate = bestMatchup ? getRecordWinRate(bestMatchup) : null;
  const matchupSpread =
    Number.isFinite(bestMatchupWinRate) && Number.isFinite(hardestCounterWinRate)
      ? bestMatchupWinRate - hardestCounterWinRate
      : null;
  const tacticalNotes = [
    {
      label: t("common.role"),
      value: roleLabel,
      tone: "cyan",
      detail:
        heroRole === "carries"
          ? t("heroDetail.scalesFarm")
          : heroRole === "tanks"
            ? t("heroDetail.absorb")
            : heroRole === "supports"
              ? t("heroDetail.enablesAllies")
              : heroRole === "assassins"
                ? t("heroDetail.punishes")
                : t("heroDetail.adapts"),
    },
    {
      label: t("heroDetail.tempo"),
      value: winRate >= 52 ? t("heroDetail.metaFav") : winRate >= 48 ? t("heroDetail.stable") : t("heroDetail.demanding"),
      tone: winRate >= 52 ? "green" : winRate >= 48 ? "amber" : "red",
      detail:
        winRate >= 52
          ? t("heroDetail.draftEarly")
          : winRate >= 48
            ? t("heroDetail.matchupMeta")
            : t("heroDetail.needsDraft"),
    },
    {
      label: t("heroDetail.risk"),
      value: Number(avgDeaths) <= 5 ? t("heroDetail.riskControlled") : Number(avgDeaths) <= 7 ? t("heroDetail.riskMedium") : t("heroDetail.riskHigh"),
      tone: Number(avgDeaths) <= 5 ? "green" : Number(avgDeaths) <= 7 ? "amber" : "red",
      detail:
        Number(avgDeaths) <= 5
          ? t("heroDetail.roomObjectives")
          : Number(avgDeaths) <= 7
            ? t("heroDetail.avoidChase")
            : t("heroDetail.punish"),
    },
  ];

  // Sort synergies by win rate
  const sortedSynergies = [...heroSynergies]
    .filter((s) => getMatchCount(s) >= 50)
    .sort((a, b) => (getRecordWinRate(b) || 0) - (getRecordWinRate(a) || 0))
    .slice(0, 10);

  // Sort items by win rate
  const sortedItems = asArray(itemStats)
    .filter((i) => getMatchCount(i) >= 100)
    .sort((a, b) => (getRecordWinRate(b) || 0) - (getRecordWinRate(a) || 0))
    .slice(0, 15);

  const bestAbilityOrder = analyzeBestAbilityOrder(abilityOrder);

  const handleCopyLink = async () => {
    try {
      const url = window.location.href;
      await navigator.clipboard.writeText(url);
      success(t("heroDetail.copied"));
    } catch {
      error(t("heroDetail.copyFail"));
    }
  };

  const handleCompareClick = () => {
    setCompareModalOpen(true);
  };

  const handleCompareSelect = (compareHeroId) => {
    if (compareHeroId === parseInt(heroId)) {
      error(t("compare.self"));
      return;
    }
    navigate(`/compare?heroes=${heroId},${compareHeroId}`);
  };

  return (
    <div className="page-content animate-in">
      {/* Hero Header */}
      <Breadcrumb items={[{ label: t("nav.heroes"), to: "/heroes" }, { label: hero.name }]} />
      <div
        className="hero-detail-header"
        style={{ "--hero-detail-bg": heroImageUrl ? `url(${heroImageUrl})` : "none" }}
      >
        <div className="hero-detail-actions">
          <div className="hero-detail-nav">
            <button className="btn btn-ghost" type="button" onClick={() => navigate("/heroes")}>
              {t("heroDetail.backShort")}
            </button>
            <div className="hero-adjacent-nav" role="navigation" aria-label={t("heroDetail.adjacent")}>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={!adjacentHeroes.prev}
                onClick={() =>
                  adjacentHeroes.prev &&
                  navigate(`/heroes/${adjacentHeroes.prev.id}${window.location.search}`)
                }
                title={
                  adjacentHeroes.prev
                    ? t("heroDetail.prevNamed", { name: adjacentHeroes.prev.name })
                    : t("heroDetail.noPrev")
                }
                aria-label={
                  adjacentHeroes.prev
                    ? t("heroDetail.goTo", { name: adjacentHeroes.prev.name })
                    : t("heroDetail.noPrev")
                }
              >
                ‹ {adjacentHeroes.prev?.name || t("common.notAvailable")}
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={!adjacentHeroes.next}
                onClick={() =>
                  adjacentHeroes.next &&
                  navigate(`/heroes/${adjacentHeroes.next.id}${window.location.search}`)
                }
                title={
                  adjacentHeroes.next
                    ? t("heroDetail.nextNamed", { name: adjacentHeroes.next.name })
                    : t("heroDetail.noNext")
                }
                aria-label={
                  adjacentHeroes.next
                    ? t("heroDetail.goTo", { name: adjacentHeroes.next.name })
                    : t("heroDetail.noNext")
                }
              >
                {adjacentHeroes.next?.name || t("common.notAvailable")} ›
              </button>
            </div>
          </div>
          <div className="hero-detail-action-buttons">
            <select
              value={eloFilter}
              onChange={(e) => handleEloChange(e.target.value)}
              className="elo-select"
              aria-label={t("heroDetail.filterElo")}
            >
              <option value="all">{t("heroDetail.eloAll")}</option>
              <option value="high">{t("heroDetail.eloHigh")}</option>
              <option value="medium">{t("heroDetail.eloMedium")}</option>
              <option value="low">{t("heroDetail.eloLow")}</option>
            </select>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={handleCompareClick}
              title={t("heroDetail.compare")}
            >
              {t("heroDetail.compareBtn")}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={handleCopyLink}
              title={t("heroDetail.copyLink")}
            >
              {t("heroDetail.copyLinkBtn")}
            </button>
          </div>
        </div>
        <div className="hero-detail-banner">
          <div className="hero-detail-portrait">
            <ImageWithFallback
              src={heroImageUrl}
              alt={hero.name}
              fallbackIcon="⚔️"
              loading="eager"
            />
          </div>
          <div className="hero-detail-info">
            <div className="hero-detail-title">
              <div>
                <span className="hero-detail-eyebrow">{roleLabel}</span>
                <h1>{hero.name}</h1>
              </div>
              <div className="hero-tier-badge" style={{ background: tier.color, color: "#0a0a0f" }}>
                {tier.label}
              </div>
            </div>
            <p className="hero-tier-desc">{tier.description}</p>
            <div className="hero-detail-quick-stats">
              <div className="quick-stat">
                <span className="quick-stat-label">{t("common.winRate")}</span>
                <WinRateIndicator winRate={winRate} size="lg" />
              </div>
              <div className="quick-stat">
                <span className="quick-stat-label">{t("common.kda")}</span>
                <span className="quick-stat-value">
                  {avgKills}/{avgDeaths}/{avgAssists}
                </span>
              </div>
              <div className="quick-stat">
                <span className="quick-stat-label">{t("common.matches")}</span>
                <span className="quick-stat-value">{formatNumber(stats?.matches)}</span>
              </div>
              <div className="quick-stat">
                <span className="quick-stat-label">{t("heroDetail.avgNetWorth")}</span>
                <span className="quick-stat-value">{avgNetWorth}</span>
              </div>
              <div className="quick-stat">
                <span className="quick-stat-label">{t("heroDetail.pickRate")}</span>
                <span className="quick-stat-value">{formatPercent(pickRate)}</span>
              </div>
            </div>
          </div>
          <div className="hero-detail-status-panel">
            <div className="status-panel-row">
              <span>{t("heroDetail.filter")}</span>
              <strong>{eloLabels[eloFilter]}</strong>
            </div>
            <div className="status-panel-row">
              <span>{t("heroDetail.sample")}</span>
              <strong>{formatNumber(stats?.matches)}</strong>
            </div>
            <div className="status-panel-row">
              <span>{t("heroDetail.spread")}</span>
              <strong>{formatPercent(matchupSpread)}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs" role="tablist" aria-label={t("heroDetail.sections")}>
        {heroTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`hero-tab-${tab.id}`}
            aria-selected={activeTab === tab.id}
            aria-controls={`hero-tab-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            className={`tab ${activeTab === tab.id ? "active" : ""}`}
            onClick={() => handleTabChange(tab.id)}
            onKeyDown={(event) => {
              const currentIndex = heroTabs.findIndex((entry) => entry.id === activeTab);
              if (event.key === "ArrowRight") {
                event.preventDefault();
                const next = heroTabs[(currentIndex + 1) % heroTabs.length];
                handleTabChange(next.id);
              } else if (event.key === "ArrowLeft") {
                event.preventDefault();
                const prev = heroTabs[(currentIndex - 1 + heroTabs.length) % heroTabs.length];
                handleTabChange(prev.id);
              } else if (event.key === "Home") {
                event.preventDefault();
                handleTabChange(heroTabs[0].id);
              } else if (event.key === "End") {
                event.preventDefault();
                handleTabChange(heroTabs[heroTabs.length - 1].id);
              }
            }}
            disabled={tabLoading}
            aria-label={t("heroDetail.viewTab", { label: tab.label })}
          >
            {tabLoading && activeTab === tab.id ? (
              <span className="tab-spinner" aria-hidden="true" />
            ) : (
              tab.label
            )}
          </button>
        ))}
      </div>

      {tabError && (
        <div className="hero-tab-error" role="alert">
          <span>{tabError}</span>
          <button
            className="btn btn-ghost btn-sm"
            type="button"
            onClick={() => setTabRetryKey((value) => value + 1)}
          >
            {t("common.retry")}
          </button>
        </div>
      )}

      {/* Tab Content */}
      {activeTab === "overview" && (
        <div
          className="hero-tab-content"
          role="tabpanel"
          id={`hero-tab-panel-overview`}
          aria-labelledby="hero-tab-overview"
        >
          <div className="hero-playbook">
            <div className="hero-playbook-main">
              <span className="section-kicker">{t("heroDetail.quickRead")}</span>
              <h2>{t("heroDetail.planWith", { name: hero.name })}</h2>
              <div className="tactical-note-grid">
                {tacticalNotes.map((note) => (
                  <div key={note.label} className={`tactical-note tactical-note-${note.tone}`}>
                    <span>{note.label}</span>
                    <strong>{note.value}</strong>
                    <p>{note.detail}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="matchup-summary-grid">
              <button
                className="matchup-summary matchup-summary-danger"
                onClick={() =>
                  hardestCounter?.enemy_hero_id &&
                  navigate(`/heroes/${hardestCounter.enemy_hero_id}`)
                }
                disabled={!hardestCounter}
              >
                <span className="matchup-summary-label">{t("heroDetail.avoidDraft")}</span>
                <div className="matchup-summary-content">
                  {hardestCounterHero && (
                    <ImageWithFallback
                      src={getHeroIconUrl(hardestCounterHero)}
                      alt={hardestCounterHero.name}
                      fallbackIcon="⚔️"
                      className="matchup-summary-img"
                    />
                  )}
                  <div>
                    <span className="matchup-summary-hero">
                      {hardestCounterHero?.name || t("heroDetail.noData")}
                    </span>
                    <span className="matchup-summary-value">
                      {formatPercent(hardestCounterWinRate)} WR
                    </span>
                  </div>
                </div>
              </button>
              <button
                className="matchup-summary matchup-summary-good"
                onClick={() =>
                  bestMatchup?.enemy_hero_id && navigate(`/heroes/${bestMatchup.enemy_hero_id}`)
                }
                disabled={!bestMatchup}
              >
                <span className="matchup-summary-label">{t("heroDetail.seekDuel")}</span>
                <div className="matchup-summary-content">
                  {bestMatchupHero && (
                    <ImageWithFallback
                      src={getHeroIconUrl(bestMatchupHero)}
                      alt={bestMatchupHero.name}
                      fallbackIcon="⚔️"
                      className="matchup-summary-img"
                    />
                  )}
                  <div>
                    <span className="matchup-summary-hero">
                      {bestMatchupHero?.name || t("heroDetail.noData")}
                    </span>
                    <span className="matchup-summary-value">
                      {formatPercent(bestMatchupWinRate)} WR
                    </span>
                  </div>
                </div>
              </button>
            </div>
          </div>
          <div className="hero-overview-grid">
            <div className="glass-card">
              <h3>{t("heroDetail.keyStats")}</h3>
              <div className="stats-detail-list">
                <StatBar
                  label={t("common.winRate")}
                  value={winRate}
                  maxValue={100}
                  color={winRate >= 50 ? "green" : "red"}
                  suffix="%"
                  tooltip={t("heroDetail.wrTooltip")}
                />
                <StatBar
                  label={t("heroDetail.avgDamage")}
                  value={avgDamage}
                  maxValue={80000}
                  color="amber"
                  suffix=""
                  tooltip={t("heroDetail.dmgTooltip")}
                />
                <StatBar
                  label={t("heroDetail.lastHits")}
                  value={avgLastHits}
                  maxValue={300}
                  color="cyan"
                  suffix=""
                  tooltip={t("heroDetail.lhTooltip")}
                />
                <StatBar
                  label={t("heroDetail.accuracy")}
                  value={accuracy}
                  maxValue={100}
                  color="amber"
                  suffix="%"
                  tooltip={t("heroDetail.accTooltip")}
                />
              </div>
            </div>
            <div className="glass-card">
              <div className="hero-card-heading">
                <h3>{t("heroDetail.wrEvolution")}</h3>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => setShowWinRateChart(!showWinRateChart)}
                  title={showWinRateChart ? t("heroDetail.hideChart") : t("heroDetail.showChart")}
                >
                  {showWinRateChart ? "🔽" : "🔼"}
                </button>
              </div>
              {showWinRateChart && (
                <div className="win-rate-chart-container">
                  {historyLoading ? (
                    <div className="chart-placeholder">
                      <LoadingSpinner size={24} text={t("heroDetail.loadingHistory")} />
                    </div>
                  ) : historyError ? (
                    <div className="chart-placeholder">
                      <p style={{ color: "var(--accent-red)" }}>{t("heroDetail.historyFail")}</p>
                    </div>
                  ) : winRateHistory && winRateHistory.length > 0 ? (
                    <>
                      <WinRateChart data={winRateHistory} patchesBigDays={patchesBigDays} />
                      <div className="chart-legend">
                        <span>{t("heroDetail.last30")}</span>
                        <span className="chart-current">
                          {t("heroDetail.currentWr", { pct: formatPercent(winRate) })}
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="chart-placeholder">
                      <p>{t("heroDetail.noHistory")}</p>
                    </div>
                  )}
                </div>
              )}
              {!showWinRateChart && (
                <div className="chart-placeholder">
                  <p>{t("heroDetail.chartReady")}</p>
                </div>
              )}
            </div>
            <div className="glass-card">
              <h3>{t("heroDetail.coachingNotes")}</h3>
              <div className="coaching-tips-list">
                {generateCounterTips(hero.name, heroCounters, heroMap)
                  .slice(0, 4)
                  .map((tip, i) => (
                    <div key={i} className={`coaching-tip coaching-tip-${tip.type}`}>
                      <span>{tip.icon}</span>
                      <p>{tip.text}</p>
                    </div>
                  ))}
                {heroCounters.length === 0 && (
                  <p style={{ color: "var(--text-muted)" }}>
                    {countersLoading
                      ? t("heroDetail.loadingMatchups")
                      : t("heroDetail.noMatchups")}
                  </p>
                )}
              </div>
            </div>
            <div className="glass-card">
              <h3>{t("heroDetail.perfProfile")}</h3>
              <div className="performance-grid">
                <div>
                  <span>{t("heroDetail.damage")}</span>
                  <strong>{formatCompactNumber(avgDamage)}</strong>
                </div>
                <div>
                  <span>{t("heroDetail.farm")}</span>
                  <strong>{formatCompactNumber(avgLastHits)}</strong>
                </div>
                <div>
                  <span>{t("heroDetail.accuracy")}</span>
                  <strong>{accuracy}%</strong>
                </div>
                <div>
                  <span>{t("common.kda")}</span>
                  <strong>
                    {avgKills}/{avgDeaths}/{avgAssists}
                  </strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "counters" && (
        <div
          className="hero-tab-content"
          role="tabpanel"
          id="hero-tab-panel-counters"
          aria-labelledby="hero-tab-counters"
        >
          <div className="counters-grid">
            <div className="glass-card">
              <h3>{t("heroDetail.worstMatchups")}</h3>
              <div className="matchup-list">
                {hardCounters.map((c, i) => {
                  const wr = getRecordWinRate(c);
                  const enemyHero = heroMap[c.enemy_hero_id];
                  return (
                    <div
                      key={i}
                      className="matchup-row"
                      onClick={() => navigate(`/heroes/${c.enemy_hero_id}`)}
                    >
                      <ImageWithFallback
                        src={getHeroIconUrl(enemyHero)}
                        alt={enemyHero?.name}
                        fallbackIcon="⚔️"
                        className="matchup-row-img"
                      />
                      <span className="matchup-name">
                        {enemyHero?.name || t("common.unknownHero", { id: c.enemy_hero_id })}
                      </span>
                      <StatBar
                        value={wr || 0}
                        maxValue={100}
                        color="red"
                        suffix="%"
                        showValue={true}
                      />
                      <span className="matchup-games">
                        {t("heroDetail.matchesCount", { count: formatNumber(getMatchCount(c)) })}
                      </span>
                    </div>
                  );
                })}
                {hardCounters.length === 0 && (
                  <p style={{ color: "var(--text-muted)" }}>
                    {countersLoading
                      ? t("heroDetail.loadingCounters")
                      : t("heroDetail.noCounters")}
                  </p>
                )}
              </div>
            </div>
            <div className="glass-card">
              <h3>{t("heroDetail.bestMatchups")}</h3>
              <div className="matchup-list">
                {easyMatchups.map((c, i) => {
                  const wr = getRecordWinRate(c);
                  const enemyHero = heroMap[c.enemy_hero_id];
                  return (
                    <div
                      key={i}
                      className="matchup-row"
                      onClick={() => navigate(`/heroes/${c.enemy_hero_id}`)}
                    >
                      <ImageWithFallback
                        src={getHeroIconUrl(enemyHero)}
                        alt={enemyHero?.name}
                        fallbackIcon="⚔️"
                        className="matchup-row-img"
                      />
                      <span className="matchup-name">
                        {enemyHero?.name || t("common.unknownHero", { id: c.enemy_hero_id })}
                      </span>
                      <StatBar
                        value={wr || 0}
                        maxValue={100}
                        color="green"
                        suffix="%"
                        showValue={true}
                      />
                      <span className="matchup-games">
                        {t("heroDetail.matchesCount", { count: formatNumber(getMatchCount(c)) })}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "synergies" && (
        <div
          className="hero-tab-content"
          role="tabpanel"
          id="hero-tab-panel-synergies"
          aria-labelledby="hero-tab-synergies"
        >
          <div className="counters-grid">
            <div className="glass-card">
              <h3>{t("heroDetail.soloSynergies")}</h3>
              <p style={{ marginBottom: "var(--space-md)", fontSize: "0.85rem" }}>
                {t("heroDetail.synergyIntro")}
              </p>
              <div className="matchup-list">
                {sortedSynergies.map((s, i) => {
                  const wr = getRecordWinRate(s);
                  const partnerId = Number(s.hero_id1) === numericHeroId ? s.hero_id2 : s.hero_id1;
                  const partner = heroMap[partnerId];
                  return (
                    <div
                      key={i}
                      className="matchup-row"
                      onClick={() => navigate(`/heroes/${partnerId}`)}
                    >
                      <ImageWithFallback
                        src={getHeroIconUrl(partner)}
                        alt={partner?.name}
                        fallbackIcon="🛡️"
                        className="matchup-row-img"
                      />
                      <span className="matchup-name">
                        {partner?.name || t("common.unknownHero", { id: partnerId })}
                      </span>
                      <StatBar
                        value={wr || 0}
                        maxValue={100}
                        color="cyan"
                        suffix="%"
                        showValue={true}
                      />
                      <span className="matchup-games">
                        {t("heroDetail.matchesCount", { count: formatNumber(getMatchCount(s)) })}
                      </span>
                    </div>
                  );
                })}
                {sortedSynergies.length === 0 && (
                  <p style={{ color: "var(--text-muted)" }}>
                    {tabLoading || synergies == null
                      ? t("heroDetail.loadingSynergies")
                      : t("heroDetail.noSynergies")}
                  </p>
                )}
              </div>
            </div>

            <div className="glass-card">
              <h3>{t("heroDetail.lethalDuos")}</h3>
              <p style={{ marginBottom: "var(--space-md)", fontSize: "0.85rem" }}>
                {t("heroDetail.lethalDuosBody")}
              </p>
              <div className="matchup-list">
                {sortedCombos.map((c, i) => {
                  const wr = getRecordWinRate(c);
                  const partnerId = c.hero_ids.map(Number).find((id) => id !== numericHeroId);
                  const partner = heroMap[partnerId];
                  return (
                    <div
                      key={i}
                      className="matchup-row"
                      onClick={() => partnerId && navigate(`/heroes/${partnerId}`)}
                    >
                      <div className="overlapping-duo">
                        <ImageWithFallback
                          src={getHeroIconUrl(hero)}
                          alt={hero.name}
                          fallbackIcon="⚔️"
                          className="overlapping-avatar base-avatar"
                        />
                        <ImageWithFallback
                          src={getHeroIconUrl(partner)}
                          alt={partner?.name}
                          fallbackIcon="🛡️"
                          className="overlapping-avatar partner-avatar"
                        />
                      </div>
                      <span className="matchup-name">
                        {hero.name} + {partner?.name || t("common.unknownHero", { id: partnerId })}
                      </span>
                      <StatBar
                        value={wr || 0}
                        maxValue={100}
                        color="amber"
                        suffix="%"
                        showValue={true}
                      />
                      <span className="matchup-games">
                        {t("heroDetail.matchesCount", { count: formatNumber(getMatchCount(c)) })}
                      </span>
                    </div>
                  );
                })}
                {combStats && sortedCombos.length === 0 && (
                  <p style={{ color: "var(--text-muted)" }}>
                    {t("heroDetail.noComboData")}
                  </p>
                )}
                {!combStats && (
                  <p style={{ color: "var(--text-muted)" }}>
                    {tabLoading ? t("heroDetail.loadingCombos") : t("heroDetail.noCombos")}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "items" && (
        <div
          className="hero-tab-content"
          role="tabpanel"
          id="hero-tab-panel-items"
          aria-labelledby="hero-tab-items"
        >
          <div className="counters-grid">
            <div className="glass-card">
              <h3>{t("heroDetail.bestItems")}</h3>
              <p style={{ marginBottom: "var(--space-md)", fontSize: "0.85rem" }}>
                {t("heroDetail.bestItemsBody")}
              </p>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>{t("common.item")}</th>
                    <th>{t("common.winRate")}</th>
                    <th>{t("common.matches")}</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedItems.map((item, i) => {
                    const wr = getRecordWinRate(item);
                    const itemInfo = itemMap[item.item_id];
                    return (
                      <tr key={i}>
                        <td style={{ color: "var(--text-muted)" }}>#{i + 1}</td>
                        <td style={{ fontWeight: 500 }}>
                          <div className="item-cell-content">
                            <ImageWithFallback
                              src={getItemImageUrl(itemInfo)}
                              alt={itemInfo?.name}
                              fallbackIcon="🔮"
                              className="item-table-icon"
                            />
                            <span className={getItemCategory(itemInfo)}>
                              {itemInfo?.name || t("heroDetail.unknownItem", { id: item.item_id })}
                            </span>
                          </div>
                        </td>
                        <td>
                          <WinRateIndicator winRate={wr || 0} size="sm" />
                        </td>
                        <td style={{ color: "var(--text-muted)" }}>
                          {formatNumber(getMatchCount(item))}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {sortedItems.length === 0 && (
                <p style={{ color: "var(--text-muted)", padding: "20px" }}>
                  {tabLoading || itemStats == null
                    ? t("heroDetail.loadingItems")
                    : t("heroDetail.noItems")}
                </p>
              )}
            </div>

            <div className="glass-card">
              <h3>{t("heroDetail.crossSynergy")}</h3>
              <p style={{ marginBottom: "var(--space-md)", fontSize: "0.85rem" }}>
                {t("heroDetail.crossSynergyBody")}
              </p>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>{t("heroDetail.itemCombo")}</th>
                    <th>{t("common.winRate")}</th>
                    <th>{t("common.matches")}</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedItemPerms.map((perm, i) => {
                    const wr = getRecordWinRate(perm);
                    const id1 = perm.item_ids[0];
                    const id2 = perm.item_ids[1];
                    const item1 = itemMap[id1];
                    const item2 = itemMap[id2];
                    return (
                      <tr key={i}>
                        <td style={{ color: "var(--text-muted)" }}>#{i + 1}</td>
                        <td style={{ fontWeight: 500 }}>
                          <div className="item-combo-cell">
                            <div className="item-icon-pair">
                              <ImageWithFallback
                                src={getItemImageUrl(item1)}
                                alt={item1?.name}
                                fallbackIcon="🔮"
                                className="item-table-icon"
                              />
                              <span className="item-plus">+</span>
                              <ImageWithFallback
                                src={getItemImageUrl(item2)}
                                alt={item2?.name}
                                fallbackIcon="🔮"
                                className="item-table-icon"
                              />
                            </div>
                            <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                              <span className={getItemCategory(item1)}>
                                {item1?.name || t("heroDetail.unknownItem", { id: id1 })}
                              </span>
                              <span className={getItemCategory(item2)}>
                                {item2?.name || t("heroDetail.unknownItem", { id: id2 })}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td>
                          <WinRateIndicator winRate={wr || 0} size="sm" />
                        </td>
                        <td style={{ color: "var(--text-muted)" }}>
                          {formatNumber(getMatchCount(perm))}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {itemPermStats && sortedItemPerms.length === 0 && (
                <p style={{ color: "var(--text-muted)", padding: "20px" }}>
                  {t("heroDetail.noItemCombos")}
                </p>
              )}
              {!itemPermStats && (
                <p style={{ color: "var(--text-muted)", padding: "20px" }}>
                  {tabLoading
                    ? t("heroDetail.loadingCross")
                    : t("heroDetail.noItemCombos")}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === "abilities" && (
        <div
          className="hero-tab-content"
          role="tabpanel"
          id="hero-tab-panel-abilities"
          aria-labelledby="hero-tab-abilities"
        >
          <div className="glass-card">
            <h3>{t("heroDetail.abilityOrder")}</h3>
            <p style={{ marginBottom: "var(--space-md)", fontSize: "0.85rem" }}>
              {t("heroDetail.abilityOrderBody")}
            </p>
            {bestAbilityOrder ? (
              <div className="ability-order-section">
                <div className="ability-order-result">
                  <div className="ability-order-label">{t("heroDetail.bestOrder")}</div>
                  <div className="ability-order-sequence">
                    {bestAbilityOrder.order.map((abilityId, i) => {
                      const abilityInfo = resolveAbility(hero, itemMap, abilityId);
                      return (
                        <div key={i} className="ability-order-step">
                          <span className="ability-order-level">
                            {t("heroDetail.levelN", { n: i + 1 })}
                          </span>
                          <ImageWithFallback
                            src={abilityInfo?.icon_url || getHeroIconUrl(hero)}
                            alt={abilityInfo?.name || t("heroDetail.unknownAbility", { id: abilityId })}
                            fallbackIcon="🔮"
                            className="ability-order-icon"
                          />
                          <span className="ability-order-name">
                            {abilityInfo?.name || t("heroDetail.abilityN", { id: abilityId })}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  <div className="ability-order-stats">
                    <span className="ability-wr">
                      <WinRateIndicator winRate={parseFloat(bestAbilityOrder.winRate)} size="md" />
                    </span>
                    <span
                      className="ability-matches"
                      style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}
                    >
                      {t("heroDetail.matchesCount", {
                        count: formatNumber(bestAbilityOrder.matches),
                      })}
                    </span>
                  </div>
                </div>
              </div>
            ) : abilityOrder && abilityOrder.length > 0 ? (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>{t("heroDetail.abilityOrder")}</th>
                    <th>{t("common.winRate")}</th>
                    <th>{t("common.matches")}</th>
                  </tr>
                </thead>
                <tbody>
                  {abilityOrder.slice(0, 10).map((entry, i) => {
                    const wr = ((entry.wins / entry.matches) * 100).toFixed(1);
                    return (
                      <tr key={i}>
                        <td style={{ color: "var(--text-muted)" }}>#{i + 1}</td>
                        <td>
                          <div className="ability-order-list">
                            {entry.abilities.map((abilityId, j) => {
                              const abilityInfo = resolveAbility(hero, itemMap, abilityId);
                              return (
                                <span key={j} className="ability-badge-premium">
                                  <ImageWithFallback
                                    src={abilityInfo?.icon_url || getHeroIconUrl(hero)}
                                    alt={abilityInfo?.name}
                                    fallbackIcon="🔮"
                                    className="ability-badge-icon"
                                  />
                                  <span className="ability-badge-text">
                                    {abilityInfo?.name?.split(" ").slice(0, 2).join(" ") ||
                                      `#${abilityId}`}
                                  </span>
                                </span>
                              );
                            })}
                          </div>
                        </td>
                        <td>
                          <WinRateIndicator winRate={parseFloat(wr)} size="sm" />
                        </td>
                        <td style={{ color: "var(--text-muted)" }}>
                          {formatNumber(entry.matches)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <p style={{ color: "var(--text-muted)", padding: "20px" }}>
                {tabLoading || abilityOrder == null
                  ? t("heroDetail.loadingAbility")
                  : t("heroDetail.noAbilityOrder")}
              </p>
            )}
          </div>
        </div>
      )}

      {activeTab === "builds" && (
        <div
          className="hero-tab-content"
          role="tabpanel"
          id="hero-tab-panel-builds"
          aria-labelledby="hero-tab-builds"
        >
          <div className="glass-card">
            <h3>{t("heroDetail.popularBuilds")}</h3>
            <p style={{ marginBottom: "var(--space-md)", fontSize: "0.85rem" }}>
              {t("heroDetail.popularBuildsBody")}
            </p>
            <div className="builds-list">
              {asArray(builds).length > 0 ? (
                asArray(builds).map((build, i) => {
                  const buildItems = getBuildItems(build, itemMap);
                  return (
                    <div key={i} className="build-card">
                      <div className="build-header">
                        <h4>{build.hero_build?.name || t("heroDetail.unnamedBuild")}</h4>
                        <div className="build-meta">
                          {build.num_favorites > 0 && (
                            <span className="badge badge-weapon">⭐ {build.num_favorites}</span>
                          )}
                          {build.num_weekly_favorites > 0 && (
                            <span className="badge badge-spirit">
                              🔥 {t("heroDetail.weeklyFav", { count: formatNumber(build.num_weekly_favorites) })}
                            </span>
                          )}
                        </div>
                      </div>
                      {build.hero_build?.description && (
                        <p className="build-desc">{build.hero_build.description}</p>
                      )}
                      {buildItems.length > 0 && (
                        <div className="build-items-grid">
                          {buildItems.map((slotItem, j) => {
                            const cat = getItemCategory(slotItem);
                            return (
                              <div key={j} className="build-item" title={slotItem.name}>
                                <img
                                  src={getItemImageUrl(slotItem)}
                                  alt={slotItem.name}
                                  className="build-item-icon"
                                  loading="lazy"
                                  onError={(e) => {
                                    e.target.style.display = "none";
                                  }}
                                />
                                <span className={`build-item-name ${cat}`}>
                                  {slotItem.name}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })
              ) : (
                <p style={{ color: "var(--text-muted)" }}>
                  {tabLoading || builds == null
                    ? t("heroDetail.loadingBuilds")
                    : t("heroDetail.noPopularBuilds")}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Kill/Death Stats Tab */}
      {activeTab === "killdeath" && !tabLoading && (
        <div
          className="hero-tab-content"
          role="tabpanel"
          id="hero-tab-panel-killdeath"
          aria-labelledby="hero-tab-killdeath"
        >
          <div className="glass-card">
            <h3>{t("heroDetail.kdTitle")}</h3>
            <p style={{ marginBottom: "var(--space-md)", fontSize: "0.85rem" }}>
              {t("heroDetail.kdBody")}
            </p>
            {killDeathStats && killDeathStats.length > 0 ? (
              <div className="kill-death-grid">
                <div className="kd-section">
                  <h4>{t("heroDetail.mostKills")}</h4>
                  <div className="kd-list">
                    {[...killDeathStats]
                      .sort((a, b) => b.kills - a.kills)
                      .slice(0, 10)
                      .map((stat, i) => {
                        const enemyHero = heroMap[stat.enemy_hero_id];
                        return (
                          <div key={i} className="kd-row">
                            <ImageWithFallback
                              src={getHeroIconUrl(enemyHero)}
                              alt={enemyHero?.name}
                              fallbackIcon="🎯"
                              className="kd-hero-img"
                            />
                            <span className="kd-hero-name">
                              {enemyHero?.name || t("common.unknownHero", { id: stat.enemy_hero_id })}
                            </span>
                            <span className="kd-value kills">
                              {t("heroDetail.killsCount", { count: formatNumber(stat.kills) })}
                            </span>
                          </div>
                        );
                      })}
                  </div>
                </div>
                <div className="kd-section">
                  <h4>{t("heroDetail.mostDeaths")}</h4>
                  <div className="kd-list">
                    {[...killDeathStats]
                      .sort((a, b) => b.deaths - a.deaths)
                      .slice(0, 10)
                      .map((stat, i) => {
                        const enemyHero = heroMap[stat.enemy_hero_id];
                        return (
                          <div key={i} className="kd-row">
                            <ImageWithFallback
                              src={getHeroIconUrl(enemyHero)}
                              alt={enemyHero?.name}
                              fallbackIcon="💀"
                              className="kd-hero-img"
                            />
                            <span className="kd-hero-name">
                              {enemyHero?.name || t("common.unknownHero", { id: stat.enemy_hero_id })}
                            </span>
                            <span className="kd-value deaths">
                              {t("heroDetail.deathsCount", { count: formatNumber(stat.deaths) })}
                            </span>
                          </div>
                        );
                      })}
                  </div>
                </div>
                <div className="kd-section">
                  <h4>{t("heroDetail.kdRatio")}</h4>
                  <div className="kd-list">
                    {killDeathStats
                      .filter((s) => s.deaths > 0)
                      .map((s) => ({ ...s, ratio: s.kills / s.deaths }))
                      .sort((a, b) => b.ratio - a.ratio)
                      .slice(0, 10)
                      .map((stat, i) => {
                        const enemyHero = heroMap[stat.enemy_hero_id];
                        return (
                          <div key={i} className="kd-row">
                            <ImageWithFallback
                              src={getHeroIconUrl(enemyHero)}
                              alt={enemyHero?.name}
                              fallbackIcon="📊"
                              className="kd-hero-img"
                            />
                            <span className="kd-hero-name">
                              {enemyHero?.name || t("common.unknownHero", { id: stat.enemy_hero_id })}
                            </span>
                            <span
                              className={`kd-value ${stat.ratio >= 1 ? "positive" : "negative"}`}
                            >
                              {stat.ratio.toFixed(2)} K/D
                            </span>
                          </div>
                        );
                      })}
                  </div>
                </div>
              </div>
            ) : (
              <p style={{ color: "var(--text-muted)" }}>
                {t("heroDetail.noKd")}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Compare Modal */}
      {compareModalTransition.visible && (
        <div
          className={`modal-overlay ${compareModalTransition.animating ? "modal-enter" : "modal-exit"}`}
          onClick={() => setCompareModalOpen(false)}
        >
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
            ref={compareModalRef}
            role="dialog"
            aria-modal="true"
            aria-label={t("heroDetail.compareWith", { name: hero.name })}
          >
            <div className="modal-header">
              <h3>{t("heroDetail.compareWithTitle", { name: hero.name })}</h3>
              <button
                type="button"
                className="modal-close"
                onClick={() => setCompareModalOpen(false)}
                aria-label={t("common.close")}
              >
                ✕
              </button>
            </div>
            <input
              type="search"
              className="input"
              placeholder={t("heroDetail.searchCompare")}
              value={compareSearch}
              onChange={(e) => setCompareSearch(e.target.value)}
              aria-label={t("heroDetail.searchCompareAria")}
              autoFocus
            />
            <div className="compare-modal-list">
              {filteredHeroes.slice(0, 10).map((h) => (
                <button
                  key={h.id}
                  type="button"
                  className="compare-modal-item"
                  onClick={() => handleCompareSelect(h.id)}
                >
                  <ImageWithFallback
                    src={getHeroImageUrl(h)}
                    alt=""
                    className="compare-modal-img"
                    fallbackIcon="⚔️"
                  />
                  <span>{h.name}</span>
                </button>
              ))}
              {filteredHeroes.length === 0 && (
                <p className="compare-modal-empty">{t("heroDetail.noHeroesFound")}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
