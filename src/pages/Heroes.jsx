import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useData } from "../context/DataContext";
import { useFavorites } from "../hooks/useFavorites";
import { useCustomTags } from "../hooks/useCustomTags";
import { useAchievements } from "../hooks/useAchievements";
import { useToast } from "../components/common/Toast";
import useDebounce from "../hooks/useDebounce";
import useModalTransition from "../hooks/useModalTransition";
import useKeyboardShortcuts from "../hooks/useKeyboardShortcuts";
import useExternalSearchParams from "../hooks/useExternalSearchParams";
import HeroCard from "../components/common/HeroCard";
import { HeroCardSkeleton } from "../components/common/LoadingSkeleton";
import ErrorMessage from "../components/common/ErrorMessage";
import Breadcrumb from "../components/common/Breadcrumb";
import Pagination from "../components/common/Pagination";
import Confetti from "../components/common/Confetti";
import { getHeroRole, getHeroRoleLabel, analyzeWinRate } from "../utils/coachingEngine";
import { exportHeroes, exportHeroesJSON } from "../utils/exportData";
import { fuzzySearch } from "../utils/fuzzySearch";
import {
  asArray,
  readStorageJSON,
  readStorageJSONMigrated,
  writeStorageJSON,
} from "../utils/shared";
import VirtualList from "../components/common/VirtualList";
import {
  SwordIcon,
  SearchIcon,
  StarIcon,
  FilterIcon,
  GridIcon,
  RowsIcon,
  DownloadIcon,
  ShareIcon,
  ChevronDownIcon,
  XIcon,
} from "../components/common/Icon";
import { useI18n } from "../i18n/I18nProvider";
import { formatNumber } from "../i18n";
import "./Heroes.css";

const HERO_FILTER_PRESETS_KEY = "deadlockcoach_heroFilterPresets";
const HERO_FILTER_PRESETS_LEGACY_KEY = "heroFilterPresets";
const COMPACT_GAP = 16;

const getCompactCols = (width) => {
  if (width <= 700) return 3;
  if (width <= 1100) return 4;
  return 6;
};

const ROLE_FILTER_VALUES = ["all", "carries", "tanks", "supports", "assassins"];

const readHeroFilterPresets = () =>
  asArray(readStorageJSONMigrated(HERO_FILTER_PRESETS_KEY, HERO_FILTER_PRESETS_LEGACY_KEY, []));

const parsePositivePage = (value) => {
  const page = Number.parseInt(value || "1", 10);
  return Number.isFinite(page) && page > 0 ? page : 1;
};

const getMatches = (stats) => Number(stats?.matches) || 0;
const getWinRate = (stats) => {
  const matches = getMatches(stats);
  return matches > 0 ? ((Number(stats?.wins) || 0) / matches) * 100 : 0;
};

