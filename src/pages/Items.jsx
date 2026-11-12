import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { useApi } from "../hooks/useApi";
import { useData } from "../context/DataContext";
import { useFavorites } from "../hooks/useFavorites";
import { useRecentItems } from "../hooks/useRecentItems";
import { useToast } from "../components/common/Toast";
import useDebounce from "../hooks/useDebounce";
import useExternalSearchParams from "../hooks/useExternalSearchParams";
import useFocusTrap from "../hooks/useFocusTrap";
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
import { useI18n } from "../i18n/I18nProvider";
import { formatNumber } from "../i18n";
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
  const { t } = useI18n();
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
  const [presetModalOpen, setPresetModalOpen] = useState(false);
  const [presetNameInput, setPresetNameInput] = useState("");
  const [presetToDelete, setPresetToDelete] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const itemDetailRef = useFocusTrap(Boolean(selectedItem));
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const exportMenuRef = useRef(null);
  const PAGE_SIZE = viewMode === "grid" ? 24 : 50;

  const currentFiltersKey = `${debouncedSearch}_${categoryFilter}_${sortBy}_${favFilter}_${minWinRate}_${maxWinRate}_${minCost}_${maxCost}_${minMatches}`;
  const prevFiltersKeyRef = useRef(currentFiltersKey);

  const applySearchParams = useCallback((params) => {
    const nextSearch = params.get("search") || "";
    const nextCategory = normalizeOption(params.get("category"), CATEGORY_OPTIONS, "all");
    const nextSort = normalizeOption(params.get("sort"), SORT_OPTIONS, "winrate");
    const nextFav = params.get("favorites") === "true";
    const nextMinWr = normalizeNumericFilter(params.get("minWinRate"), { max: 100 });
    const nextMaxWr = normalizeNumericFilter(params.get("maxWinRate"), { max: 100 });
    const nextMinCost = normalizeNumericFilter(params.get("minCost"));
    const nextMaxCost = normalizeNumericFilter(params.get("maxCost"));
    const nextMinMatches = normalizeNumericFilter(params.get("minMatches"));
    prevFiltersKeyRef.current = `${nextSearch}_${nextCategory}_${nextSort}_${nextFav}_${nextMinWr}_${nextMaxWr}_${nextMinCost}_${nextMaxCost}_${nextMinMatches}`;
    setSearch(nextSearch);
    setCategoryFilter(nextCategory);
    setSortBy(nextSort);
    setViewMode(normalizeOption(params.get("view"), VIEW_OPTIONS, "table"));
    setFavFilter(nextFav);
    setMinWinRate(nextMinWr);
    setMaxWinRate(nextMaxWr);
    setMinCost(nextMinCost);
    setMaxCost(nextMaxCost);
    setMinMatches(nextMinMatches);
    setPage(parsePositivePage(params.get("page")));
  }, []);

  const markUrlWritten = useExternalSearchParams(searchParams, applySearchParams);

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
    markUrlWritten(params.toString());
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
    markUrlWritten,
    setSearchParams,
  ]);

  // Export functions
  const handleExportCSV = useCallback(() => {
    if (itemList.length) {
      exportItems(itemList, statsMap);
    }
  }, [itemList, statsMap]);

  const handleExportJSON = useCallback(() => {
    if (itemList.length) {
      exportItemsJSON(itemList, statsMap);
    }
  }, [itemList, statsMap]);

  // Share current view
  const shareCurrentView = useCallback(() => {
    const url = window.location.href;
    navigator.clipboard
      .writeText(url)
      .then(() => {
        success(t("itemsPage.shareOk"));
      })
      .catch(() => {
        showError(t("itemsPage.shareFail"));
      });
  }, [showError, success, t]);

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
    setPresetModalOpen(false);
    success(t("itemsPage.presetSaved", { name: presetName }));
  }, [
    t,
    presetNameInput,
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
      success(t("itemsPage.presetLoaded", { name: preset.name }));
    },
    [success, t]
  );

  const deleteFilterPreset = useCallback(() => {
    if (presetToDelete == null) return;
    const savedPresets = readItemFilterPresets();
    const filtered = savedPresets.filter((p) => p.id !== presetToDelete);
    writeStorageJSON(ITEM_FILTER_PRESETS_KEY, filtered);
    setFilterPresets(filtered);
    if (selectedPreset === presetToDelete) setSelectedPreset(null);
    setPresetToDelete(null);
    info(t("itemsPage.presetDeleted"));
  }, [presetToDelete, selectedPreset, info, t]);

  // Handle item click
  const handleItemClick = useCallback(
    (item) => {
      addRecentItem(item);
      setSelectedItem(item);
    },
    [addRecentItem]
  );

  useEffect(() => {
    if (!selectedItem) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setSelectedItem(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedItem]);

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

  const selectedItemStats = selectedItem ? statsMap[selectedItem.id] : null;
  const selectedItemMatches = selectedItem ? getMatches(selectedItemStats) : 0;
  const selectedItemWinRate =
    selectedItem && selectedItemMatches > 0 ? getWinRate(selectedItemStats) : null;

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
      <Breadcrumb items={[{ label: t("nav.items") }]} />
      {error && <ErrorMessage error={error} onRetry={retryItems} />}
      <div className="catalog-header">
        <div className="catalog-heading">
          <h1>
            <ShoppingIcon className="catalog-title-icon" />
            {t("itemsPage.title")}
          </h1>
          <p>{t("itemsPage.subtitle")}</p>
        </div>
        <div className="catalog-actions">
          <span className="catalog-count">
            {itemList.length === 1
              ? t("itemsPage.countOne", { count: itemList.length })
              : t("itemsPage.countMany", { count: itemList.length })}
          </span>
          <div className="catalog-export" ref={exportMenuRef}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setExportMenuOpen((open) => !open)}
              aria-expanded={exportMenuOpen}
              aria-haspopup="menu"
              aria-label={t("itemsPage.exportAria")}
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
                  disabled={loading || !itemList.length}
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
                  disabled={loading || !itemList.length}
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
            aria-label={t("itemsPage.copyViewLink")}
            title={t("itemsPage.shareView")}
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
              placeholder={t("itemsPage.searchPlaceholder")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              id="item-search"
              aria-label={t("itemsPage.searchAria")}
            />
          </div>
          <div className="catalog-toolbar-tools">
            <label className="sr-only" htmlFor="items-sort-select">
              {t("common.sortBy")}
            </label>
            <select
              id="items-sort-select"
              className="input catalog-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="winrate">{t("common.winRate")}</option>
              <option value="pickrate">{t("common.matches")}</option>
              <option value="cost">{t("common.cost")}</option>
              <option value="name">{t("common.name")}</option>
            </select>
            <div className="catalog-view-toggle" role="group" aria-label={t("common.view")}>
              <button
                type="button"
                className={viewMode === "table" ? "is-active" : ""}
                onClick={() => setViewMode("table")}
                aria-label={t("itemsPage.tableView")}
                aria-pressed={viewMode === "table"}
              >
                <TableIcon size={16} />
              </button>
              <button
                type="button"
                className={viewMode === "grid" ? "is-active" : ""}
                onClick={() => setViewMode("grid")}
                aria-label={t("itemsPage.gridView")}
                aria-pressed={viewMode === "grid"}
              >
                <GridIcon size={16} />
              </button>
            </div>
          </div>
        </div>

        <div className="catalog-toolbar-filters">
          <div className="catalog-chip-group" role="group" aria-label={t("itemsPage.category")}>
            <span className="catalog-chip-label">{t("itemsPage.category")}</span>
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
              {t("items.categories.spirit")}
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
            aria-label={t("itemsPage.savePresetAria")}
            title={t("itemsPage.savePresetTitle")}
          >
            Guardar vista
          </button>
          {hasActiveFilters && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={clearAllFilters}
              aria-label={t("itemsPage.clearFiltersAria")}
              title={t("itemsPage.clearFiltersTitle")}
            >
              Limpiar filtros
            </button>
          )}
        </div>

        {advancedSearchOpen && (
          <div className="catalog-advanced">
            <div className="advanced-search-grid">
              <div className="advanced-search-field">
                <label htmlFor="items-min-win-rate">{t("heroesPage.minWr")}</label>
                <input
                  id="items-min-win-rate"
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
                <label htmlFor="items-max-win-rate">{t("heroesPage.maxWr")}</label>
                <input
                  id="items-max-win-rate"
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
                <label htmlFor="items-min-cost">{t("itemsPage.minCost")}</label>
                <input
                  id="items-min-cost"
                  type="number"
                  className="input"
                  placeholder={t("common.example", { value: "500" })}
                  value={minCost}
                  onChange={(e) => setMinCost(e.target.value)}
                  min="0"
                />
              </div>
              <div className="advanced-search-field">
                <label htmlFor="items-max-cost">{t("itemsPage.maxCost")}</label>
                <input
                  id="items-max-cost"
                  type="number"
                  className="input"
                  placeholder={t("common.example", { value: "6000" })}
                  value={maxCost}
                  onChange={(e) => setMaxCost(e.target.value)}
                  min="0"
                />
              </div>
              <div className="advanced-search-field">
                <label htmlFor="items-min-matches">{t("itemsPage.minMatches")}</label>
                <input
                  id="items-min-matches"
                  type="number"
                  className="input"
                  placeholder={t("common.example", { value: "100" })}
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
                onClick={() => setPresetToDelete(selectedPreset)}
                aria-label={t("itemsPage.deletePresetAria")}
              >
                <XIcon size={16} />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Items Display */}
      <h2 className="sr-only">{t("itemsPage.listTitle")}</h2>
      {viewMode === "table" ? (
        <div className="glass-card items-virtual-table-card">
          <div className="items-table-meta">
            <span>
              {itemList.length === 1
                ? t("itemsPage.countOne", { count: formatNumber(itemList.length) })
                : t("itemsPage.countMany", { count: formatNumber(itemList.length) })}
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
              <p className="empty-title">{t("itemsPage.emptyTitle")}</p>
              <p className="empty-description">
                {t("itemsPage.emptyHint")}
              </p>
              <button type="button" className="btn btn-ghost btn-sm" onClick={clearAllFilters}>
                {t("itemsPage.seeAll")}
              </button>
            </div>
          ) : (
            <>
              <div className="items-virtual-table-header" role="row">
                <span className="items-col-rank">#</span>
                <span className="items-col-name">{t("itemsPage.colItem")}</span>
                <span className="items-col-cat">{t("itemsPage.colCategory")}</span>
                <span className="items-col-cost">{t("common.cost")}</span>
                <span className="items-col-wr">{t("common.winRate")}</span>
                <span className="items-col-matches">{t("common.matches")}</span>
              </div>
              <div
                ref={tableScrollRef}
                className="items-virtual-table-body"
                style={{ height: TABLE_VIEWPORT_HEIGHT }}
                onScroll={onTableScroll}
                role="list"
                aria-label={t("itemsPage.tableAria")}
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
                          {formatNumber(stat?.matches)}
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
          <p className="empty-title">{t("itemsPage.emptyTitle")}</p>
          <p className="empty-description">{t("itemsPage.emptySearch")}</p>

          <div className="empty-state-actions">
            <div className="quick-filters">
              <p className="quick-filters-title">{t("itemsPage.quickFilters")}</p>
              <div className="quick-filter-buttons">
                <button type="button" className="btn btn-ghost btn-sm" onClick={clearAllFilters}>
                  {t("itemsPage.seeAll")}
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
                  {t("items.categories.spirit")}
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setFavFilter(true);
                  }}
                >
                  ⭐ {t("common.favorites")}
                </button>
              </div>
            </div>

            <div className="empty-state-tips">
              <p className="empty-tips-title">{t("common.tips")}</p>
              <ul>
                <li>{t("itemsPage.tipName")}</li>
                <li>{t("itemsPage.tipCategory")}</li>
                <li>{t("itemsPage.tipAdvanced")}</li>
                <li>{t("itemsPage.tipPresets")}</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {presetModalOpen && (
        <div className="modal-overlay modal-enter" onClick={() => setPresetModalOpen(false)}>
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={t("itemsPage.savePresetDialog")}
          >
            <div className="modal-header">
              <h3>{t("itemsPage.savePresetTitle")}</h3>
              <button
                className="modal-close"
                onClick={() => setPresetModalOpen(false)}
                aria-label={t("common.close")}
              >
                ✕
              </button>
            </div>
            <div className="modal-body">
              <label htmlFor="item-preset-name-input">{t("common.presetName")}</label>
              <input
                id="item-preset-name-input"
                type="text"
                className="input"
                placeholder={t("itemsPage.presetPlaceholder")}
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

      {selectedItem && (
        <div className="modal-overlay modal-enter" onClick={() => setSelectedItem(null)}>
          <div
            className="modal-content item-detail-modal"
            onClick={(e) => e.stopPropagation()}
            ref={itemDetailRef}
            role="dialog"
            aria-modal="true"
            aria-label={t("itemsPage.itemDetail", { name: selectedItem.name })}
          >
            <div className="modal-header">
              <h3>{selectedItem.name}</h3>
              <button
                className="modal-close"
                onClick={() => setSelectedItem(null)}
                aria-label={t("common.close")}
              >
                ✕
              </button>
            </div>
            <div className="modal-body item-detail-body">
              <div className="item-detail-hero">
                <img
                  src={getItemImageUrl(selectedItem)}
                  alt=""
                  className="item-detail-icon"
                  onError={(e) => {
                    e.target.style.display = "none";
                  }}
                />
                <div>
                  <span className={`badge ${CATEGORY_BADGE[getItemCategory(selectedItem)]}`}>
                    {ITEM_CATEGORY_LABELS[getItemCategory(selectedItem)]}
                  </span>
                  <p className="item-detail-cost">
                    {t("itemsPage.costLine", { cost: selectedItem.cost ?? "—" })}
                  </p>
                </div>
              </div>
              <p className="item-detail-description">
                {selectedItem.description ||
                  selectedItem.desc ||
                  selectedItem.item_description ||
                  t("itemsPage.noDescription")}
              </p>
              <div className="item-detail-stats">
                <div>
                  <span className="item-detail-stat-label">{t("common.winRate")}</span>
                  <strong>
                    {selectedItemWinRate !== null ? (
                      <WinRateIndicator winRate={selectedItemWinRate} size="sm" />
                    ) : (
                      "—"
                    )}
                  </strong>
                </div>
                <div>
                  <span className="item-detail-stat-label">{t("common.matches")}</span>
                  <strong>
                    {selectedItemMatches > 0 ? formatNumber(selectedItemMatches) : "—"}
                  </strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {presetToDelete != null && (
        <div className="modal-overlay modal-enter" onClick={() => setPresetToDelete(null)}>
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={t("itemsPage.deletePreset")}
          >
            <div className="modal-header">
              <h3>{t("common.deletePreset")}</h3>
              <button
                className="modal-close"
                onClick={() => setPresetToDelete(null)}
                aria-label={t("common.close")}
              >
                ✕
              </button>
            </div>
            <div className="modal-body">
              <p>{t("itemsPage.deletePresetBody")}</p>
              <div className="modal-actions">
                <button className="btn btn-ghost" onClick={() => setPresetToDelete(null)}>
                  {t("common.cancel")}
                </button>
                <button className="btn btn-danger" onClick={deleteFilterPreset}>
                  {t("itemsPage.deletePresetBtn")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
