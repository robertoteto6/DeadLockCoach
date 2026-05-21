import { useState, useMemo, useEffect, useCallback } from "react";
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
import useKeyboardShortcuts from "../hooks/useKeyboardShortcuts";
import "./Items.css";

const CATEGORY_MAP = {
  0: { name: "Weapon", badge: "badge-weapon", color: "weapon" },
  1: { name: "Vitality", badge: "badge-vitality", color: "vitality" },
  2: { name: "Spirit", badge: "badge-spirit", color: "spirit" },
};

export default function Items() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { success, info } = useToast();
  const { items, itemsLoading, itemsError, refetchItems } = useData();
  const fetchItemStats = useCallback((opts) => getItemStats({ min_matches: 200 }, opts), []);

  const {
    data: itemStats,
    loading: statsLoading,
    error: statsError,
    refetch: refetchStats,
  } = useApi(fetchItemStats, [fetchItemStats]);
  const { favorites, toggleItem, isItemFavorite } = useFavorites();
  const { addRecentItem } = useRecentItems();

  // Read initial state from URL
  const [search, setSearch] = useState(searchParams.get("search") || "");
  const debouncedSearch = useDebounce(search, 300);
  const [categoryFilter, setCategoryFilter] = useState(searchParams.get("category") || "all");
  const [sortBy, setSortBy] = useState(searchParams.get("sort") || "winrate");
  const [viewMode, setViewMode] = useState(searchParams.get("view") || "table");
  const [page, setPage] = useState(parseInt(searchParams.get("page") || "1", 10));
  const [favFilter, setFavFilter] = useState(searchParams.get("favorites") === "true");
  const [advancedSearchOpen, setAdvancedSearchOpen] = useState(false);
  const [minWinRate, setMinWinRate] = useState(searchParams.get("minWinRate") || "");
  const [maxWinRate, setMaxWinRate] = useState(searchParams.get("maxWinRate") || "");
  const [minCost, setMinCost] = useState(searchParams.get("minCost") || "");
  const [maxCost, setMaxCost] = useState(searchParams.get("maxCost") || "");
  const [minMatches, setMinMatches] = useState(searchParams.get("minMatches") || "");
  const [filterPresets, setFilterPresets] = useState(() => {
    try { return JSON.parse(localStorage.getItem("itemFilterPresets") || "[]"); }
    catch { return []; }
  });
  const [selectedPreset, setSelectedPreset] = useState(null);
  const PAGE_SIZE = viewMode === "grid" ? 24 : 50;

  const loading = itemsLoading || statsLoading;
  const error = itemsError || statsError;

  // Build stats map
  const statsMap = useMemo(() => {
    const map = {};
    if (itemStats) {
      itemStats.forEach((s) => {
        map[s.item_id] = s;
      });
    }
    return map;
  }, [itemStats]);

  // Build sorted item list
  const itemList = useMemo(() => {
    if (!items) return [];
    let list = Object.values(items).filter((i) => i.name && i.id);

    // Filter by search
    if (debouncedSearch) {
      const q = debouncedSearch.toLowerCase();
      list = list.filter((i) => i.name.toLowerCase().includes(q));
    }

    // Filter by category
    if (categoryFilter !== "all") {
      list = list.filter((i) => String(i.item_slot_type) === categoryFilter);
    }

    // Filter by favorites
    if (favFilter) {
      list = list.filter((i) => favorites.items.includes(i.id));
    }

    // Advanced filters
    if (minWinRate || maxWinRate) {
      list = list.filter((i) => {
        const stats = statsMap[i.id];
        if (!stats) return false;
        const wr = (stats.wins / stats.matches) * 100;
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
        return stats.matches >= parseInt(minMatches);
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
          return sb.wins / sb.matches - sa.wins / sa.matches;
        case "pickrate":
          return sb.matches - sa.matches;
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
    favorites.items,
    minWinRate,
    maxWinRate,
    minCost,
    maxCost,
    minMatches,
  ]);

  const totalPages = Math.ceil(itemList.length / PAGE_SIZE);
  const paginatedItems = itemList.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // Load persisted filters on mount if no URL params
  useEffect(() => {
    const hasUrlParams = searchParams.toString().length > 0;
    if (hasUrlParams) return;
    try {
      const savedFilters = localStorage.getItem("itemsFilters");
      if (savedFilters) {
        const filters = JSON.parse(savedFilters);
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setSearch(filters.search || "");
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setCategoryFilter(filters.categoryFilter || "all");
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setSortBy(filters.sortBy || "winrate");
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setViewMode(filters.viewMode || "table");
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setFavFilter(filters.favFilter || false);
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setMinWinRate(filters.minWinRate || "");
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setMaxWinRate(filters.maxWinRate || "");
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setMinCost(filters.minCost || "");
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setMaxCost(filters.maxCost || "");
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setMinMatches(filters.minMatches || "");
      }
    } catch { /* ignore */ }
  }, []);

  // Reset page when filters change
  useEffect(() => {
    setPage(1);
    // eslint-disable-next-line react-hooks/set-state-in-effect
  }, [
    debouncedSearch,
    categoryFilter,
    sortBy,
    favFilter,
    minWinRate,
    maxWinRate,
    minCost,
    maxCost,
    minMatches,
  ]);

  // Update URL when filters change
  useEffect(() => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (categoryFilter !== "all") params.set("category", categoryFilter);
    if (sortBy !== "winrate") params.set("sort", sortBy);
    if (viewMode !== "table") params.set("view", viewMode);
    if (page > 1) params.set("page", page.toString());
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
    localStorage.setItem("itemsFilters", JSON.stringify(filters));
  }, [
    search,
    categoryFilter,
    sortBy,
    viewMode,
    page,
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
    navigator.clipboard.writeText(url).then(() => {
      success("Enlace con filtros actuales copiado al portapapeles");
    });
  }, [success]);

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

    const savedPresets = JSON.parse(localStorage.getItem("itemFilterPresets") || "[]");
    savedPresets.push(preset);
    localStorage.setItem("itemFilterPresets", JSON.stringify(savedPresets));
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
      setSearch(preset.search);
      setCategoryFilter(preset.categoryFilter);
      setSortBy(preset.sortBy);
      setFavFilter(preset.favFilter);
      setMinWinRate(preset.minWinRate);
      setMaxWinRate(preset.maxWinRate);
      setMinCost(preset.minCost);
      setMaxCost(preset.maxCost);
      setMinMatches(preset.minMatches);
      setSelectedPreset(preset.id);
      success(`Preset "${preset.name}" cargado`);
    },
    [success]
  );

  const deleteFilterPreset = useCallback(
    (presetId) => {
      if (window.confirm("¿Estás seguro de que deseas eliminar este preset de filtros?")) {
        const savedPresets = JSON.parse(localStorage.getItem("itemFilterPresets") || "[]");
        const filtered = savedPresets.filter((p) => p.id !== presetId);
        localStorage.setItem("itemFilterPresets", JSON.stringify(filtered));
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
    onNextPage: () => setPage((p) => Math.min(totalPages, p + 1)),
    onPrevPage: () => setPage((p) => Math.max(1, p - 1)),
    onCycleSort: () => {
      const fields = ["winrate", "pickrate", "cost", "name"];
      const nextIndex = (fields.indexOf(sortBy) + 1) % fields.length;
      setSortBy(fields[nextIndex]);
    },
    onToggleView: () => setViewMode((v) => (v === "table" ? "grid" : "table")),
  });

  if (loading) return <PageLoader />;
  if (error)
    return (
      <div className="page-content animate-in">
        <ErrorMessage
          error={error}
          onRetry={() => {
            refetchItems();
            refetchStats();
          }}
        />
      </div>
    );

  return (
    <div className="page-content animate-in">
      <Breadcrumb items={[{ label: "Ítems" }]} />
      <div className="page-header">
        <h1>🛒 Ítems</h1>
        <p>Explora todos los ítems de Deadlock con estadísticas de win rate.</p>
      </div>

      {/* Controls */}
      <div className="items-controls">
        <input
          type="text"
          className="input items-search"
          placeholder="🔍 Buscar ítem..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          id="item-search"
        />

        <div className="items-export-buttons">
          {(search ||
            sortBy !== "winrate" ||
            categoryFilter !== "all" ||
            favFilter ||
            minWinRate ||
            maxWinRate ||
            minCost ||
            maxCost ||
            minMatches) && (
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setSearch("");
                setCategoryFilter("all");
                setSortBy("winrate");
                setFavFilter(false);
                setMinWinRate("");
                setMaxWinRate("");
                setMinCost("");
                setMaxCost("");
                setMinMatches("");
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
            disabled={!items || !itemStats}
            aria-label="Exportar estadísticas de ítems a archivo CSV"
            title={loading ? "Cargando datos..." : "Exportar CSV"}
          >
            📥 CSV
          </button>
          <button
            className="btn btn-ghost btn-sm"
            onClick={handleExportJSON}
            disabled={!items || !itemStats}
            aria-label="Exportar estadísticas de ítems a archivo JSON"
            title={loading ? "Cargando datos..." : "Exportar JSON"}
          >
            📄 JSON
          </button>
          <button
            className="btn btn-ghost btn-sm"
            onClick={saveFilterPreset}
            aria-label="Guardar filtros actuales como preset"
            title="Guardar filtros como preset"
          >
            💾 Guardar Preset
          </button>
        </div>

        {advancedSearchOpen && (
          <div className="items-advanced-search glass-card">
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
                <label>Coste Mínimo</label>
                <input
                  type="number"
                  className="input"
                  placeholder="Ej: 500"
                  value={minCost}
                  onChange={(e) => setMinCost(e.target.value)}
                  min="0"
                />
              </div>
              <div className="advanced-search-field">
                <label>Coste Máximo</label>
                <input
                  type="number"
                  className="input"
                  placeholder="Ej: 6000"
                  value={maxCost}
                  onChange={(e) => setMaxCost(e.target.value)}
                  min="0"
                />
              </div>
              <div className="advanced-search-field">
                <label>Partidas Mínimas</label>
                <input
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
          <div className="items-presets">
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
          </div>
        )}

        <div className="items-category-filter">
          <span className="sort-label">Categoría:</span>
          <div className="tabs">
            <button
              className={`tab ${categoryFilter === "all" ? "active" : ""}`}
              onClick={() => setCategoryFilter("all")}
            >
              Todos
            </button>
            <button
              className={`tab ${categoryFilter === "0" ? "active" : ""}`}
              onClick={() => setCategoryFilter("0")}
            >
              ⚔️ Weapon
            </button>
            <button
              className={`tab ${categoryFilter === "1" ? "active" : ""}`}
              onClick={() => setCategoryFilter("1")}
            >
              💚 Vitality
            </button>
            <button
              className={`tab ${categoryFilter === "2" ? "active" : ""}`}
              onClick={() => setCategoryFilter("2")}
            >
              💜 Spirit
            </button>
          </div>
          <span className="filter-count">{itemList.length} ítems</span>
        </div>

        <div className="items-fav-filter">
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={favFilter}
              onChange={(e) => setFavFilter(e.target.checked)}
            />
            <span>Solo favoritos ⭐</span>
          </label>
        </div>

        <div className="items-sort">
          <span className="sort-label">
            Ordenar por <kbd title="Presiona 'S' para cambiar orden" style={{ marginLeft: '4px', fontSize: '0.75em', padding: '1px 5px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '3px', color: 'var(--text-muted)', fontFamily: 'monospace' }}>S</kbd>:
          </span>
          <select className="input" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
            <option value="winrate">Win Rate</option>
            <option value="pickrate">Partidas</option>
            <option value="cost">Coste</option>
            <option value="name">Nombre</option>
          </select>
        </div>

        <div className="items-view-toggle">
          <button
            className={`btn btn-ghost btn-sm ${viewMode === "table" ? "active" : ""}`}
            onClick={() => setViewMode("table")}
            aria-label="Vista de tabla"
          >
            📋
          </button>
          <button
            className={`btn btn-ghost btn-sm ${viewMode === "grid" ? "active" : ""}`}
            onClick={() => setViewMode("grid")}
            aria-label="Vista de cuadrícula"
          >
            ⊞
          </button>
          <kbd title="Presiona 'V' para alternar vista" style={{ marginLeft: '6px', fontSize: '0.75em', padding: '2px 5px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '3px', color: 'var(--text-muted)', fontFamily: 'monospace', alignSelf: 'center' }}>V</kbd>
        </div>
      </div>

      {/* Items Display */}
      {viewMode === "table" ? (
        <div className="glass-card">
          <table className="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Ítem</th>
                <th>Categoría</th>
                <th>Coste</th>
                <th>Win Rate</th>
                <th>Partidas</th>
              </tr>
            </thead>
            <tbody>
              {paginatedItems.map((item, i) => {
                const stat = statsMap[item.id];
                const wr = stat ? (stat.wins / stat.matches) * 100 : null;
                const cat = CATEGORY_MAP[item.item_slot_type];
                const globalIndex = (page - 1) * PAGE_SIZE + i;
                return (
                  <tr key={item.id} className="clickable-row" onClick={() => handleItemClick(item)}>
                    <td data-label="#" style={{ color: "var(--text-muted)" }}>
                      #{globalIndex + 1}
                    </td>
                    <td data-label="Ítem">
                      <div className="item-name-cell">
                        <img
                          src={getItemImageUrl(item)}
                          alt={item.name}
                          className="item-icon"
                          loading="lazy"
                          onError={(e) => {
                            e.target.style.display = "none";
                          }}
                        />
                        <span style={{ fontWeight: 500 }}>{item.name}</span>
                      </div>
                    </td>
                    <td data-label="Categoría">
                      {cat && <span className={`badge ${cat.badge}`}>{cat.name}</span>}
                    </td>
                    <td
                      data-label="Coste"
                      style={{ fontFamily: "var(--font-display)", fontWeight: 600 }}
                    >
                      {item.cost ? `${item.cost}` : "—"}
                    </td>
                    <td data-label="Win Rate">
                      {wr !== null ? <WinRateIndicator winRate={wr} size="sm" /> : "—"}
                    </td>
                    <td
                      data-label="Partidas"
                      style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}
                    >
                      {stat?.matches?.toLocaleString() || "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {totalPages > 1 && (
            <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
          )}
        </div>
      ) : (
        <div className={`grid-items ${viewMode === "compact" ? "grid-compact" : ""}`}>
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
          {totalPages > 1 && (
            <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
          )}
        </div>
      )}

      {itemList.length === 0 && (
        <div className="empty-state">
          <span className="empty-icon">🔍</span>
          <p className="empty-title">No se encontraron ítems</p>
          <p className="empty-description">No hay ítems que coincidan con tu búsqueda actual</p>

          <div className="empty-state-actions">
            <div className="quick-filters">
              <p className="quick-filters-title">Filtros rápidos:</p>
              <div className="quick-filter-buttons">
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setSearch("");
                    setCategoryFilter("all");
                    setFavFilter(false);
                    setMinWinRate("");
                    setMaxWinRate("");
                    setMinCost("");
                    setMaxCost("");
                    setMinMatches("");
                  }}
                >
                  Ver todos los ítems
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setSearch("");
                    setCategoryFilter("0");
                  }}
                >
                  ⚔️ Weapon
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setSearch("");
                    setCategoryFilter("1");
                  }}
                >
                  💚 Vitality
                </button>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setSearch("");
                    setCategoryFilter("2");
                  }}
                >
                  💜 Spirit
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