export default function Heroes() {
  const { t } = useI18n();
  const roleFilterOptions = ROLE_FILTER_VALUES.map((value) => ({
    value,
    label:
      value === "all"
        ? t("common.all")
        : t(`roles.${value}`),
  }));
  const navigate = useNavigate();
  const { success, info, error: showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    heroes,
    heroesList: contextHeroesList,
    heroStats,
    statsMap: contextStatsMap,
    heroesLoading,
    statsLoading,
    heroesError,
    statsError,
    refetchHeroes,
    refetchStats,
  } = useData();
  const { isHeroFavorite } = useFavorites();
  const { addTag, removeTag, getItemTags, getAllTags } = useCustomTags();
  const { trackPresetCreated } = useAchievements();
  const [tagModalOpen, setTagModalOpen] = useState(false);
  const [tagModalHeroId, setTagModalHeroId] = useState(null);
  const [newTagName, setNewTagName] = useState("");

  // Read initial state from URL or localStorage
  const getInitialValue = (paramKey, filterKey, defaultValue, isBoolean = false) => {
    const urlVal = searchParams.get(paramKey);
    if (urlVal !== null) {
      if (isBoolean) return urlVal === "true";
      return urlVal;
    }
    const hasUrlParams = searchParams.toString().length > 0;
    if (!hasUrlParams) {
      const filters = readStorageJSON("deadlockcoach_heroesFilters", {});
      if (filters[filterKey] !== undefined) return filters[filterKey];
    }
    return defaultValue;
  };

  const [search, setSearch] = useState(() => getInitialValue("search", "search", ""));
  const debouncedSearch = useDebounce(search, 300);
  const [sortBy, setSortBy] = useState(() => getInitialValue("sort", "sortBy", "winrate"));
  const [roleFilter, setRoleFilter] = useState(() => getInitialValue("role", "roleFilter", "all"));
  const [tierFilter, setTierFilter] = useState(() => getInitialValue("tier", "tierFilter", "all"));
  const [favFilter, setFavFilter] = useState(() =>
    getInitialValue("favorites", "favFilter", false, true)
  );
  const [viewMode, setViewMode] = useState(() => getInitialValue("view", "viewMode", "grid"));
  const [tagFilter, setTagFilter] = useState(() => getInitialValue("tag", "tagFilter", ""));
  const [page, setPage] = useState(() => parsePositivePage(searchParams.get("page")));
  const [advancedSearchOpen, setAdvancedSearchOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const exportMenuRef = useRef(null);
  const compactWrapRef = useRef(null);
  const [compactLayout, setCompactLayout] = useState(() => {
    const width = typeof window === "undefined" ? 1200 : window.innerWidth;
    const cols = getCompactCols(width);
    return { cols, rowHeight: cols === 3 ? 160 : 168 };
  });
  const [minWinRate, setMinWinRate] = useState(() =>
    getInitialValue("minWinRate", "minWinRate", "")
  );
  const [maxWinRate, setMaxWinRate] = useState(() =>
    getInitialValue("maxWinRate", "maxWinRate", "")
  );
  const [minPickRate, setMinPickRate] = useState(() =>
    getInitialValue("minPickRate", "minPickRate", "")
  );
  const [filterPresets, setFilterPresets] = useState(() => readHeroFilterPresets());
  const [selectedPreset, setSelectedPreset] = useState(null);
  const [compareMode, setCompareMode] = useState(false);
  const [selectedHeroesForCompare, setSelectedHeroesForCompare] = useState([]);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [confettiTrigger, setConfettiTrigger] = useState(false);
  const [presetModalOpen, setPresetModalOpen] = useState(false);
  const [presetNameInput, setPresetNameInput] = useState("");
  const [presetToDelete, setPresetToDelete] = useState(null);
  const PAGE_SIZE = 24;

  const mobileFiltersTransition = useModalTransition(mobileFiltersOpen, 300);

  const currentFiltersKey = `${debouncedSearch}_${sortBy}_${roleFilter}_${tierFilter}_${favFilter}_${tagFilter}_${minWinRate}_${maxWinRate}_${minPickRate}`;
  const prevFiltersKeyRef = useRef(currentFiltersKey);

  const applySearchParams = useCallback((params) => {
    const nextSearch = params.get("search") || "";
    const nextSort = params.get("sort") || "winrate";
    const nextRole = params.get("role") || "all";
    const nextTier = params.get("tier") || "all";
    const nextFav = params.get("favorites") === "true";
    const nextView = params.get("view") || "grid";
    const nextTag = params.get("tag") || "";
    const nextMinWr = params.get("minWinRate") || "";
    const nextMaxWr = params.get("maxWinRate") || "";
    const nextMinPicks = params.get("minPickRate") || "";
    prevFiltersKeyRef.current = `${nextSearch}_${nextSort}_${nextRole}_${nextTier}_${nextFav}_${nextTag}_${nextMinWr}_${nextMaxWr}_${nextMinPicks}`;
    setSearch(nextSearch);
    setSortBy(nextSort);
    setRoleFilter(nextRole);
    setTierFilter(nextTier);
    setFavFilter(nextFav);
    setViewMode(nextView);
    setTagFilter(nextTag);
    setMinWinRate(nextMinWr);
    setMaxWinRate(nextMaxWr);
    setMinPickRate(nextMinPicks);
    setPage(parsePositivePage(params.get("page")));
  }, []);

  const markUrlWritten = useExternalSearchParams(searchParams, applySearchParams);

  useEffect(() => {
    if (currentFiltersKey !== prevFiltersKeyRef.current) {
      prevFiltersKeyRef.current = currentFiltersKey;
      setPage(1);
    }
  }, [currentFiltersKey]);

  const loading = heroesLoading || statsLoading;
  const error = heroesError || statsError;

  // Prefer precomputed map from DataContext; fall back for partial mocks/tests
  const statsMap = useMemo(() => {
    if (contextStatsMap && Object.keys(contextStatsMap).length > 0) return contextStatsMap;
    const map = {};
    asArray(heroStats).forEach((s) => {
      if (s?.hero_id != null) map[s.hero_id] = s;
    });
    return map;
  }, [contextStatsMap, heroStats]);

  // Build sorted hero list
  const heroList = useMemo(() => {
    const source =
      Array.isArray(contextHeroesList) && contextHeroesList.length > 0
        ? contextHeroesList
        : asArray(heroes);
    if (!source.length) return [];
    let list = source.filter((h) => h.name && h.id);

    // Filter by role
    if (roleFilter !== "all") {
      list = list.filter((h) => getHeroRole(h.name) === roleFilter);
    }

    // Filter by tier
    if (tierFilter !== "all") {
      list = list.filter((h) => {
        const stats = statsMap[h.id];
        if (!stats) return false;
        const matches = getMatches(stats);
        if (matches <= 0) return false;
        const wr = getWinRate(stats);
        return analyzeWinRate(wr).tier === tierFilter;
      });
    }

    // Filter by favorites
    if (favFilter) {
      list = list.filter((i) => isHeroFavorite(i.id));
    }

    // Filter by custom tags
    if (tagFilter) {
      list = list.filter((i) => {
        const heroTags = getItemTags(i.id);
        return heroTags.includes(tagFilter);
      });
    }

    // Filter by search (fuzzy: typos and partial matches)
    if (debouncedSearch.trim()) {
      list = fuzzySearch(debouncedSearch, list, (h) => h.name);
    }

    // Advanced filters
    if (minWinRate || maxWinRate) {
      list = list.filter((h) => {
        const stats = statsMap[h.id];
        if (!stats) return false;
        const matches = Number(stats.matches) || 0;
        if (matches <= 0) return false;
        const wr = ((Number(stats.wins) || 0) / matches) * 100;
        if (minWinRate && wr < parseFloat(minWinRate)) return false;
        if (maxWinRate && wr > parseFloat(maxWinRate)) return false;
        return true;
      });
    }

    if (minPickRate) {
      list = list.filter((h) => {
        const stats = statsMap[h.id];
        if (!stats) return false;
        return getMatches(stats) >= Number.parseInt(minPickRate, 10);
      });
    }

    // Sort
    list.sort((a, b) => {
      const sa = statsMap[a.id];
      const sb = statsMap[b.id];
      if (!sa && !sb) return a.name.localeCompare(b.name);
      if (!sa) return 1;
      if (!sb) return -1;

      switch (sortBy) {
        case "winrate":
          return getWinRate(sb) - getWinRate(sa);
        case "pickrate":
          return getMatches(sb) - getMatches(sa);
        case "name":
          return a.name.localeCompare(b.name);
        case "kda": {
          const kdaA = (sa.total_kills + sa.total_assists) / Math.max(sa.total_deaths, 1);
          const kdaB = (sb.total_kills + sb.total_assists) / Math.max(sb.total_deaths, 1);
          return kdaB - kdaA;
        }
        default:
          return 0;
      }
    });

    return list;
  }, [
    heroes,
    contextHeroesList,
    debouncedSearch,
    sortBy,
    roleFilter,
    tierFilter,
    favFilter,
    isHeroFavorite,
    statsMap,
    minWinRate,
    maxWinRate,
    minPickRate,
    tagFilter,
    getItemTags,
  ]);

  const totalPages = Math.ceil(heroList.length / PAGE_SIZE);
  const currentPage = Math.min(page, Math.max(totalPages, 1));
  const paginatedHeroes = heroList.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  // Compact mode: virtualize the full filtered list (no pagination)
  const compactHeroRows = useMemo(() => {
    if (viewMode !== "compact") return [];
    const rows = [];
    for (let i = 0; i < heroList.length; i += compactLayout.cols) {
      rows.push(heroList.slice(i, i + compactLayout.cols));
    }
    return rows;
  }, [heroList, viewMode, compactLayout.cols]);

  useEffect(() => {
    if (viewMode !== "compact") return undefined;
    const node = compactWrapRef.current;
    if (!node) return undefined;

    const update = () => {
      const width = node.clientWidth || window.innerWidth;
      const cols = getCompactCols(width);
      const cardWidth = (width - COMPACT_GAP * (cols - 1)) / cols;
      const rowHeight = Math.max(120, Math.round(cardWidth + 8));
      setCompactLayout((prev) =>
        prev.cols === cols && prev.rowHeight === rowHeight ? prev : { cols, rowHeight }
      );
    };

    update();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", update);
      return () => window.removeEventListener("resize", update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [viewMode, heroList.length, loading]);

  useEffect(() => {
    if (!exportMenuOpen) return undefined;
    const onPointerDown = (event) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(event.target)) {
        setExportMenuOpen(false);
      }
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") setExportMenuOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [exportMenuOpen]);

  // Reset page when filters change (handled directly in render above)

  // Update URL when filters change
  useEffect(() => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (sortBy !== "winrate") params.set("sort", sortBy);
    if (roleFilter !== "all") params.set("role", roleFilter);
    if (tierFilter !== "all") params.set("tier", tierFilter);
    if (favFilter) params.set("favorites", "true");
    if (viewMode !== "grid") params.set("view", viewMode);
    if (currentPage > 1) params.set("page", currentPage.toString());
    if (tagFilter) params.set("tag", tagFilter);
    if (minWinRate) params.set("minWinRate", minWinRate);
    if (maxWinRate) params.set("maxWinRate", maxWinRate);
    if (minPickRate) params.set("minPickRate", minPickRate);
    markUrlWritten(params.toString());
    setSearchParams(params, { replace: true });

    // Persist filters in localStorage
    const filters = {
      search,
      sortBy,
      roleFilter,
      tierFilter,
      favFilter,
      tagFilter,
      viewMode,
      minWinRate,
      maxWinRate,
      minPickRate,
    };
    writeStorageJSON("deadlockcoach_heroesFilters", filters);
  }, [
    search,
    sortBy,
    roleFilter,
    tierFilter,
    favFilter,
    tagFilter,
    viewMode,
    currentPage,
    minWinRate,
    maxWinRate,
    minPickRate,
    markUrlWritten,
    setSearchParams,
  ]);

  const handleExportCSV = useCallback(() => {
    if (heroList.length) {
      exportHeroes(heroList, statsMap);
    }
  }, [heroList, statsMap]);

  const handleExportJSON = useCallback(() => {
    if (heroList.length) {
      exportHeroesJSON(heroList, statsMap);
    }
  }, [heroList, statsMap]);

  const shareCurrentView = useCallback(() => {
    const url = window.location.href;
    navigator.clipboard
      .writeText(url)
      .then(() => {
        success(t("heroesPage.shareOk"));
      })
      .catch(() => {
        showToast(t("heroesPage.shareFail"));
      });
  }, [success, showToast, t]);

  const openSavePresetModal = useCallback(() => {
    setPresetNameInput("");
    setPresetModalOpen(true);
  }, []);

  const saveFilterPreset = useCallback(() => {
    const presetName = presetNameInput.trim();
    if (!presetName) return;

    const preset = {
      id: Date.now(),
      name: presetName,
      search,
      sortBy,
      roleFilter,
      tierFilter,
      favFilter,
      minWinRate,
      maxWinRate,
      minPickRate,
      tagFilter,
    };

    const savedPresets = readHeroFilterPresets();
    savedPresets.push(preset);
    writeStorageJSON(HERO_FILTER_PRESETS_KEY, savedPresets);
    setFilterPresets(savedPresets);
    setPresetModalOpen(false);
    setConfettiTrigger(true);
    setTimeout(() => setConfettiTrigger(false), 100);
    trackPresetCreated();
    success(t("heroesPage.presetSaved", { name: presetName }));
  }, [
    presetNameInput,
    search,
    sortBy,
    roleFilter,
    tierFilter,
    favFilter,
    minWinRate,
    maxWinRate,
    minPickRate,
    tagFilter,
    success,
    trackPresetCreated,
    t,
  ]);

  // Tag modal handlers
  const handleAddTag = () => {
    if (tagModalHeroId && newTagName.trim()) {
      addTag(tagModalHeroId, newTagName.trim());
      success(t("heroesPage.tagAdded", { name: newTagName }));
      setNewTagName("");
    }
  };

  const handleRemoveTag = (heroId, tag) => {
    removeTag(heroId, tag);
    info(t("heroesPage.tagRemoved", { name: tag }));
  };

  const allTags = getAllTags();

  const loadFilterPreset = useCallback(
    (preset) => {
      setSearch(preset.search);
      setSortBy(preset.sortBy);
      setRoleFilter(preset.roleFilter);
      setTierFilter(preset.tierFilter || "all");
      setFavFilter(preset.favFilter);
      setMinWinRate(preset.minWinRate);
      setMaxWinRate(preset.maxWinRate);
      setMinPickRate(preset.minPickRate);
      setTagFilter(typeof preset.tagFilter === "string" ? preset.tagFilter : "");
      setSelectedPreset(preset.id);
      success(t("heroesPage.presetLoaded", { name: preset.name }));
    },
    [success, t]
  );

  const confirmDeletePreset = useCallback((presetId) => {
    setPresetToDelete(presetId);
  }, []);

  const deleteFilterPreset = useCallback(() => {
    if (presetToDelete == null) return;
    const savedPresets = readHeroFilterPresets();
    const filtered = savedPresets.filter((p) => p.id !== presetToDelete);
    writeStorageJSON(HERO_FILTER_PRESETS_KEY, filtered);
    setFilterPresets(filtered);
    if (selectedPreset === presetToDelete) setSelectedPreset(null);
    setPresetToDelete(null);
    info(t("heroesPage.presetDeleted"));
  }, [presetToDelete, selectedPreset, info, t]);

  const exportPNG = useCallback(() => {
    if (!heroList.length) return;
    const totalMatches = heroStats?.reduce((acc, s) => acc + getMatches(s), 0) || 1;

    // Convert to image using canvas (simplified approach)
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    canvas.width = 800;
    canvas.height = 400 + Math.min(heroList.length, 20) * 30;
    ctx.fillStyle = "#1a1a2e";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#fff";
    ctx.font = "16px Arial";
    ctx.fillText(t("heroesPage.exportTitle"), 20, 30);

    const headers = t("heroesPage.exportHeaders");
    let y = 60;
    ctx.font = "14px Arial";
    ctx.fillStyle = "#aaa";
    headers.forEach((h, i) => {
      ctx.fillText(h, 20 + i * 120, y);
    });
    y += 30;

    heroList.slice(0, 20).forEach((h) => {
      const stats = statsMap[h.id];
      const winRate = getMatches(stats) > 0 ? getWinRate(stats).toFixed(2) + "%" : "N/A";
      ctx.fillStyle = "#fff";
      ctx.fillText(h.name.substring(0, 15), 20, y);
      ctx.fillStyle = "#aaa";
      ctx.fillText(getHeroRoleLabel(getHeroRole(h.name)), 140, y);
      ctx.fillText(winRate, 260, y);
      ctx.fillText(
        stats ? ((getMatches(stats) / totalMatches) * 100).toFixed(2) + "%" : "N/A",
        380,
        y
      );
      ctx.fillText(
        stats
          ? ((stats.total_kills + stats.total_assists) / Math.max(stats.total_deaths, 1)).toFixed(2)
          : "N/A",
        500,
        y
      );
      ctx.fillText(stats?.matches != null ? formatNumber(stats.matches) : "N/A", 620, y);
      y += 25;
    });

    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = "deadlockcoach-heroes.png";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    success(t("heroesPage.exportPngOk"));
  }, [heroList, statsMap, heroStats, success, t]);

  const exportPresets = useCallback(() => {
    const presetsToExport = readHeroFilterPresets();
    const blob = new Blob([JSON.stringify(presetsToExport, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "deadlockcoach-presets.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    success(t("heroesPage.presetsExported"));
  }, [success, t]);

  const importPresets = useCallback(() => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "application/json";
    input.onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const importedPresets = JSON.parse(event.target.result);
          if (!Array.isArray(importedPresets)) {
            showToast(t("heroesPage.invalidFile"));
            return;
          }
          const savedPresets = readHeroFilterPresets();
          const merged = [...savedPresets, ...importedPresets.filter((p) => p.name && p.id)];
          writeStorageJSON(HERO_FILTER_PRESETS_KEY, merged);
          setFilterPresets(merged);
          success(t("heroesPage.presetsImported", { count: importedPresets.length }));
        } catch {
          showToast(t("heroesPage.readError"));
        }
      };
      reader.readAsText(file);
    };
    input.click();
  }, [success, showToast, t]);

  const toggleHeroSelection = useCallback(
    (heroId) => {
      setSelectedHeroesForCompare((prev) => {
        if (prev.includes(heroId)) {
          return prev.filter((id) => id !== heroId);
        }
        if (prev.length >= 4) {
          info(t("heroesPage.maxCompare"));
          return prev;
        }
        return [...prev, heroId];
      });
    },
    [info, t]
  );

  const handleGoToCompare = useCallback(() => {
    if (selectedHeroesForCompare.length >= 2) {
      navigate(`/compare?heroes=${selectedHeroesForCompare.join(",")}`);
    } else {
      info(t("heroesPage.minCompare"));
    }
  }, [selectedHeroesForCompare, navigate, info, t]);

  const clearCompareSelection = useCallback(() => {
    setSelectedHeroesForCompare([]);
    setCompareMode(false);
  }, []);

  const clearAllFilters = useCallback(
    ({ resetSort = true, role = "all", closeMobile = false, resetPreset = false } = {}) => {
      setSearch("");
      if (resetSort) setSortBy("winrate");
      setRoleFilter(role);
      setTierFilter("all");
      setFavFilter(false);
      setTagFilter("");
      setMinWinRate("");
      setMaxWinRate("");
      setMinPickRate("");
      setAdvancedSearchOpen(false);
      if (resetPreset) setSelectedPreset(null);
      if (closeMobile) setMobileFiltersOpen(false);
    },
    []
  );

  useKeyboardShortcuts({
    onNextPage: () => setPage((p) => Math.min(totalPages, p + 1)),
    onPrevPage: () => setPage((p) => Math.max(1, p - 1)),
    onCycleSort: () => {
      const fields = ["winrate", "pickrate", "kda", "name"];
      const nextIndex = (fields.indexOf(sortBy) + 1) % fields.length;
      setSortBy(fields[nextIndex]);
    },
    onToggleView: () => setViewMode((v) => (v === "grid" ? "compact" : "grid")),
  });

  const hasHeroData = heroList.length > 0 || (Array.isArray(contextHeroesList) && contextHeroesList.length > 0);
  const hasActiveFilters = Boolean(
    search ||
      sortBy !== "winrate" ||
      roleFilter !== "all" ||
      tierFilter !== "all" ||
      favFilter ||
      tagFilter ||
      minWinRate ||
      maxWinRate ||
      minPickRate
  );
  const retryHeroes = () => {
    refetchHeroes();
    refetchStats();
  };

  // Full-page error only when we have nothing usable to show
  if (error && !hasHeroData && !loading)
    return (
      <div className="page-content animate-in">
        <ErrorMessage error={error} onRetry={retryHeroes} />
      </div>
    );

  if (loading && !hasHeroData) {
    return (
      <div className="page-content animate-in">
        <Breadcrumb items={[{ label: t("nav.heroes") }]} />
        <div className="catalog-header">
          <div className="catalog-heading">
            <h1>
              <SwordIcon className="catalog-title-icon" />
              {t("heroesPage.title")}
            </h1>
          </div>
        </div>
        <div className="grid-heroes">
          {Array.from({ length: 8 }).map((_, index) => (
            <HeroCardSkeleton key={index} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="page-content animate-in">
      <Breadcrumb items={[{ label: t("nav.heroes") }]} />
      {error && <ErrorMessage error={error} onRetry={retryHeroes} />}
      <div className="catalog-header">
        <div className="catalog-heading">
          <h1>
            <SwordIcon className="catalog-title-icon" />
            {t("heroesPage.title")}
          </h1>
          <p>{t("heroesPage.subtitle")}</p>
        </div>
        <div className="catalog-actions">
          <span className="catalog-count">
            {heroList.length === 1
              ? t("heroesPage.countOne", { count: heroList.length })
              : t("heroesPage.countMany", { count: heroList.length })}
          </span>
          <div className="catalog-export" ref={exportMenuRef}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setExportMenuOpen((open) => !open)}
              aria-expanded={exportMenuOpen}
              aria-haspopup="menu"
              aria-label={t("heroesPage.exportAria")}
            >
              <DownloadIcon size={16} />
              Exportar
              <ChevronDownIcon size={14} />
            </button>
            {exportMenuOpen && (
              <div className="catalog-export-menu" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    handleExportCSV();
                    setExportMenuOpen(false);
                  }}
                  disabled={loading || !heroList.length}
                >
                  CSV
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    handleExportJSON();
                    setExportMenuOpen(false);
                  }}
                  disabled={loading || !heroList.length}
                >
                  JSON
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    exportPNG();
                    setExportMenuOpen(false);
                  }}
                  disabled={loading || !heroList.length}
                >
                  PNG
                </button>
              </div>
            )}
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={shareCurrentView}
            aria-label={t("heroesPage.shareView")}
            title={t("heroesPage.shareView")}
          >
            <ShareIcon size={16} />
            Compartir
          </button>
          <button
            type="button"
            className={`btn btn-sm ${compareMode ? "btn-primary" : "btn-ghost"}`}
            onClick={() => setCompareMode((value) => !value)}
            aria-pressed={compareMode}
          >
            Comparar
          </button>
          {compareMode && selectedHeroesForCompare.length > 0 && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={clearCompareSelection}
              aria-label={t("heroesPage.clearSelection")}
            >
              {t("heroesPage.clearCount", { count: selectedHeroesForCompare.length })}
            </button>
          )}
        </div>
      </div>

      <div className="catalog-toolbar catalog-toolbar--drawer">
        <button
          type="button"
          className="btn btn-ghost btn-sm mobile-filters-toggle"
          onClick={() => setMobileFiltersOpen(true)}
          aria-label={t("heroesPage.openFilters")}
        >
          <FilterIcon size={16} />
          {t("heroesPage.filters")}
        </button>
        <div className="catalog-toolbar-primary">
          <div className="catalog-search-wrap">
            <SearchIcon className="catalog-search-icon" size={16} />
            <input
              type="search"
              className="input catalog-search"
              placeholder={t("heroesPage.searchPlaceholder")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              id="hero-search"
              aria-label={t("heroesPage.searchAria")}
            />
          </div>
          <div className="catalog-toolbar-tools">
            <label className="sr-only" htmlFor="hero-sort">
              {t("common.sortBy")}
            </label>
            <select
              id="hero-sort"
              className="input catalog-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="winrate">{t("common.winRate")}</option>
              <option value="pickrate">{t("common.matches")}</option>
              <option value="kda">{t("common.kda")}</option>
              <option value="name">{t("common.name")}</option>
            </select>
            <div className="catalog-view-toggle" role="group" aria-label={t("common.view")}>
              <button
                type="button"
                className={viewMode === "grid" ? "is-active" : ""}
                onClick={() => setViewMode("grid")}
                aria-label={t("heroesPage.gridView")}
                aria-pressed={viewMode === "grid"}
              >
                <GridIcon size={16} />
              </button>
              <button
                type="button"
                className={viewMode === "compact" ? "is-active" : ""}
                onClick={() => setViewMode("compact")}
                aria-label={t("heroesPage.compactAria")}
                aria-pressed={viewMode === "compact"}
              >
                <RowsIcon size={16} />
              </button>
            </div>
          </div>
        </div>

        <div className="catalog-toolbar-filters">
          <div className="catalog-chip-group" role="group" aria-label={t("common.role")}>
            <span className="catalog-chip-label">{t("common.role")}</span>
            {roleFilterOptions.map((role) => (
              <button
                key={role.value}
                type="button"
                className={`catalog-chip ${roleFilter === role.value ? "is-active" : ""}`}
                onClick={() => setRoleFilter(role.value)}
                aria-pressed={roleFilter === role.value}
              >
                {role.label}
              </button>
            ))}
          </div>
          <div className="catalog-chip-group" role="group" aria-label={t("heroesPage.tierGroup")}>
            <span className="catalog-chip-label">Tier</span>
            {["all", "S", "A", "B", "C", "D"].map((tier) => (
              <button
                key={tier}
                type="button"
                className={`catalog-chip ${tier !== "all" ? `catalog-chip--${tier.toLowerCase()}` : ""} ${tierFilter === tier ? "is-active" : ""}`}
                onClick={() => setTierFilter(tier)}
                aria-pressed={tierFilter === tier}
              >
                {tier === "all" ? t("common.all") : tier}
              </button>
            ))}
          </div>
          <div className="catalog-chip-group">
            <button
              type="button"
              className={`catalog-chip ${favFilter ? "is-active" : ""}`}
              onClick={() => setFavFilter((value) => !value)}
              aria-pressed={favFilter}
            >
              <StarIcon size={14} filled={favFilter} />
              {t("common.favorites")}
            </button>
          </div>
        </div>

        <div className="catalog-toolbar-secondary">
          <button
            type="button"
            className={`btn btn-ghost btn-sm ${advancedSearchOpen ? "active" : ""}`}
            onClick={() => setAdvancedSearchOpen((open) => !open)}
            aria-label={
              advancedSearchOpen ? t("heroesPage.advancedHide") : t("heroesPage.advancedShow")
            }
            title={t("heroesPage.advancedTitle")}
          >
            <FilterIcon size={14} />
            Avanzada
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={openSavePresetModal}
            aria-label={t("heroesPage.savePresetAria")}
            title={t("heroesPage.savePresetTitle")}
          >
            Guardar vista
          </button>
          {allTags.length > 0 && (
            <label className="sr-only" htmlFor="hero-tag-filter">
              Tags
            </label>
          )}
          {allTags.length > 0 && (
            <select
              id="hero-tag-filter"
              className="input catalog-tag-select"
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
            >
              <option value="">{t("heroesPage.allTags")}</option>
              {allTags.map((tag) => (
                <option key={tag} value={tag}>
                  {tag}
                </option>
              ))}
            </select>
          )}
          {hasActiveFilters && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={clearAllFilters}
              aria-label={t("heroesPage.clearFiltersAria")}
              title={t("heroesPage.clearFiltersTitle")}
            >
              {t("heroesPage.clearFiltersTitle")}
            </button>
          )}
        </div>

        {advancedSearchOpen && (
          <div className="catalog-advanced">
            <div className="advanced-search-grid">
              <div className="advanced-search-field">
                <label htmlFor="hero-min-wr">{t("heroesPage.minWr")}</label>
                <input
                  id="hero-min-wr"
                  type="number"
                  className="input"
                  placeholder={t("common.example", { value: "50" })}
                  value={minWinRate}
                  onChange={(e) => setMinWinRate(e.target.value)}
                  min="0"
                  max="100"
                />
              </div>
              <div className="advanced-search-field">
                <label htmlFor="hero-max-wr">{t("heroesPage.maxWr")}</label>
                <input
                  id="hero-max-wr"
                  type="number"
                  className="input"
                  placeholder={t("common.example", { value: "60" })}
                  value={maxWinRate}
                  onChange={(e) => setMaxWinRate(e.target.value)}
                  min="0"
                  max="100"
                />
              </div>
              <div className="advanced-search-field">
                <label htmlFor="hero-min-picks">{t("heroesPage.minPicks")}</label>
                <input
                  id="hero-min-picks"
                  type="number"
                  className="input"
                  placeholder={t("common.example", { value: "100" })}
                  value={minPickRate}
                  onChange={(e) => setMinPickRate(e.target.value)}
                  min="0"
                />
              </div>
            </div>
          </div>
        )}

        {filterPresets.length > 0 && (
          <div className="catalog-presets">
            <span className="catalog-chip-label">Presets</span>
            <div className="catalog-preset-tabs">
              <button
                type="button"
                className={`catalog-chip ${selectedPreset === null ? "is-active" : ""}`}
                onClick={() => {
                  setSelectedPreset(null);
                  clearAllFilters({ resetPreset: true });
                }}
                aria-pressed={selectedPreset === null}
              >
                Ninguno
              </button>
              {filterPresets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className={`catalog-chip ${selectedPreset === preset.id ? "is-active" : ""}`}
                  onClick={() => loadFilterPreset(preset)}
                >
                  {preset.name}
                </button>
              ))}
            </div>
            {selectedPreset && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => confirmDeletePreset(selectedPreset)}
                aria-label={t("heroesPage.deletePresetAria")}
              >
                <XIcon size={16} />
              </button>
            )}
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={exportPresets}
              aria-label={t("heroesPage.exportPresetsAria")}
              title={t("heroesPage.exportPresetsAria")}
            >
              {t("common.export")}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={importPresets}
              aria-label={t("heroesPage.importPresets")}
              title={t("heroesPage.importPresets")}
            >
              {t("heroesPage.importPresets")}
            </button>
          </div>
        )}
      </div>

      {/* Mobile Filters Drawer */}
      {mobileFiltersTransition.visible && (
        <div
          className={`mobile-filters-overlay ${mobileFiltersTransition.animating ? "drawer-enter" : "drawer-exit"}`}
          onClick={() => setMobileFiltersOpen(false)}
        >
          <div className="mobile-filters-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="mobile-filters-header">
              <h3>{t("heroesPage.filters")}</h3>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label={t("heroesPage.closeFilters")}
              >
                ✕
              </button>
            </div>
            <div className="mobile-filters-content">
              <div className="mobile-filter-section">
                <label>{t("common.role")}</label>
                <div className="catalog-chip-group">
                  {roleFilterOptions.map((role) => (
                    <button
                      key={role.value}
                      type="button"
                      className={`catalog-chip ${roleFilter === role.value ? "is-active" : ""}`}
                      onClick={() => setRoleFilter(role.value)}
                      aria-pressed={roleFilter === role.value}
                    >
                      {role.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mobile-filter-section">
                <label>{t("heroesPage.tierGroup")}</label>
                <div className="catalog-chip-group">
                  {["all", "S", "A", "B", "C", "D"].map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      className={`catalog-chip ${tierFilter === tier ? "is-active" : ""}`}
                      onClick={() => setTierFilter(tier)}
                      aria-pressed={tierFilter === tier}
                    >
                      {tier === "all" ? t("common.all") : tier}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mobile-filter-section">
                <button
                  type="button"
                  className={`catalog-chip ${favFilter ? "is-active" : ""}`}
                  onClick={() => setFavFilter((value) => !value)}
                  aria-pressed={favFilter}
                >
                  <StarIcon size={14} filled={favFilter} />
                  {t("common.favorites")}
                </button>
              </div>
              <div className="mobile-filter-section">
                <label htmlFor="hero-sort-mobile">{t("common.sortBy")}</label>
                <select
                  id="hero-sort-mobile"
                  className="input"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                >
                  <option value="winrate">{t("common.winRate")}</option>
                  <option value="pickrate">{t("common.matches")}</option>
                  <option value="kda">{t("common.kda")}</option>
                  <option value="name">{t("common.name")}</option>
                </select>
              </div>
              <div className="mobile-filter-section">
                <label>{t("common.view")}</label>
                <div className="catalog-view-toggle" role="group" aria-label={t("common.view")}>
                  <button
                    type="button"
                    className={viewMode === "grid" ? "is-active" : ""}
                    onClick={() => setViewMode("grid")}
                    aria-label={t("heroesPage.gridView")}
                    aria-pressed={viewMode === "grid"}
                  >
                    <GridIcon size={16} />
                  </button>
                  <button
                    type="button"
                    className={viewMode === "compact" ? "is-active" : ""}
                    onClick={() => setViewMode("compact")}
                    aria-label={t("heroesPage.compactAria")}
                    aria-pressed={viewMode === "compact"}
                  >
                    <RowsIcon size={16} />
                  </button>
                </div>
              </div>
              {allTags.length > 0 && (
                <div className="mobile-filter-section">
                  <label htmlFor="hero-tag-filter-mobile">Tags</label>
                  <select
                    id="hero-tag-filter-mobile"
                    className="input"
                    value={tagFilter}
                    onChange={(e) => setTagFilter(e.target.value)}
                  >
                    <option value="">{t("heroesPage.allTags")}</option>
                    {allTags.map((tag) => (
                      <option key={tag} value={tag}>
                        {tag}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="mobile-filter-section">
                <label htmlFor="hero-min-wr-mobile">{t("heroesPage.minWr")}</label>
                <input
                  id="hero-min-wr-mobile"
                  type="number"
                  className="input"
                  placeholder={t("common.example", { value: "50" })}
                  value={minWinRate}
                  onChange={(e) => setMinWinRate(e.target.value)}
                  min="0"
                  max="100"
                />
              </div>
              <div className="mobile-filter-section">
                <label htmlFor="hero-max-wr-mobile">{t("heroesPage.maxWr")}</label>
                <input
                  id="hero-max-wr-mobile"
                  type="number"
                  className="input"
                  placeholder={t("common.example", { value: "60" })}
                  value={maxWinRate}
                  onChange={(e) => setMaxWinRate(e.target.value)}
                  min="0"
                  max="100"
                />
              </div>
              <div className="mobile-filter-section">
                <label htmlFor="hero-min-picks-mobile">{t("heroesPage.minPicks")}</label>
                <input
                  id="hero-min-picks-mobile"
                  type="number"
                  className="input"
                  placeholder={t("common.example", { value: "100" })}
                  value={minPickRate}
                  onChange={(e) => setMinPickRate(e.target.value)}
                  min="0"
                />
              </div>
              {hasActiveFilters && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm mobile-clear-filters"
                  onClick={() => clearAllFilters({ closeMobile: true })}
                >
                  {t("heroesPage.clearFiltersTitle")}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <Confetti trigger={confettiTrigger} />

      {/* Hero Grid */}
      {heroList.length === 0 ? (
        <div className="empty-state" role="status">
          <div className="empty-icon" aria-hidden="true">
            🔍
          </div>
          <h3 className="empty-title">{t("heroesPage.emptyTitle")}</h3>
          <p className="empty-description">
            {debouncedSearch
              ? t("heroesPage.emptySearch", { query: debouncedSearch })
              : t("heroesPage.emptyFilters")}
          </p>
          <div className="empty-state-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => clearAllFilters({ resetSort: false, resetPreset: true })}
            >
              {t("heroesPage.seeAll")}
            </button>
          </div>
          <div className="empty-state-suggestions">
            <p>{t("heroesPage.quickRoles")}</p>
            <div className="empty-role-chips">
              {roleFilterOptions.map((role) => (
                <button
                  key={role.value}
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => clearAllFilters({ resetSort: false, role: role.value })}
                >
                  {role.label}
                </button>
              ))}
            </div>
            <ul>
              <li>{t("heroesPage.tipShort")}</li>
              <li>{t("heroesPage.tipRoles")}</li>
              <li>{t("heroesPage.tipFavs")}</li>
            </ul>
          </div>
        </div>
      ) : (
        <>
          {viewMode === "compact" ? (
            <div
              className="heroes-compact-virtual-wrap"
              ref={compactWrapRef}
              style={{ "--heroes-compact-cols": compactLayout.cols }}
            >
              <div className="heroes-compact-meta">
                <span>
                  {t("heroesPage.compactMeta", {
                    count:
                      heroList.length === 1
                        ? t("heroesPage.countOne", { count: formatNumber(heroList.length) })
                        : t("heroesPage.countMany", { count: formatNumber(heroList.length) }),
                  })}
                </span>
              </div>
              <VirtualList
                className="heroes-compact-virtual"
                items={compactHeroRows}
                itemHeight={compactLayout.rowHeight}
                height={Math.min(
                  720,
                  Math.max(280, compactHeroRows.length * compactLayout.rowHeight)
                )}
                emptyMessage={t("heroesPage.compactEmpty")}
                ariaLabel={t("heroesPage.compactAria")}
                getItemKey={(row, index) => row.map((h) => h.id).join("-") || index}
                renderItem={(row) => (
                  <div className="heroes-compact-row">
                    {row.map((hero) => (
                      <HeroCard
                        key={hero.id}
                        hero={hero}
                        stats={statsMap[hero.id]}
                        onClick={() => navigate(`/heroes/${hero.id}`)}
                        showFavorite
                        compact
                        selected={selectedHeroesForCompare.includes(hero.id)}
                        onCompareToggle={() => {
                          if (compareMode) {
                            toggleHeroSelection(hero.id);
                          }
                        }}
                        compareMode={compareMode}
                        onManageTags={(heroId) => {
                          setTagModalHeroId(heroId);
                          setTagModalOpen(true);
                        }}
                      />
                    ))}
                  </div>
                )}
              />
            </div>
          ) : (
            <div className="grid-heroes">
              {paginatedHeroes.map((hero) => (
                <HeroCard
                  key={hero.id}
                  hero={hero}
                  stats={statsMap[hero.id]}
                  onClick={() => navigate(`/heroes/${hero.id}`)}
                  showFavorite
                  compact={false}
                  selected={selectedHeroesForCompare.includes(hero.id)}
                  onCompareToggle={() => {
                    if (compareMode) {
                      toggleHeroSelection(hero.id);
                    }
                  }}
                  compareMode={compareMode}
                  onManageTags={(heroId) => {
                    setTagModalHeroId(heroId);
                    setTagModalOpen(true);
                  }}
                />
              ))}
            </div>
          )}

          {/* Floating compare button */}
          {compareMode && selectedHeroesForCompare.length >= 2 && (
            <button
              className="floating-compare-btn"
              onClick={handleGoToCompare}
              aria-label={t("heroesPage.compareSelected", { count: selectedHeroesForCompare.length })}
            >
              {t("heroesPage.compareCount", { count: selectedHeroesForCompare.length })}
            </button>
          )}

          {viewMode !== "compact" && totalPages > 1 && (
            <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setPage} />
          )}
        </>
      )}

      {/* Save Preset Modal */}
      {presetModalOpen && (
        <div className="modal-overlay modal-enter" onClick={() => setPresetModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={t("heroesPage.savePresetDialog")}>
            <div className="modal-header">
              <h3>{t("heroesPage.savePreset")}</h3>
              <button className="modal-close" onClick={() => setPresetModalOpen(false)} aria-label={t("common.close")}>
                ✕
              </button>
            </div>
            <div className="modal-body">
              <label htmlFor="preset-name-input">{t("common.presetName")}</label>
              <input
                id="preset-name-input"
                type="text"
                className="input"
                placeholder={t("heroesPage.presetPlaceholder")}
                value={presetNameInput}
                onChange={(e) => setPresetNameInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") saveFilterPreset();
                  if (e.key === "Escape") setPresetModalOpen(false);
                }}
                autoFocus
              />
              <div className="modal-actions">
                <button className="btn btn-ghost" onClick={() => setPresetModalOpen(false)}>
                  {t("common.cancel")}
                </button>
                <button
                  className="btn btn-primary"
                  onClick={saveFilterPreset}
                  disabled={!presetNameInput.trim()}
                >
                  {t("common.save")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Preset Confirmation Modal */}
      {presetToDelete != null && (
        <div className="modal-overlay modal-enter" onClick={() => setPresetToDelete(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={t("heroesPage.deletePreset")}>
            <div className="modal-header">
              <h3>{t("common.deletePreset")}</h3>
              <button className="modal-close" onClick={() => setPresetToDelete(null)} aria-label={t("common.close")}>
                ✕
              </button>
            </div>
            <div className="modal-body">
              <p>{t("heroesPage.deletePresetBody")}</p>
              <div className="modal-actions">
                <button className="btn btn-ghost" onClick={() => setPresetToDelete(null)}>
                  {t("common.cancel")}
                </button>
                <button className="btn btn-danger" onClick={deleteFilterPreset}>
                  {t("heroesPage.deletePresetBtn")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tag Modal */}
      {tagModalOpen && (
        <div className="modal-overlay modal-enter" onClick={() => setTagModalOpen(false)}>
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={t("heroesPage.manageTags")}
          >
            <div className="modal-header">
              <h3>{t("heroesPage.manageTags")}</h3>
              <button
                className="modal-close"
                onClick={() => setTagModalOpen(false)}
                aria-label={t("common.close")}
              >
                ✕
              </button>
            </div>
            <div className="modal-body">
              <div className="tag-add-section">
                <label>{t("heroesPage.addTag")}</label>
                <div style={{ display: "flex", gap: "8px" }}>
                  <input
                    type="text"
                    className="input"
                    placeholder={t("heroesPage.tagPlaceholder")}
                    value={newTagName}
                    onChange={(e) => setNewTagName(e.target.value)}
                    autoFocus
                  />
                  <button className="btn btn-primary" onClick={handleAddTag}>
                    {t("heroesPage.add")}
                  </button>
                </div>
              </div>
              {tagModalHeroId && getItemTags(tagModalHeroId).length > 0 && (
                <div className="existing-tags-section">
                  <label>{t("heroesPage.currentTags")}</label>
                  <div className="tags-list">
                    {getItemTags(tagModalHeroId).map((tag) => (
                      <span key={tag} className="tag-badge">
                        {tag}
                        <button
                          className="tag-remove"
                          onClick={() => handleRemoveTag(tagModalHeroId, tag)}
                        >
                          ✕
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {allTags.length > 0 && (
                <div className="all-tags-section">
                  <label>{t("heroesPage.availableTags")}</label>
                  <div className="tags-list">
                    {allTags.map((tag) => {
                      const isActive = getItemTags(tagModalHeroId)?.includes(tag);
                      const toggleTag = () => {
                        if (tagModalHeroId) {
                          if (isActive) {
                            handleRemoveTag(tagModalHeroId, tag);
                          } else {
                            addTag(tagModalHeroId, tag);
                            success(t("heroesPage.tagAdded", { name: tag }));
                          }
                        }
                      };
                      return (
                        <span
                          key={tag}
                          role="button"
                          tabIndex={0}
                          className={`tag-badge ${isActive ? "active" : ""}`}
                          onClick={toggleTag}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              toggleTag();
                            }
                          }}
                        >
                          {tag}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
