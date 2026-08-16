import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { useApi } from "../hooks/useApi";
import { useData } from "../context/DataContext";
import { useFavorites } from "../hooks/useFavorites";
import { useRecentItems } from "../hooks/useRecentItems";
import { useToast } from "../components/common/Toast";
import useDebounce from "../hooks/useDebounce";
import { getItemStats, getItemImageUrl } from "../api/deadlockApi";
import { WinRateIndicator } from "../components/common/StatBar";
import { PageLoader } from "../components/common/LoadingSkeleton";
import ErrorMessage from "../components/common/ErrorMessage";
import Breadcrumb from "../components/common/Breadcrumb";
import Pagination from "../components/common/Pagination";
import ItemCard from "../components/common/ItemCard";
import { exportItems, exportItemsJSON } from "../utils/exportItemsData";
import {
  asArray,
  getItemCategory,
  ITEM_CATEGORY_LABELS,
  readStorageJSONMigrated,
  writeStorageJSON,
} from "../utils/shared";
import { fuzzySearch } from "../utils/fuzzySearch";
import useKeyboardShortcuts from "../hooks/useKeyboardShortcuts";
import { useVirtualScroll } from "../hooks/useVirtualScroll";
import {
  ShoppingIcon,
  SearchIcon,
  StarIcon,
  FilterIcon,
  GridIcon,
  TableIcon,
  DownloadIcon,
  ShareIcon,
  ChevronDownIcon,
  XIcon,
} from "../components/common/Icon";
import "./Items.css";

const TABLE_ROW_HEIGHT = 56;
const TABLE_VIEWPORT_HEIGHT = 560;

const ITEMS_FILTERS_KEY = "deadlockcoach_itemsFilters";
const ITEMS_FILTERS_LEGACY_KEY = "itemsFilters";
const ITEM_FILTER_PRESETS_KEY = "deadlockcoach_itemFilterPresets";
const ITEM_FILTER_PRESETS_LEGACY_KEY = "itemFilterPresets";

const readItemFilters = () =>
  readStorageJSONMigrated(ITEMS_FILTERS_KEY, ITEMS_FILTERS_LEGACY_KEY, {}) || {};
const readItemFilterPresets = () =>
  asArray(readStorageJSONMigrated(ITEM_FILTER_PRESETS_KEY, ITEM_FILTER_PRESETS_LEGACY_KEY, []));

const parsePositivePage = (value) => {
  const page = Number.parseInt(value || "1", 10);
  return Number.isFinite(page) && page > 0 ? page : 1;
};

const getMatches = (stats) => Number(stats?.matches) || 0;
const getWinRate = (stats) => {
  const matches = getMatches(stats);
  return matches > 0 ? ((Number(stats?.wins) || 0) / matches) * 100 : 0;
};

const SORT_OPTIONS = new Set(["winrate", "pickrate", "cost", "name"]);
const VIEW_OPTIONS = new Set(["table", "grid"]);
const CATEGORY_OPTIONS = new Set(["all", "weapon", "vitality", "spirit"]);

const normalizeOption = (value, options, fallback) =>
  options.has(value) ? value : fallback;

const normalizeNumericFilter = (value, { min = 0, max = Number.POSITIVE_INFINITY } = {}) => {
  if (value === "" || value === null || value === undefined) return "";
  const number = Number(value);
  return Number.isFinite(number) && number >= min && number <= max ? String(number) : "";
};

const CATEGORY_BADGE = {
  weapon: "badge-weapon",
  vitality: "badge-vitality",
  spirit: "badge-spirit",
};

