import { useState, useMemo, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useApi } from '../hooks/useApi';
import { useFavorites } from '../hooks/useFavorites';
import { useToast } from '../components/common/Toast';
import useDebounce from '../hooks/useDebounce';
import { getHeroes, getHeroStats } from '../api/deadlockApi';
import HeroCard from '../components/common/HeroCard';
import { HeroCardSkeleton } from '../components/common/LoadingSkeleton';
import ErrorMessage from '../components/common/ErrorMessage';
import Breadcrumb from '../components/common/Breadcrumb';
import Pagination from '../components/common/Pagination';
import Confetti from '../components/common/Confetti';
import { getHeroRole } from '../utils/coachingEngine';
import { exportHeroes, exportHeroesJSON } from '../utils/exportData';
import './Heroes.css';

export default function Heroes() {
  const navigate = useNavigate();
  const { success, info } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: heroes, loading: heroesLoading, error: heroesError, refetch: refetchHeroes } = useApi(() => getHeroes());
  const { data: heroStats, loading: statsLoading, error: statsError, refetch: refetchStats } = useApi(() => getHeroStats());
  const { favorites } = useFavorites();

  // Read initial state from URL
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const debouncedSearch = useDebounce(search, 300);
  const [sortBy, setSortBy] = useState(searchParams.get('sort') || 'winrate');
  const [roleFilter, setRoleFilter] = useState(searchParams.get('role') || 'all');
  const [favFilter, setFavFilter] = useState(searchParams.get('favorites') === 'true');
  const [viewMode, setViewMode] = useState(searchParams.get('view') || 'grid');
  const [page, setPage] = useState(parseInt(searchParams.get('page') || '1', 10));
  const [advancedSearchOpen, setAdvancedSearchOpen] = useState(true);
  const [minWinRate, setMinWinRate] = useState(searchParams.get('minWinRate') || '');
  const [maxWinRate, setMaxWinRate] = useState(searchParams.get('maxWinRate') || '');
  const [minPickRate, setMinPickRate] = useState(searchParams.get('minPickRate') || '');
  const [filterPresets, setFilterPresets] = useState([]);
  const [selectedPreset, setSelectedPreset] = useState(null);
  const [compareMode, setCompareMode] = useState(false);
  const [selectedHeroesForCompare, setSelectedHeroesForCompare] = useState([]);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [confettiTrigger, setConfettiTrigger] = useState(false);
  const PAGE_SIZE = 24;

  // Load persisted filters on mount if no URL params
  useEffect(() => {
    const hasUrlParams = searchParams.toString().length > 0;
    if (!hasUrlParams) {
      try {
        const savedFilters = localStorage.getItem('heroesFilters');
        if (savedFilters) {
          const filters = JSON.parse(savedFilters);
          setSearch(filters.search || '');
          setSortBy(filters.sortBy || 'winrate');
          setRoleFilter(filters.roleFilter || 'all');
          setFavFilter(filters.favFilter || false);
          setViewMode(filters.viewMode || 'grid');
          setMinWinRate(filters.minWinRate || '');
          setMaxWinRate(filters.maxWinRate || '');
          setMinPickRate(filters.minPickRate || '');
        }
      } catch (e) {
        console.error('Failed to load saved filters:', e);
      }
    }
  }, []);

  const loading = heroesLoading || statsLoading;
  const error = heroesError || statsError;

  // Build stats map
  const statsMap = useMemo(() => {
    const map = {};
    if (heroStats) {
      heroStats.forEach(s => { map[s.hero_id] = s; });
    }
    return map;
  }, [heroStats]);

  // Build sorted hero list
  const heroList = useMemo(() => {
    if (!heroes) return [];
    let list = Object.values(heroes).filter(h => h.name && h.id);

    // Filter by role
    if (roleFilter !== 'all') {
      list = list.filter(h => getHeroRole(h.name) === roleFilter);
    }

    // Filter by favorites
    if (favFilter) {
      list = list.filter(h => favorites.heroes.includes(h.id));
    }

    // Filter by search
    if (debouncedSearch) {
      const q = debouncedSearch.toLowerCase();
      list = list.filter(h => h.name.toLowerCase().includes(q));
    }

    // Advanced filters
    if (minWinRate || maxWinRate) {
      list = list.filter(h => {
        const stats = statsMap[h.id];
        if (!stats) return false;
        const wr = (stats.wins / stats.matches) * 100;
        if (minWinRate && wr < parseFloat(minWinRate)) return false;
        if (maxWinRate && wr > parseFloat(maxWinRate)) return false;
        return true;
      });
    }

    if (minPickRate) {
      list = list.filter(h => {
        const stats = statsMap[h.id];
        if (!stats) return false;
        return stats.matches >= parseInt(minPickRate);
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
        case 'winrate':
          return (sb.wins / sb.matches) - (sa.wins / sa.matches);
        case 'pickrate':
          return sb.matches - sa.matches;
        case 'name':
          return a.name.localeCompare(b.name);
        case 'kda': {
          const kdaA = (sa.total_kills + sa.total_assists) / Math.max(sa.total_deaths, 1);
          const kdaB = (sb.total_kills + sb.total_assists) / Math.max(sb.total_deaths, 1);
          return kdaB / sb.matches - kdaA / sa.matches;
        }
        default:
          return 0;
      }
    });

    return list;
  }, [heroes, debouncedSearch, sortBy, roleFilter, favFilter, favorites.heroes, statsMap, minWinRate, maxWinRate, minPickRate]);

  const totalPages = Math.ceil(heroList.length / PAGE_SIZE);
  const paginatedHeroes = heroList.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // Reset page when filters change
  useMemo(() => {
    setPage(1);
  }, [debouncedSearch, sortBy, roleFilter, favFilter, minWinRate, maxWinRate, minPickRate]);

  // Update URL when filters change
  useEffect(() => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (sortBy !== 'winrate') params.set('sort', sortBy);
    if (roleFilter !== 'all') params.set('role', roleFilter);
    if (favFilter) params.set('favorites', 'true');
    if (viewMode !== 'grid') params.set('view', viewMode);
    if (page > 1) params.set('page', page.toString());
    if (minWinRate) params.set('minWinRate', minWinRate);
    if (maxWinRate) params.set('maxWinRate', maxWinRate);
    if (minPickRate) params.set('minPickRate', minPickRate);
    setSearchParams(params, { replace: true });
    
    // Persist filters in localStorage
    const filters = { search, sortBy, roleFilter, favFilter, viewMode, minWinRate, maxWinRate, minPickRate };
    localStorage.setItem('heroesFilters', JSON.stringify(filters));
  }, [search, sortBy, roleFilter, favFilter, viewMode, page, minWinRate, maxWinRate, minPickRate, setSearchParams]);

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
    navigator.clipboard.writeText(url).then(() => {
      success('Enlace con filtros actuales copiado al portapapeles');
    });
  }, [success]);

  const saveFilterPreset = useCallback(() => {
    const presetName = prompt('Nombre del preset de filtros:');
    if (!presetName) return;
    
    const preset = {
      id: Date.now(),
      name: presetName,
      search,
      sortBy,
      roleFilter,
      favFilter,
      minWinRate,
      maxWinRate,
      minPickRate
    };
    
    const savedPresets = JSON.parse(localStorage.getItem('heroFilterPresets') || '[]');
    savedPresets.push(preset);
    localStorage.setItem('heroFilterPresets', JSON.stringify(savedPresets));
    setFilterPresets(savedPresets);
    setConfettiTrigger(true);
    setTimeout(() => setConfettiTrigger(false), 100);
    success(`Preset "${presetName}" guardado`);
  }, [search, sortBy, roleFilter, favFilter, minWinRate, maxWinRate, minPickRate, success]);

  const loadFilterPreset = useCallback((preset) => {
    setSearch(preset.search);
    setSortBy(preset.sortBy);
    setRoleFilter(preset.roleFilter);
    setFavFilter(preset.favFilter);
    setMinWinRate(preset.minWinRate);
    setMaxWinRate(preset.maxWinRate);
    setMinPickRate(preset.minPickRate);
    setSelectedPreset(preset.id);
    success(`Preset "${preset.name}" cargado`);
  }, [success]);

  const deleteFilterPreset = useCallback((presetId) => {
    if (window.confirm('¿Estás seguro de que deseas eliminar este preset de filtros? Esta acción no se puede deshacer.')) {
      const savedPresets = JSON.parse(localStorage.getItem('heroFilterPresets') || '[]');
      const filtered = savedPresets.filter(p => p.id !== presetId);
      localStorage.setItem('heroFilterPresets', JSON.stringify(filtered));
      setFilterPresets(filtered);
      if (selectedPreset === presetId) setSelectedPreset(null);
      info('Preset eliminado');
    }
  }, [selectedPreset, info]);

  const toggleHeroSelection = useCallback((heroId) => {
    setSelectedHeroesForCompare(prev => {
      if (prev.includes(heroId)) {
        return prev.filter(id => id !== heroId);
      }
      if (prev.length >= 4) {
        info('Máximo 4 héroes para comparar');
        return prev;
      }
      return [...prev, heroId];
    });
  }, [info]);

  const handleGoToCompare = useCallback(() => {
    if (selectedHeroesForCompare.length >= 2) {
      navigate(`/compare?heroes=${selectedHeroesForCompare.join(',')}`);
    } else {
      info('Selecciona al menos 2 héroes para comparar');
    }
  }, [selectedHeroesForCompare, navigate, info]);

  const clearCompareSelection = useCallback(() => {
    setSelectedHeroesForCompare([]);
    setCompareMode(false);
  }, []);

  useEffect(() => {
    const savedPresets = JSON.parse(localStorage.getItem('heroFilterPresets') || '[]');
    setFilterPresets(savedPresets);
  }, []);

  if (error) return (
    <div className="page-content animate-in">
      <ErrorMessage error={error} onRetry={() => { refetchHeroes(); refetchStats(); }} />
    </div>
  );

  return (
    <div className="page-content animate-in">
      <Breadcrumb items={[{ label: 'Héroes' }]} />
      <div className="page-header">
        <h1>⚔️ Héroes</h1>
        <p>Explora todos los héroes de Deadlock con estadísticas actualizadas del meta.</p>
      </div>

      {/* Controls */}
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
          {(search || sortBy !== 'winrate' || roleFilter !== 'all' || favFilter || minWinRate || maxWinRate || minPickRate) && (
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setSearch('');
                setSortBy('winrate');
                setRoleFilter('all');
                setFavFilter(false);
                setMinWinRate('');
                setMaxWinRate('');
                setMinPickRate('');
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
            aria-label={advancedSearchOpen ? 'Ocultar búsqueda avanzada' : 'Mostrar búsqueda avanzada'}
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
            title={loading ? 'Cargando datos...' : 'Exportar CSV'}
          >
            📥 CSV
          </button>
          <button
            className="btn btn-ghost btn-sm"
            onClick={handleExportJSON}
            disabled={!heroes || !heroStats}
            aria-label="Exportar estadísticas de héroes a archivo JSON"
            title={loading ? 'Cargando datos...' : 'Exportar JSON'}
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
                className={`tab ${selectedPreset === null ? 'active' : ''}`}
                onClick={() => setSelectedPreset(null)}
              >
                Ninguno
              </button>
              {filterPresets.map(preset => (
                <button
                  key={preset.id}
                  className={`tab ${selectedPreset === preset.id ? 'active' : ''}`}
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

        <div className="heroes-role-filter">
          <span className="sort-label">Rol:</span>
          <div className="tabs">
            {[
              { value: 'all', label: 'Todos' },
              { value: 'carries', label: '⚔️ Carry' },
              { value: 'tanks', label: '🛡️ Tank' },
              { value: 'supports', label: '💚 Support' }
            ].map(role => (
              <button
                key={role.value}
                className={`tab ${roleFilter === role.value ? 'active' : ''}`}
                onClick={() => setRoleFilter(role.value)}
              >
                {role.label}
              </button>
            ))}
          </div>
          <span className="filter-count">{heroList.length} héroes</span>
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
            className={`btn btn-ghost btn-sm ${viewMode === 'grid' ? 'active' : ''}`}
            onClick={() => setViewMode('grid')}
            aria-label="Vista de cuadrícula"
          >
            ⊞
          </button>
          <button
            className={`btn btn-ghost btn-sm ${viewMode === 'compact' ? 'active' : ''}`}
            onClick={() => setViewMode('compact')}
            aria-label="Vista compacta"
          >
            ☰
          </button>
        </div>
      </div>

      {/* Mobile Filters Drawer */}
      {mobileFiltersOpen && (
        <div className="mobile-filters-overlay" onClick={() => setMobileFiltersOpen(false)}>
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
                    { value: 'all', label: 'Todos' },
                    { value: 'carries', label: '⚔️ Carry' },
                    { value: 'tanks', label: '🛡️ Tank' },
                    { value: 'supports', label: '💚 Support' }
                  ].map(role => (
                    <button
                      key={role.value}
                      className={`tab ${roleFilter === role.value ? 'active' : ''}`}
                      onClick={() => { setRoleFilter(role.value); }}
                    >
                      {role.label}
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
                <select className="input" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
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
                    className={`btn btn-ghost btn-sm ${viewMode === 'grid' ? 'active' : ''}`}
                    onClick={() => setViewMode('grid')}
                  >
                    ⊞
                  </button>
                  <button
                    className={`btn btn-ghost btn-sm ${viewMode === 'compact' ? 'active' : ''}`}
                    onClick={() => setViewMode('compact')}
                  >
                    ☰
                  </button>
                </div>
              </div>
              {(search || sortBy !== 'winrate' || roleFilter !== 'all' || favFilter || minWinRate || maxWinRate || minPickRate) && (
                <button 
                  className="btn btn-secondary btn-sm mobile-clear-filters"
                  onClick={() => {
                    setSearch('');
                    setSortBy('winrate');
                    setRoleFilter('all');
                    setFavFilter(false);
                    setMinWinRate('');
                    setMaxWinRate('');
                    setMinPickRate('');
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
        <div className={`grid-heroes ${viewMode === 'compact' ? 'grid-compact' : ''}`}>
          {[...Array(PAGE_SIZE)].map((_, i) => (
            <HeroCardSkeleton key={i} compact={viewMode === 'compact'} />
          ))}
        </div>
      ) : heroList.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">🔍</div>
          <h3 className="empty-title">No se encontraron héroes</h3>
          <p className="empty-description">
            Intenta ajustar los filtros de búsqueda o ver todos los héroes.
          </p>
          <div className="empty-state-actions">
            <button className="btn btn-primary" onClick={() => {
              setSearch('');
              setRoleFilter('all');
              setFavFilter(false);
              setMinWinRate('');
              setMaxWinRate('');
              setMinPickRate('');
            }}>
              Ver todos los héroes
            </button>
            {(search || roleFilter !== 'all' || favFilter) && (
              <button 
                className="btn btn-secondary" 
                onClick={() => {
                  setSearch('');
                  setRoleFilter('all');
                  setFavFilter(false);
                  setMinWinRate('');
                  setMaxWinRate('');
                  setMinPickRate('');
                }}
              >
                Limpiar filtros
              </button>
            )}
          </div>
          <div className="empty-state-suggestions">
            <p>Sugerencias:</p>
            <ul>
              <li>Usa términos más generales en la búsqueda</li>
              <li>Prueba con diferentes roles (Carry, Tank, Support)</li>
              <li>Desactiva el filtro de favoritos para ver todos los héroes</li>
            </ul>
          </div>
        </div>
      ) : (
        <>
          <div className={`grid-heroes ${viewMode === 'compact' ? 'grid-compact' : ''}`}>
            {paginatedHeroes.map(hero => (
              <HeroCard
                key={hero.id}
                hero={hero}
                stats={statsMap[hero.id]}
                onClick={() => navigate(`/heroes/${hero.id}`)}
                showFavorite
                compact={viewMode === 'compact'}
              />
            ))}
          </div>

          {totalPages > 1 && (
            <Pagination
              currentPage={page}
              totalPages={totalPages}
              onPageChange={setPage}
            />
          )}
        </>
      )}
    </div>
  );
}
