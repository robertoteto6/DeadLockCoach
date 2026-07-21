import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useData } from "../context/DataContext";
import { useFavorites } from "../hooks/useFavorites";
import { useCustomTags } from "../hooks/useFilterPresets";
import { useAchievements } from "../hooks/useAchievements";
import { useToast } from "../components/common/Toast";
import useDebounce from "../hooks/useDebounce";
import useModalTransition from "../hooks/useModalTransition";
import useKeyboardShortcuts from "../hooks/useKeyboardShortcuts";
import HeroCard from "../components/common/HeroCard";
import { HeroCardSkeleton } from "../components/common/LoadingSkeleton";
import ErrorMessage from "../components/common/ErrorMessage";
import Breadcrumb from "../components/common/Breadcrumb";
import Pagination from "../components/common/Pagination";
import Confetti from "../components/common/Confetti";
import { getHeroRole, analyzeWinRate } from "../utils/coachingEngine";
import { exportHeroes, exportHeroesJSON } from "../utils/exportData";
import { fuzzySearch } from "../utils/fuzzySearch";
import {
  asArray,
  readStorageJSON,
  readStorageJSONMigrated,
  writeStorageJSON,
} from "../utils/shared";
import VirtualList from "../components/common/VirtualList";
import "./Heroes.css";