export default function Items() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { success, info, error: showError } = useToast();
  const { items, itemsLoading, itemsError, refetchItems } = useData();
  const fetchItemStats = useCallback((opts) => getItemStats({ min_matches: 200 }, opts), []);

  const {
    data: itemStats,
    loading: statsLoading,
    error: statsError,
    refetch: refetchStats,
  } = useApi(fetchItemStats, [fetchItemStats]);
  const { toggleItem, isItemFavorite } = useFavorites();
  const { addRecentItem } = useRecentItems();

  // Read initial state from URL or localStorage
  const getInitialValue = (paramKey, filterKey, defaultValue, isBoolean = false) => {
    const urlVal = searchParams.get(paramKey);
    if (urlVal !== null) {
      if (isBoolean) return urlVal === "true";
      return urlVal;
    }
    const hasUrlParams = searchParams.toString().length > 0;
    if (!hasUrlParams) {
      const filters = readItemFilters();
      if (filters[filterKey] !== undefined) return filters[filterKey];
    }
    return defaultValue;
  };

  const [search, setSearch] = useState(() => getInitialValue("search", "search", ""));
  const debouncedSearch = useDebounce(search, 300);
  const [categoryFilter, setCategoryFilter] = useState(() =>
    normalizeOption(
      getInitialValue("category", "categoryFilter", "all"),
      CATEGORY_OPTIONS,
      "all"
    )
  );
  const [sortBy, setSortBy] = useState(() =>
    normalizeOption(getInitialValue("sort", "sortBy", "winrate"), SORT_OPTIONS, "winrate")
  );
  const [viewMode, setViewMode] = useState(() =>
    normalizeOption(getInitialValue("view", "viewMode", "table"), VIEW_OPTIONS, "table")
  );
  const [page, setPage] = useState(() => parsePositivePage(searchParams.get("page")));
  const [favFilter, setFavFilter] = useState(() =>
    getInitialValue("favorites", "favFilter", false, true)
  );
  const [advancedSearchOpen, setAdvancedSearchOpen] = useState(false);
  const [minWinRate, setMinWinRate] = useState(() =>
    normalizeNumericFilter(getInitialValue("minWinRate", "minWinRate", ""), {
      max: 100,
    })
  );
  const [maxWinRate, setMaxWinRate] = useState(() =>
    normalizeNumericFilter(getInitialValue("maxWinRate", "maxWinRate", ""), {
      max: 100,
    })
  );
  const [minCost, setMinCost] = useState(() =>
    normalizeNumericFilter(getInitialValue("minCost", "minCost", ""))
  );
  const [maxCost, setMaxCost] = useState(() =>
    normalizeNumericFilter(getInitialValue("maxCost", "maxCost", ""))
  );
  const [minMatches, setMinMatches] = useState(() =>
    normalizeNumericFilter(getInitialValue("minMatches", "minMatches", ""))
  );
  const [filterPresets, setFilterPresets] = useState(() => readItemFilterPresets());
  const [selectedPreset, setSelectedPreset] = useState(null);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const exportMenuRef = useRef(null);
  const PAGE_SIZE = viewMode === "grid" ? 24 : 50;

  const currentFiltersKey = `${debouncedSearch}_${categoryFilter}_${sortBy}_${favFilter}_${minWinRate}_${maxWinRate}_${minCost}_${maxCost}_${minMatches}`;
  const prevFiltersKeyRef = useRef(currentFiltersKey);

  useEffect(() => {
    if (currentFiltersKey !== prevFiltersKeyRef.current) {
      prevFiltersKeyRef.current = currentFiltersKey;
      setPage(1);
    }
  }, [currentFiltersKey]);

  const loading = itemsLoading || statsLoading;
  const error = itemsError || statsError;

  // Build stats map
  const statsMap = useMemo(() => {
    const map = {};
    if (itemStats) {
      asArray(itemStats).forEach((s) => {
        map[s.item_id] = s;
      });
    }
    return map;
  }, [itemStats]);

  // Build sorted item list
  const itemList = useMemo(() => {
    if (!items) return [];
    let list = asArray(items).filter(
      (i) =>
        i?.name &&
        i.id &&
        i.type === "upgrade" &&
        i.shopable === true &&
        i.disabled !== true
    );

    // Filter by search (fuzzy: typos and partial matches)
    if (debouncedSearch.trim()) {
      list = fuzzySearch(debouncedSearch, list, (i) => i.name);
    }

    // Filter by category
    if (categoryFilter !== "all") {
      list = list.filter((i) => getItemCategory(i) === categoryFilter);
    }

    // Filter by favorites
    if (favFilter) {
      list = list.filter((i) => isItemFavorite(i.id));
    }

    // Advanced filters
    if (minWinRate || maxWinRate) {
      list = list.filter((i) => {
        const stats = statsMap[i.id];
        if (!stats) return false;
        const matches = Number(stats.matches) || 0;
        if (matches <= 0) return false;
        const wr = ((Number(stats.wins) || 0) / matches) * 100;
        if (minWinRate && wr < parseFloat(minWinRate)) return false;
        if (maxWinRate && wr > parseFloat(maxWinRate)) return false;
        return true;
      });
    }

    if (minCost || maxCost) {
      list = list.filter((i) => {
        const cost = i.cost || 0;
        if (minCost && cost < parseFloat(minCost)) return false;
        if (maxCost && cost > parseFloat(maxCost)) return false;
        return true;
      });
    }

    if (minMatches) {
      list = list.filter((i) => {
        const stats = statsMap[i.id];
        if (!stats) return false;
        return getMatches(stats) >= Number.parseInt(minMatches, 10);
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
        case "cost":
          return (a.cost || 0) - (b.cost || 0);
        default:
          return 0;
      }
    });

    return list;
  }, [
    items,
    debouncedSearch,
    categoryFilter,
    sortBy,
    statsMap,
    favFilter,
    isItemFavorite,
    minWinRate,
    maxWinRate,
    minCost,
    maxCost,
    minMatches,
  ]);

  const totalPages = Math.ceil(itemList.length / PAGE_SIZE);
  const currentPage = Math.min(page, Math.max(totalPages, 1));
  const paginatedItems = itemList.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  // Virtualize the full filtered table (grid view keeps classic pagination)
  const {
    containerRef: tableScrollRef,
    visibleItems: virtualTableRows,
    totalHeight: tableTotalHeight,
    onScroll: onTableScroll,
    scrollToIndex: scrollTableToIndex,
  } = useVirtualScroll(viewMode === "table" ? itemList : [], {
    itemHeight: TABLE_ROW_HEIGHT,
    containerHeight: TABLE_VIEWPORT_HEIGHT,
  });

  // Reset page when filters change (handled directly in render above)

  // Update URL when filters change
  useEffect(() => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (categoryFilter !== "all") params.set("category", categoryFilter);
    if (sortBy !== "winrate") params.set("sort", sortBy);
    if (viewMode !== "table") params.set("view", viewMode);
    if (currentPage > 1) params.set("page", currentPage.toString());
    if (favFilter) params.set("favorites", "true");
    if (minWinRate) params.set("minWinRate", minWinRate);
    if (maxWinRate) params.set("maxWinRate", maxWinRate);
    if (minCost) params.set("minCost", minCost);
    if (maxCost) params.set("maxCost", maxCost);
    if (minMatches) params.set("minMatches", minMatches);
    setSearchParams(params, { replace: true });

    // Persist filters in localStorage
    const filters = {
      search,
      categoryFilter,
      sortBy,
      viewMode,
      favFilter,
      minWinRate,
      maxWinRate,
      minCost,
      maxCost,
      minMatches,
    };
    writeStorageJSON(ITEMS_FILTERS_KEY, filters);
  }, [
    search,
    categoryFilter,
    sortBy,
    viewMode,
    currentPage,
    favFilter,
    minWinRate,
    maxWinRate,
    minCost,
    maxCost,
    minMatches,
    setSearchParams,
  ]);

  // Export functions
  const handleExportCSV = useCallback(() => {
    if (items && itemStats) {
      exportItems(items, statsMap);
    }
  }, [items, itemStats, statsMap]);

  const handleExportJSON = useCallback(() => {
    if (items && itemStats) {
      exportItemsJSON(items, statsMap);
    }
  }, [items, itemStats, statsMap]);

  // Share current view
  const shareCurrentView = useCallback(() => {
    const url = window.location.href;
    navigator.clipboard
      .writeText(url)
      .then(() => {
        success("Enlace con filtros actuales copiado al portapapeles");
      })
      .catch(() => {
        showError("No se pudo copiar el enlace al portapapeles");
      });
  }, [showError, success]);

  // Filter presets
  const saveFilterPreset = useCallback(() => {
    const presetName = prompt("Nombre del preset de filtros:");
    if (!presetName) return;

    const preset = {
      id: Date.now(),
      name: presetName,
      search,
      categoryFilter,
      sortBy,
      favFilter,
      minWinRate,
      maxWinRate,
      minCost,
      maxCost,
      minMatches,
    };

    const savedPresets = readItemFilterPresets();
    savedPresets.push(preset);
    writeStorageJSON(ITEM_FILTER_PRESETS_KEY, savedPresets);
    setFilterPresets(savedPresets);
    success(`Preset "${presetName}" guardado`);
  }, [
    search,
    categoryFilter,
    sortBy,
    favFilter,
    minWinRate,
    maxWinRate,
    minCost,
    maxCost,
    minMatches,
    success,
  ]);

  const loadFilterPreset = useCallback(
    (preset) => {
      setSearch(typeof preset.search === "string" ? preset.search : "");
      setCategoryFilter(normalizeOption(preset.categoryFilter, CATEGORY_OPTIONS, "all"));
      setSortBy(normalizeOption(preset.sortBy, SORT_OPTIONS, "winrate"));
      setFavFilter(Boolean(preset.favFilter));
      setMinWinRate(normalizeNumericFilter(preset.minWinRate, { max: 100 }));
      setMaxWinRate(normalizeNumericFilter(preset.maxWinRate, { max: 100 }));
      setMinCost(normalizeNumericFilter(preset.minCost));
      setMaxCost(normalizeNumericFilter(preset.maxCost));
      setMinMatches(normalizeNumericFilter(preset.minMatches));
      setSelectedPreset(preset.id);
      success(`Preset "${preset.name}" cargado`);
    },
    [success]
  );

  const deleteFilterPreset = useCallback(
    (presetId) => {
      if (window.confirm("¿Estás seguro de que deseas eliminar este preset de filtros?")) {
        const savedPresets = readItemFilterPresets();
        const filtered = savedPresets.filter((p) => p.id !== presetId);
        writeStorageJSON(ITEM_FILTER_PRESETS_KEY, filtered);
        setFilterPresets(filtered);
        if (selectedPreset === presetId) setSelectedPreset(null);
        info("Preset eliminado");
      }
    },
    [selectedPreset, info]
  );

  // Handle item click
  const handleItemClick = useCallback(
    (item) => {
      addRecentItem(item);
    },
    [addRecentItem]
  );

  useKeyboardShortcuts({
    onNextPage: () => {
      if (viewMode === "table") {
        // Jump one viewport (~10 rows) down the virtual table
        const node = tableScrollRef.current;
        if (node) {
          node.scrollBy({ top: TABLE_VIEWPORT_HEIGHT * 0.9, behavior: "smooth" });
        }
        return;
      }
      setPage((p) => Math.min(totalPages, p + 1));
    },
    onPrevPage: () => {
      if (viewMode === "table") {
        const node = tableScrollRef.current;
        if (node) {
          node.scrollBy({ top: -TABLE_VIEWPORT_HEIGHT * 0.9, behavior: "smooth" });
        }
        return;
      }
      setPage((p) => Math.max(1, p - 1));
    },
    onCycleSort: () => {
      const fields = ["winrate", "pickrate", "cost", "name"];
      const nextIndex = (fields.indexOf(sortBy) + 1) % fields.length;
      setSortBy(fields[nextIndex]);
    },
    onToggleView: () => setViewMode((v) => (v === "table" ? "grid" : "table")),
  });

  // Home/End/PageUp/PageDown for virtual table when not typing
  useEffect(() => {
    if (viewMode !== "table") return undefined;

    const onKeyDown = (event) => {
      if (["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName)) return;
      const node = tableScrollRef.current;
      if (event.key === "Home") {
        event.preventDefault();
        scrollTableToIndex(0);
      } else if (event.key === "End") {
        event.preventDefault();
        scrollTableToIndex(Math.max(0, itemList.length - 1));
      } else if (event.key === "PageDown" && node) {
        event.preventDefault();
        node.scrollBy({ top: TABLE_VIEWPORT_HEIGHT * 0.9, behavior: "smooth" });
      } else if (event.key === "PageUp" && node) {
        event.preventDefault();
        node.scrollBy({ top: -TABLE_VIEWPORT_HEIGHT * 0.9, behavior: "smooth" });
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [viewMode, scrollTableToIndex, itemList.length, tableScrollRef]);

  const clearAllFilters = useCallback(() => {
    setSearch("");
    setCategoryFilter("all");
    setFavFilter(false);
    setMinWinRate("");
    setMaxWinRate("");
    setMinCost("");
    setMaxCost("");
    setMinMatches("");
    setSelectedPreset(null);
  }, []);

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

  const hasActiveFilters = Boolean(
    search ||
      sortBy !== "winrate" ||
      categoryFilter !== "all" ||
      favFilter ||
      minWinRate ||
      maxWinRate ||
      minCost ||
      maxCost ||
      minMatches
  );

  const hasItemData = itemList.length > 0 || asArray(items).length > 0;
  const retryItems = () => {
    refetchItems();
    refetchStats();
  };

  if (error && !hasItemData && !loading)
    return (
      <div className="page-content animate-in">
        <ErrorMessage error={error} onRetry={retryItems} />
      </div>
    );

  // Soft loading: only full-page loader when we have no data yet
  if (loading && !hasItemData) return <PageLoader />;

  return (
    <div className="page-content animate-in">
      <Breadcrumb items={[{ label: "Ítems" }]} />
      {error && <ErrorMessage error={error} onRetry={retryItems} />}
      <div className="catalog-header">
        <div className="catalog-heading">
          <h1>
            <ShoppingIcon className="catalog-title-icon" />
            Ítems
          </h1>
          <p>Explora todos los ítems de Deadlock con estadísticas de win rate.</p>
        </div>
        <div className="catalog-actions">
          <span className="catalog-count">
            {itemList.length} ítem{itemList.length === 1 ? "" : "s"}
          </span>
          <div className="catalog-export" ref={exportMenuRef}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setExportMenuOpen((open) => !open)}
              aria-expanded={exportMenuOpen}
              aria-haspopup="menu"
              aria-label="Exportar estadísticas de ítems"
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
                  disabled={!items || !itemStats}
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
                  disabled={!items || !itemStats}
                >
                  JSON
                </button>
              </div>
            )}
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={shareCurrentView}
            aria-label="Copiar enlace de vista actual al portapapeles"
            title="Compartir vista"
          >
            <ShareIcon size={16} />
            Compartir
          </button>
        </div>
      </div>

      <div className="catalog-toolbar">
        <div className="catalog-toolbar-primary">
          <div className="catalog-search-wrap">
            <SearchIcon className="catalog-search-icon" size={16} />
            <input
              type="search"
              className="input catalog-search"
              placeholder="Buscar ítem..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              id="item-search"
              aria-label="Buscar ítem"
            />
          </div>
          <div className="catalog-toolbar-tools">
            <label className="sr-only" htmlFor="items-sort-select">
              Ordenar por
            </label>
            <select
              id="items-sort-select"
              className="input catalog-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="winrate">Tasa de victoria</option>
              <option value="pickrate">Partidas</option>
              <option value="cost">Coste</option>
              <option value="name">Nombre</option>
            </select>
            <div className="catalog-view-toggle" role="group" aria-label="Vista">
              <button
                type="button"
                className={viewMode === "table" ? "is-active" : ""}
                onClick={() => setViewMode("table")}
                aria-label="Vista de tabla"
                aria-pressed={viewMode === "table"}
              >
                <TableIcon size={16} />
              </button>
              <button
                type="button"
                className={viewMode === "grid" ? "is-active" : ""}
                onClick={() => setViewMode("grid")}
                aria-label="Vista de cuadrícula"
                aria-pressed={viewMode === "grid"}
              >
                <GridIcon size={16} />
              </button>
            </div>
          </div>
        </div>

        <div className="catalog-toolbar-filters">
          <div className="catalog-chip-group" role="group" aria-label="Categoría">
            <span className="catalog-chip-label">Categoría</span>
            <button
              type="button"
              className={`catalog-chip ${categoryFilter === "all" ? "is-active" : ""}`}
              onClick={() => setCategoryFilter("all")}
              aria-pressed={categoryFilter === "all"}
            >
              Todos
            </button>
            <button
              type="button"
              className={`catalog-chip catalog-chip--weapon ${categoryFilter === "weapon" ? "is-active" : ""}`}
              onClick={() => setCategoryFilter("weapon")}
              aria-pressed={categoryFilter === "weapon"}
            >
              Arma
            </button>
            <button
              type="button"
              className={`catalog-chip catalog-chip--vitality ${categoryFilter === "vitality" ? "is-active" : ""}`}
              onClick={() => setCategoryFilter("vitality")}
              aria-pressed={categoryFilter === "vitality"}
            >
              Vitalidad
            </button>
            <button
              type="button"
              className={`catalog-chip catalog-chip--spirit ${categoryFilter === "spirit" ? "is-active" : ""}`}
              onClick={() => setCategoryFilter("spirit")}
              aria-pressed={categoryFilter === "spirit"}
            >
              Espíritu
            </button>
          </div>
          <button
            type="button"
            className={`catalog-chip ${favFilter ? "is-active" : ""}`}
            onClick={() => setFavFilter((value) => !value)}
            aria-pressed={favFilter}
          >
            <StarIcon size={14} filled={favFilter} />
            Favoritos
          </button>
        </div>

        <div className="catalog-toolbar-secondary">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setAdvancedSearchOpen((open) => !open)}
            aria-label={
              advancedSearchOpen ? "Ocultar búsqueda avanzada" : "Mostrar búsqueda avanzada"
            }
            title="Búsqueda avanzada"
          >
            <FilterIcon size={14} />
            Avanzada
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={saveFilterPreset}
            aria-label="Guardar filtros actuales como preset"
            title="Guardar filtros como preset"
          >
            Guardar vista
          </button>
          {hasActiveFilters && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={clearAllFilters}
              aria-label="Limpiar todos los filtros"
              title="Limpiar todos los filtros"
            >
              Limpiar filtros
            </button>
          )}
        </div>

        {advancedSearchOpen && (
          <div className="catalog-advanced">
            <div className="advanced-search-grid">
              <div className="advanced-search-field">
                <label htmlFor="items-min-win-rate">Tasa de victoria mínima (%)</label>
                <input
                  id="items-min-win-rate"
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
                <label htmlFor="items-max-win-rate">Tasa de victoria máxima (%)</label>
                <input
                  id="items-max-win-rate"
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
                <label htmlFor="items-min-cost">Coste mínimo</label>
                <input
                  id="items-min-cost"
                  type="number"
                  className="input"
                  placeholder="Ej: 500"
                  value={minCost}
                  onChange={(e) => setMinCost(e.target.value)}
                  min="0"
                />
              </div>
              <div className="advanced-search-field">
                <label htmlFor="items-max-cost">Coste máximo</label>
                <input
                  id="items-max-cost"
                  type="number"
                  className="input"
                  placeholder="Ej: 6000"
                  value={maxCost}
                  onChange={(e) => setMaxCost(e.target.value)}
                  min="0"
                />
              </div>
              <div className="advanced-search-field">
                <label htmlFor="items-min-matches">Partidas mínimas</label>
                <input
                  id="items-min-matches"
                  type="number"
                  className="input"
                  placeholder="Ej: 100"
                  value={minMatches}
                  onChange={(e) => setMinMatches(e.target.value)}
                  min="0"
                />
              </div>
            </div>
          </div>
        )}

        {filterPresets.length > 0 && (
          <div className="catalog-chip-group">
            <span className="catalog-chip-label">Presets</span>
            <button
              type="button"
              className={`catalog-chip ${selectedPreset === null ? "is-active" : ""}`}
              onClick={clearAllFilters}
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
            {selectedPreset && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => deleteFilterPreset(selectedPreset)}
                aria-label="Eliminar preset seleccionado"
              >
                <XIcon size={16} />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Items Display */}
      <h2 className="sr-only">Listado de ítems</h2>
      {viewMode === "table" ? (
        <div className="glass-card items-virtual-table-card">
          <div className="items-table-meta">
            <span>
              {itemList.length.toLocaleString("es-ES")} ítem
              {itemList.length === 1 ? "" : "s"}
            </span>
            <span className="items-table-meta-hint">
              Scroll virtual · <kbd className="items-kbd">PgUp</kbd>/
              <kbd className="items-kbd">PgDn</kbd> · <kbd className="items-kbd">Home</kbd>/
              <kbd className="items-kbd">End</kbd>
            </span>
          </div>
          {itemList.length === 0 ? (
            <div className="items-virtual-empty empty-state">
              <span className="empty-icon" aria-hidden="true">
                🔍
              </span>
              <p className="empty-title">No se encontraron ítems</p>
              <p className="empty-description">
                Prueba a limpiar filtros o cambiar la búsqueda.
              </p>
              <button type="button" className="btn btn-ghost btn-sm" onClick={clearAllFilters}>
                Ver todos los ítems
              </button>
            </div>
          ) : (
            <>
              <div className="items-virtual-table-header" role="row">
                <span className="items-col-rank">#</span>
                <span className="items-col-name">Ítem</span>
                <span className="items-col-cat">Categoría</span>
                <span className="items-col-cost">Coste</span>
                <span className="items-col-wr">Tasa de victoria</span>
                <span className="items-col-matches">Partidas</span>
              </div>
              <div
                ref={tableScrollRef}
                className="items-virtual-table-body"
                style={{ height: TABLE_VIEWPORT_HEIGHT }}
                onScroll={onTableScroll}
                role="list"
                aria-label="Tabla virtual de ítems"
              >
                <div className="items-virtual-table-spacer" style={{ height: tableTotalHeight }}>
                  {virtualTableRows.map(({ item, index, offsetY }) => {
                    const stat = statsMap[item.id];
                    const wr = stat && getMatches(stat) > 0 ? getWinRate(stat) : null;
                    const category = getItemCategory(item);
                    const cat = {
                      name: ITEM_CATEGORY_LABELS[category],
                      badge: CATEGORY_BADGE[category],
                    };
                    return (
                      <div
                        key={item.id}
                        className="items-virtual-row clickable-row"
                        role="listitem"
                        tabIndex={0}
                        aria-label={`Ver ${item.name}`}
                        style={{
                          height: TABLE_ROW_HEIGHT,
                          transform: `translateY(${offsetY}px)`,
                        }}
                        onClick={() => handleItemClick(item)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            handleItemClick(item);
                          }
                        }}
                      >
                        <span className="items-col-rank">#{index + 1}</span>
                        <span className="items-col-name">
                          <span className="item-name-cell">
                            <img
                              src={getItemImageUrl(item)}
                              alt=""
                              className="item-icon"
                              loading="lazy"
                              onError={(e) => {
                                e.target.style.display = "none";
                              }}
                            />
                            <span className="item-name-text">{item.name}</span>
                          </span>
                        </span>
                        <span className="items-col-cat">
                          {cat && <span className={`badge ${cat.badge}`}>{cat.name}</span>}
                        </span>
                        <span className="items-col-cost">{item.cost ?? "—"}</span>
                        <span className="items-col-wr">
                          {wr !== null ? <WinRateIndicator winRate={wr} size="sm" /> : "—"}
                        </span>
                        <span className="items-col-matches">
                          {stat?.matches?.toLocaleString() || "—"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      ) : (
        <>
          <div className="grid-items">
            {paginatedItems.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                stats={statsMap[item.id]}
                onClick={() => handleItemClick(item)}
                showFavorite
                isFavorite={isItemFavorite(item.id)}
                onToggleFavorite={toggleItem}
              />
            ))}
          </div>
          {totalPages > 1 && (
            <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setPage} />
          )}
        </>
      )}

      {viewMode !== "table" && itemList.length === 0 && (
        <div className="empty-state">
          <span className="empty-icon">🔍</span>
          <p className="empty-title">No se encontraron ítems</p>
          <p className="empty-description">No hay ítems que coincidan con tu búsqueda actual</p>

          <div className="empty-state-actions">
            <div className="quick-filters">
              <p className="quick-filters-title">Filtros rápidos:</p>
              <div className="quick-filter-buttons">
                <button type="button" className="btn btn-ghost btn-sm" onClick={clearAllFilters}>
                  Ver todos los ítems
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setSearch("");
                    setCategoryFilter("weapon");
                  }}
                >
                  Arma
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setSearch("");
                    setCategoryFilter("vitality");
                  }}
                >
                  Vitalidad
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setSearch("");
                    setCategoryFilter("spirit");
                  }}
                >
                  Espíritu
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setFavFilter(true);
                  }}
                >
                  ⭐ Favoritos
                </button>
              </div>
            </div>

            <div className="empty-state-tips">
              <p className="empty-tips-title">Consejos:</p>
              <ul>
                <li>Usa la búsqueda para encontrar ítems por nombre</li>
                <li>Filtra por categoría para encontrar el tipo de ítem que necesitas</li>
                <li>Usa la búsqueda avanzada para filtrar por win rate, coste o partidas</li>
                <li>Guarda tus filtros como presets para acceso rápido</li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