const HERO_FILTER_PRESETS_KEY = "deadlockcoach_heroFilterPresets";
const HERO_FILTER_PRESETS_LEGACY_KEY = "heroFilterPresets";
const COMPACT_GRID_COLS = 6;
const COMPACT_ROW_HEIGHT = 140;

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
  const { favorites } = useFavorites();
  const { addTag, removeTag, getItemTags, getAllTags } = useCustomTags();
  const { trackPresetCreated } = useAchievements();
  const [tagFilter, setTagFilter] = useState("");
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
  const [page, setPage] = useState(() => parsePositivePage(searchParams.get("page")));
  const [advancedSearchOpen, setAdvancedSearchOpen] = useState(true);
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
  const PAGE_SIZE = 24;

  const mobileFiltersTransition = useModalTransition(mobileFiltersOpen, 300);

  const currentFiltersKey = `${debouncedSearch}_${sortBy}_${roleFilter}_${tierFilter}_${favFilter}_${minWinRate}_${maxWinRate}_${minPickRate}`;
  const prevFiltersKeyRef = useRef(currentFiltersKey);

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
      list = list.filter((i) => favorites.heroes.includes(i.id));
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
          return kdaB / Math.max(getMatches(sb), 1) - kdaA / Math.max(getMatches(sa), 1);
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
    favorites.heroes,
    statsMap,
    minWinRate,
    maxWinRate,
    minPickRate,
    tagFilter,
    getItemTags,
  ]);

  const totalPages = Math.ceil(heroList.length / PAGE_SIZE);
  const paginatedHeroes = heroList.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // Compact mode: virtualize the full filtered list (no pagination)
  const compactHeroRows = useMemo(() => {
    if (viewMode !== "compact") return [];
    const rows = [];
    for (let i = 0; i < heroList.length; i += COMPACT_GRID_COLS) {
      rows.push(heroList.slice(i, i + COMPACT_GRID_COLS));
    }
    return rows;
  }, [heroList, viewMode]);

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
    if (page > 1) params.set("page", page.toString());
    if (minWinRate) params.set("minWinRate", minWinRate);
    if (maxWinRate) params.set("maxWinRate", maxWinRate);
    if (minPickRate) params.set("minPickRate", minPickRate);
    setSearchParams(params, { replace: true });

    // Persist filters in localStorage
    const filters = {
      search,
      sortBy,
      roleFilter,
      tierFilter,
      favFilter,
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
    viewMode,
    page,
    minWinRate,
    maxWinRate,
    minPickRate,
    setSearchParams,
  ]);

  const handleExportCSV = useCallback(() => {
    if (heroes && heroStats) {
      exportHeroes(heroes, statsMap);
    }
  }, [heroes, heroStats, statsMap]);

  const handleExportJSON = useCallback(() => {
    if (heroes && heroStats) {
      exportHeroesJSON(heroes, statsMap);
    }
  }, [heroes, heroStats, statsMap]);

  const shareCurrentView = useCallback(() => {
    const url = window.location.href;
    navigator.clipboard
      .writeText(url)
      .then(() => {
        success("Enlace con filtros actuales copiado al portapapeles");
      })
      .catch(() => {
        showToast("No se pudo copiar el enlace al portapapeles");
      });
  }, [success, showToast]);

  const saveFilterPreset = useCallback(() => {
    const presetName = prompt("Nombre del preset de filtros:");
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
    };

    const savedPresets = readHeroFilterPresets();
    savedPresets.push(preset);
    writeStorageJSON(HERO_FILTER_PRESETS_KEY, savedPresets);
    setFilterPresets(savedPresets);
    setConfettiTrigger(true);
    setTimeout(() => setConfettiTrigger(false), 100);
    trackPresetCreated();
    success(`Preset "${presetName}" guardado`);
  }, [
    search,
    sortBy,
    roleFilter,
    tierFilter,
    favFilter,
    minWinRate,
    maxWinRate,
    minPickRate,
    success,
    trackPresetCreated,
  ]);

  // Tag modal handlers
  const handleAddTag = () => {
    if (tagModalHeroId && newTagName.trim()) {
      addTag(tagModalHeroId, newTagName.trim());
      success(`Tag "${newTagName}" añadido`);
      setNewTagName("");
    }
  };

  const handleRemoveTag = (heroId, tag) => {
    removeTag(heroId, tag);
    info(`Tag "${tag}" eliminado`);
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
      setSelectedPreset(preset.id);
      success(`Preset "${preset.name}" cargado`);
    },
    [success]
  );

  const deleteFilterPreset = useCallback(
    (presetId) => {
      if (
        window.confirm(
          "¿Estás seguro de que deseas eliminar este preset de filtros? Esta acción no se puede deshacer."
        )
      ) {
        const savedPresets = readHeroFilterPresets();
        const filtered = savedPresets.filter((p) => p.id !== presetId);
        writeStorageJSON(HERO_FILTER_PRESETS_KEY, filtered);
        setFilterPresets(filtered);
        if (selectedPreset === presetId) setSelectedPreset(null);
        info("Preset eliminado");
      }
    },
    [selectedPreset, info]
  );

  const exportCSV = useCallback(() => {
    if (!heroList.length) return;
    const headers = ["ID", "Nombre", "Rol", "Win Rate", "Pick Rate", "KDA", "Matches"];
    const totalMatches = heroStats?.reduce((acc, s) => acc + getMatches(s), 0) || 1;
    const rows = heroList.map((h) => [
      h.id,
      h.name,
      statsMap[h.id]?.role || "Desconocido",
      statsMap[h.id] ? getWinRate(statsMap[h.id]).toFixed(2) + "%" : "N/A",
      statsMap[h.id] ? ((getMatches(statsMap[h.id]) / totalMatches) * 100).toFixed(2) + "%" : "N/A",
      statsMap[h.id]
        ? (
            (statsMap[h.id].total_kills + statsMap[h.id].total_assists) /
            Math.max(statsMap[h.id].total_deaths, 1)
          ).toFixed(2)
        : "N/A",
      getMatches(statsMap[h.id]) || "N/A",
    ]);
    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "deadlockcoach-heroes.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    success("Datos exportados como CSV");
  }, [heroList, statsMap, heroStats, success]);

  const exportJSON = useCallback(() => {
    if (!heroList.length) return;
    const data = heroList.map((h) => ({
      id: h.id,
      name: h.name,
      stats: statsMap[h.id] || null,
    }));
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "deadlockcoach-heroes.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    success("Datos exportados como JSON");
  }, [heroList, statsMap, success]);

  const exportPNG = useCallback(() => {
    if (!heroList.length) return;
    // Create a simple HTML table for export
    const table = document.createElement("table");
    table.style.borderCollapse = "collapse";
    table.style.width = "100%";
    table.style.backgroundColor = "#1a1a2e";
    table.style.color = "#fff";
    table.style.padding = "20px";

    const headers = ["Nombre", "Rol", "Win Rate", "Pick Rate", "KDA", "Matches"];
    const headerRow = table.insertRow();
    headers.forEach((h) => {
      const cell = headerRow.insertCell();
      cell.textContent = h;
      cell.style.border = "1px solid #333";
      cell.style.padding = "10px";
      cell.style.backgroundColor = "#16213e";
      cell.style.fontWeight = "bold";
    });

    heroList.forEach((h) => {
      const row = table.insertRow();
      const stats = statsMap[h.id];
      const totalMatches = heroStats?.reduce((acc, s) => acc + getMatches(s), 0) || 1;
      const winRate = getMatches(stats) > 0 ? getWinRate(stats).toFixed(2) + "%" : "N/A";
      const data = [
        h.name,
        stats?.role || "Desconocido",
        winRate,
        stats ? ((getMatches(stats) / totalMatches) * 100).toFixed(2) + "%" : "N/A",
        stats
          ? ((stats.total_kills + stats.total_assists) / Math.max(stats.total_deaths, 1)).toFixed(2)
          : "N/A",
        stats?.matches?.toLocaleString() || "N/A",
      ];
      data.forEach((d) => {
        const cell = row.insertCell();
        cell.textContent = d;
        cell.style.border = "1px solid #333";
        cell.style.padding = "8px";
      });
    });

    // Convert to image using canvas (simplified approach)
    // Note: This is a basic implementation. For production, consider using html2canvas library
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    canvas.width = 800;
    canvas.height = 400 + Math.min(heroList.length, 20) * 30;
    ctx.fillStyle = "#1a1a2e";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#fff";
    ctx.font = "16px Arial";
    ctx.fillText("DeadlockCoach - Exportación de héroes", 20, 30);

    let y = 60;
    ctx.font = "14px Arial";
    ctx.fillStyle = "#aaa";
    headers.forEach((h, i) => {
      ctx.fillText(h, 20 + i * 120, y);
    });
    y += 30;

    heroList.slice(0, 20).forEach((h) => {
      const stats = statsMap[h.id];
      const totalMatches = heroStats?.reduce((acc, s) => acc + getMatches(s), 0) || 1;
      const winRate = getMatches(stats) > 0 ? getWinRate(stats).toFixed(2) + "%" : "N/A";
      ctx.fillStyle = "#fff";
      ctx.fillText(h.name.substring(0, 15), 20, y);
      ctx.fillStyle = "#aaa";
      ctx.fillText(stats?.role || "Desconocido", 140, y);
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
      ctx.fillText(stats?.matches?.toLocaleString() || "N/A", 620, y);
      y += 25;
    });

    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = "deadlockcoach-heroes.png";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    success("Datos exportados como PNG");
  }, [heroList, statsMap, heroStats, success]);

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
    success("Presets exportados correctamente");
  }, [success]);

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
            showToast("Formato de archivo inválido");
            return;
          }
          const savedPresets = readHeroFilterPresets();
          const merged = [...savedPresets, ...importedPresets.filter((p) => p.name && p.id)];
          writeStorageJSON(HERO_FILTER_PRESETS_KEY, merged);
          setFilterPresets(merged);
          success(`${importedPresets.length} presets importados correctamente`);
        } catch {
          showToast("Error al leer el archivo");
        }
      };
      reader.readAsText(file);
    };
    input.click();
  }, [success, showToast]);

  const toggleHeroSelection = useCallback(
    (heroId) => {
      setSelectedHeroesForCompare((prev) => {
        if (prev.includes(heroId)) {
          return prev.filter((id) => id !== heroId);
        }
        if (prev.length >= 4) {
          info("Máximo 4 héroes para comparar");
          return prev;
        }
        return [...prev, heroId];
      });
    },
    [info]
  );

  const handleGoToCompare = useCallback(() => {
    if (selectedHeroesForCompare.length >= 2) {
      navigate(`/compare?heroes=${selectedHeroesForCompare.join(",")}`);
    } else {
      info("Selecciona al menos 2 héroes para comparar");
    }
  }, [selectedHeroesForCompare, navigate, info]);

  const clearCompareSelection = useCallback(() => {
    setSelectedHeroesForCompare([]);
    setCompareMode(false);
  }, []);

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
        <Breadcrumb items={[{ label: "Héroes" }]} />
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
      <Breadcrumb items={[{ label: "Héroes" }]} />
      {error && <ErrorMessage error={error} onRetry={retryHeroes} />}
      <div className="page-header">
        <h1>⚔️ Héroes</h1>
        <p>Explora todos los héroes de Deadlock con estadísticas actualizadas del meta.</p>
      </div>

      {/* Controls */}
      <div className="heroes-export-buttons">
        <button className="btn btn-ghost btn-sm" onClick={exportCSV} aria-label="Exportar CSV">
          📄 CSV
        </button>
        <button className="btn btn-ghost btn-sm" onClick={exportJSON} aria-label="Exportar JSON">
          📄 JSON
        </button>
        <button className="btn btn-ghost btn-sm" onClick={exportPNG} aria-label="Exportar PNG">
          🖼️ PNG
        </button>
      </div>
      <div className="heroes-controls">
        <button
          className="btn btn-ghost btn-sm mobile-filters-toggle"
          onClick={() => setMobileFiltersOpen(true)}
          aria-label="Abrir filtros"
        >
          🔧 Filtros
        </button>
        <div className="heroes-search-row">
          <input
            type="text"
            className="input heroes-search"
            placeholder="🔍 Buscar héroe..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            id="hero-search"
          />
          <button
            className="btn btn-primary heroes-save-preset-btn"
            onClick={saveFilterPreset}
            aria-label="Guardar filtros actuales como preset"
            title="Guardar filtros como preset"
          >
            💾 Guardar Vista
          </button>
        </div>
        <div className="heroes-export-buttons">
          {(search ||
            sortBy !== "winrate" ||
            roleFilter !== "all" ||
            tierFilter !== "all" ||
            favFilter ||
            minWinRate ||
            maxWinRate ||
            minPickRate) && (
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setSearch("");
                setSortBy("winrate");
                setRoleFilter("all");
                setTierFilter("all");
                setFavFilter(false);
                setMinWinRate("");
                setMaxWinRate("");
                setMinPickRate("");
                setAdvancedSearchOpen(false);
              }}
              aria-label="Limpiar todos los filtros"
              title="Limpiar todos los filtros"
            >
              🗑️ Limpiar filtros
            </button>
          )}
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => setAdvancedSearchOpen(!advancedSearchOpen)}
            aria-label={
              advancedSearchOpen ? "Ocultar búsqueda avanzada" : "Mostrar búsqueda avanzada"
            }
            title="Búsqueda avanzada"
          >
            🔍 Avanzada
          </button>
          <button
            className="btn btn-ghost btn-sm"
            onClick={shareCurrentView}
            aria-label="Copiar enlace de vista actual al portapapeles"
            title="Compartir vista"
          >
            📋 Compartir
          </button>
          <button
            className="btn btn-ghost btn-sm"
            onClick={handleExportCSV}
            disabled={!heroes || !heroStats}
            aria-label="Exportar estadísticas de héroes a archivo CSV"
            title={loading ? "Cargando datos..." : "Exportar CSV"}
          >
            📥 CSV
          </button>
          <button
            className="btn btn-ghost btn-sm"
            onClick={handleExportJSON}
            disabled={!heroes || !heroStats}
            aria-label="Exportar estadísticas de héroes a archivo JSON"
            title={loading ? "Cargando datos..." : "Exportar JSON"}
          >
            📄 JSON
          </button>
        </div>

        {advancedSearchOpen && (
          <div className="heroes-advanced-search glass-card">
            <div className="advanced-search-grid">
              <div className="advanced-search-field">
                <label>Win Rate Mínimo (%)</label>
                <input
                  type="number"
                  className="input"
                  placeholder="Ej: 50"
                  value={minWinRate}
                  onChange={(e) => setMinWinRate(e.target.value)}
                  min="0"
                  max="100"
                />
              </div>
              <div className="advanced-search-field">
                <label>Win Rate Máximo (%)</label>
                <input
                  type="number"
                  className="input"
                  placeholder="Ej: 60"
                  value={maxWinRate}
                  onChange={(e) => setMaxWinRate(e.target.value)}
                  min="0"
                  max="100"
                />
              </div>
              <div className="advanced-search-field">
                <label>Partidas Mínimas</label>
                <input
                  type="number"
                  className="input"
                  placeholder="Ej: 100"
                  value={minPickRate}
                  onChange={(e) => setMinPickRate(e.target.value)}
                  min="0"
                />
              </div>
            </div>
          </div>
        )}

        {filterPresets.length > 0 && (
          <div className="heroes-presets">
            <span className="sort-label">Presets:</span>
            <div className="tabs">
              <button
                className={`tab ${selectedPreset === null ? "active" : ""}`}
                onClick={() => setSelectedPreset(null)}
              >
                Ninguno
              </button>
              {filterPresets.map((preset) => (
                <button
                  key={preset.id}
                  className={`tab ${selectedPreset === preset.id ? "active" : ""}`}
                  onClick={() => loadFilterPreset(preset)}
                >
                  {preset.name}
                </button>
              ))}
            </div>
            {selectedPreset && (
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => deleteFilterPreset(selectedPreset)}
                aria-label="Eliminar preset seleccionado"
              >
                🗑️
              </button>
            )}
            <button
              className="btn btn-ghost btn-sm"
              onClick={exportPresets}
              aria-label="Exportar presets"
              title="Exportar presets"
            >
              📤 Exportar
            </button>
            <button
              className="btn btn-ghost btn-sm"
              onClick={importPresets}
              aria-label="Importar presets"
              title="Importar presets"
            >
              📥 Importar
            </button>
          </div>
        )}

        <div className="heroes-role-filter">
          <span className="sort-label">Rol:</span>
          <div className="tabs">
            {[
              { value: "all", label: "Todos" },
              { value: "carries", label: "⚔️ Carry" },
              { value: "tanks", label: "🛡️ Tank" },
              { value: "supports", label: "💚 Support" },
            ].map((role) => (
              <button
                key={role.value}
                className={`tab ${roleFilter === role.value ? "active" : ""}`}
                onClick={() => setRoleFilter(role.value)}
              >
                {role.label}
              </button>
            ))}
          </div>
          <span className="filter-count">{heroList.length} héroes</span>
        </div>

        <div className="heroes-role-filter">
          <span className="sort-label">Tier Meta:</span>
          <div className="tabs">
            {["all", "S", "A", "B", "C", "D"].map((t) => (
              <button
                key={t}
                className={`tab ${tierFilter === t ? "active" : ""}`}
                onClick={() => setTierFilter(t)}
              >
                {t === "all" ? "Todos" : `${t}-Tier`}
              </button>
            ))}
          </div>
        </div>

        <div className="heroes-fav-filter">
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={favFilter}
              onChange={(e) => setFavFilter(e.target.checked)}
            />
            <span>Solo favoritos ⭐</span>
          </label>
        </div>

        {allTags.length > 0 && (
          <div className="heroes-tags-filter">
            <span className="sort-label">Tags:</span>
            <select
              className="input"
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
            >
              <option value="">Todos</option>
              {allTags.map((tag) => (
                <option key={tag} value={tag}>
                  {tag}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="heroes-sort">
          <span className="sort-label">Ordenar por:</span>
          <select className="input" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
            <option value="winrate">Win Rate</option>
            <option value="pickrate">Partidas</option>
            <option value="kda">KDA</option>
            <option value="name">Nombre</option>
          </select>
        </div>

        <div className="heroes-view-toggle">
          <button
            className={`btn btn-ghost btn-sm ${viewMode === "grid" ? "active" : ""}`}
            onClick={() => setViewMode("grid")}
            aria-label="Vista de cuadrícula"
          >
            ⊞
          </button>
          <button
            className={`btn btn-ghost btn-sm ${viewMode === "compact" ? "active" : ""}`}
            onClick={() => setViewMode("compact")}
            aria-label="Vista compacta"
          >
            ☰
          </button>
        </div>

        <div className="heroes-compare-toggle">
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={compareMode}
              onChange={(e) => setCompareMode(e.target.checked)}
            />
            <span>⚖️ Modo comparación</span>
          </label>
          {compareMode && selectedHeroesForCompare.length > 0 && (
            <button
              className="btn btn-ghost btn-sm"
              onClick={clearCompareSelection}
              aria-label="Limpiar selección"
            >
              Limpiar ({selectedHeroesForCompare.length})
            </button>
          )}
        </div>
      </div>

      {/* Mobile Filters Drawer */}
      {mobileFiltersTransition.visible && (
        <div
          className={`mobile-filters-overlay ${mobileFiltersTransition.animating ? "drawer-enter" : "drawer-exit"}`}
          onClick={() => setMobileFiltersOpen(false)}
        >
          <div className="mobile-filters-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="mobile-filters-header">
              <h3>Filtros</h3>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Cerrar filtros"
              >
                ✕
              </button>
            </div>
            <div className="mobile-filters-content">
              <div className="mobile-filter-section">
                <label>Rol</label>
                <div className="tabs">
                  {[
                    { value: "all", label: "Todos" },
                    { value: "carries", label: "⚔️ Carry" },
                    { value: "tanks", label: "🛡️ Tank" },
                    { value: "supports", label: "💚 Support" },
                  ].map((role) => (
                    <button
                      key={role.value}
                      className={`tab ${roleFilter === role.value ? "active" : ""}`}
                      onClick={() => {
                        setRoleFilter(role.value);
                      }}
                    >
                      {role.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mobile-filter-section">
                <label>Tier Meta</label>
                <div className="tabs">
                  {["all", "S", "A", "B", "C", "D"].map((t) => (
                    <button
                      key={t}
                      className={`tab ${tierFilter === t ? "active" : ""}`}
                      onClick={() => setTierFilter(t)}
                    >
                      {t === "all" ? "Todos" : `${t}-Tier`}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mobile-filter-section">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={favFilter}
                    onChange={(e) => setFavFilter(e.target.checked)}
                  />
                  <span>Solo favoritos ⭐</span>
                </label>
              </div>
              <div className="mobile-filter-section">
                <label>Ordenar por</label>
                <select
                  className="input"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                >
                  <option value="winrate">Win Rate</option>
                  <option value="pickrate">Partidas</option>
                  <option value="kda">KDA</option>
                  <option value="name">Nombre</option>
                </select>
              </div>
              <div className="mobile-filter-section">
                <label>Vista</label>
                <div className="heroes-view-toggle">
                  <button
                    className={`btn btn-ghost btn-sm ${viewMode === "grid" ? "active" : ""}`}
                    onClick={() => setViewMode("grid")}
                  >
                    ⊞
                  </button>
                  <button
                    className={`btn btn-ghost btn-sm ${viewMode === "compact" ? "active" : ""}`}
                    onClick={() => setViewMode("compact")}
                  >
                    ☰
                  </button>
                </div>
              </div>
              {(search ||
                sortBy !== "winrate" ||
                roleFilter !== "all" ||
                tierFilter !== "all" ||
                favFilter ||
                minWinRate ||
                maxWinRate ||
                minPickRate) && (
                <button
                  className="btn btn-secondary btn-sm mobile-clear-filters"
                  onClick={() => {
                    setSearch("");
                    setSortBy("winrate");
                    setRoleFilter("all");
                    setTierFilter("all");
                    setFavFilter(false);
                    setMinWinRate("");
                    setMaxWinRate("");
                    setMinPickRate("");
                    setAdvancedSearchOpen(false);
                    setMobileFiltersOpen(false);
                  }}
                >
                  🗑️ Limpiar filtros
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <Confetti trigger={confettiTrigger} />

      {/* Hero Grid */}
      {loading ? (
        <div className={`grid-heroes ${viewMode === "compact" ? "grid-compact" : ""}`}>
          {[...Array(PAGE_SIZE)].map((_, i) => (
            <HeroCardSkeleton key={i} compact={viewMode === "compact"} />
          ))}
        </div>
      ) : heroList.length === 0 ? (
        <div className="empty-state" role="status">
          <div className="empty-icon" aria-hidden="true">
            🔍
          </div>
          <h3 className="empty-title">No se encontraron héroes</h3>
          <p className="empty-description">
            {debouncedSearch
              ? `Ningún héroe coincide con “${debouncedSearch}” y los filtros actuales.`
              : "Intenta ajustar los filtros de búsqueda o ver todos los héroes."}
          </p>
          <div className="empty-state-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setSearch("");
                setRoleFilter("all");
                setTierFilter("all");
                setFavFilter(false);
                setTagFilter("");
                setMinWinRate("");
                setMaxWinRate("");
                setMinPickRate("");
                setSelectedPreset(null);
              }}
            >
              Ver todos los héroes
            </button>
          </div>
          <div className="empty-state-suggestions">
            <p>Filtros rápidos por rol:</p>
            <div className="empty-role-chips">
              {[
                { id: "all", label: "Todos" },
                { id: "carries", label: "⚔️ Carry" },
                { id: "tanks", label: "🛡️ Tank" },
                { id: "supports", label: "💚 Support" },
                { id: "assassins", label: "🗡️ Asesino" },
              ].map((role) => (
                <button
                  key={role.id}
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setSearch("");
                    setRoleFilter(role.id);
                    setTierFilter("all");
                    setFavFilter(false);
                    setTagFilter("");
                    setMinWinRate("");
                    setMaxWinRate("");
                    setMinPickRate("");
                  }}
                >
                  {role.label}
                </button>
              ))}
            </div>
            <ul>
              <li>Usa términos más cortos o el nombre exacto del héroe</li>
              <li>Prueba roles Carry, Tank, Support o Asesino</li>
              <li>Desactiva favoritos/tags para ampliar resultados</li>
            </ul>
          </div>
        </div>
      ) : (
        <>
          {viewMode === "compact" ? (
            <div className="heroes-compact-virtual-wrap">
              <div className="heroes-compact-meta">
                <span>
                  {heroList.length.toLocaleString("es-ES")} héroe
                  {heroList.length === 1 ? "" : "s"} · vista compacta virtual
                </span>
              </div>
              <VirtualList
                className="heroes-compact-virtual"
                items={compactHeroRows}
                itemHeight={COMPACT_ROW_HEIGHT}
                height={Math.min(720, Math.max(280, compactHeroRows.length * COMPACT_ROW_HEIGHT))}
                emptyMessage="No hay héroes que coincidan con los filtros."
                ariaLabel="Lista compacta de héroes"
                getItemKey={(row, index) => row.map((h) => h.id).join("-") || index}
                renderItem={(row) => (
                  <div className="heroes-compact-row grid-compact">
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
          {selectedHeroesForCompare.length >= 2 && (
            <button
              className="floating-compare-btn"
              onClick={handleGoToCompare}
              aria-label={`Comparar ${selectedHeroesForCompare.length} héroes seleccionados`}
            >
              ⚖️ Comparar ({selectedHeroesForCompare.length})
            </button>
          )}

          {viewMode !== "compact" && totalPages > 1 && (
            <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
          )}
        </>
      )}

      {/* Tag Modal */}
      {tagModalOpen && (
        <div className="modal-overlay" onClick={() => setTagModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>🏷️ Gestionar Tags</h3>
              <button className="modal-close" onClick={() => setTagModalOpen(false)}>
                ✕
              </button>
            </div>
            <div className="modal-body">
              <div className="tag-add-section">
                <label>Añadir nuevo tag:</label>
                <div style={{ display: "flex", gap: "8px" }}>
                  <input
                    type="text"
                    className="input"
                    placeholder="Ej: Meta, Offlane, Carry..."
                    value={newTagName}
                    onChange={(e) => setNewTagName(e.target.value)}
                    autoFocus
                  />
                  <button className="btn btn-primary" onClick={handleAddTag}>
                    Añadir
                  </button>
                </div>
              </div>
              {tagModalHeroId && getItemTags(tagModalHeroId).length > 0 && (
                <div className="existing-tags-section">
                  <label>Tags actuales:</label>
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
                  <label>Tags disponibles:</label>
                  <div className="tags-list">
                    {allTags.map((tag) => (
                      <span
                        key={tag}
                        className={`tag-badge ${getItemTags(tagModalHeroId)?.includes(tag) ? "active" : ""}`}
                        onClick={() => {
                          if (tagModalHeroId) {
                            if (getItemTags(tagModalHeroId).includes(tag)) {
                              handleRemoveTag(tagModalHeroId, tag);
                            } else {
                              addTag(tagModalHeroId, tag);
                              success(`Tag "${tag}" añadido`);
                            }
                          }
                        }}
                      >
                        {tag}
                      </span>
                    ))}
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
