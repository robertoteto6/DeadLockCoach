import { useState, useEffect, useMemo, useRef } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { HomeIcon, SwordIcon, ShoppingIcon, ClipboardIcon, TargetIcon, TrophyIcon, UserIcon, LightningIcon, ActivityIcon, RadioIcon } from '../common/Icon';
import { useApi } from '../../hooks/useApi';
import { useTheme } from '../../hooks/useTheme';
import { useColorblind } from '../../hooks/useColorblind';
import { useRecentHeroes } from '../../hooks/useRecentHeroes';
import { useRecentItems } from '../../hooks/useRecentItems';
import { useSearchHistory } from '../../hooks/useSearchHistory';
import { useFavorites } from '../../hooks/useFavorites';
import useDebounce from '../../hooks/useDebounce';
import useFocusTrap from '../../hooks/useFocusTrap';
import { getHeroes, getItems, getHeroStats } from '../../api/deadlockApi';
import { getHeroImageUrl, getItemImageUrl } from '../../api/deadlockApi';
import { fuzzySearch, highlightMatch } from '../../utils/fuzzySearch';
import { getHeroRole } from '../../utils/coachingEngine';
import KeyboardShortcuts from '../common/KeyboardShortcuts';
import ImageWithFallback from '../common/ImageWithFallback';
import { useTourContext } from '../common/TourContext';
import './Sidebar.css';

const navItems = [
  { path: '/', icon: <HomeIcon />, label: 'Dashboard', keywords: 'inicio home principal' },
  { path: '/live-game', icon: <ActivityIcon />, label: 'Juego en Directo', keywords: 'live directo partida activa en vivo' },
  { path: '/active-matches', icon: <RadioIcon />, label: 'Partidas Activas', keywords: 'partidas en vivo espectador active matches' },
  { path: '/heroes', icon: <SwordIcon />, label: 'Héroes', keywords: 'heroes personajes campeones' },
  { path: '/items', icon: <ShoppingIcon />, label: 'Ítems', keywords: 'items objetos equipo' },
  { path: '/builds', icon: <ClipboardIcon />, label: 'Builds', keywords: 'builds configuraciones' },
  { path: '/counter-pick', icon: <TargetIcon />, label: 'Counter-Pick', keywords: 'counter counterpick counters' },
  { path: '/compare', icon: <TrophyIcon />, label: 'Comparador', keywords: 'comparar vs versus comparacion' },
  { path: '/leaderboard', icon: <TrophyIcon />, label: 'Leaderboard', keywords: 'ranking clasificacion top' },
  { path: '/profile', icon: <UserIcon />, label: 'Perfil', keywords: 'perfil jugador stats' },
];

export default function Sidebar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearchQuery = useDebounce(searchQuery, 300);
  const [searchFilterType, setSearchFilterType] = useState('all');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [fontSize, setFontSize] = useState(localStorage.getItem('deadlockcoach_fontSize') || 'normal');
  const [highContrast, setHighContrast] = useState(localStorage.getItem('deadlockcoach_highContrast') === 'true');
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const { tourEnabled, tourActive, setTourActive, toggleTourEnabled, startTour } = useTourContext();
  const [hoveredResult, setHoveredResult] = useState(null);
  const { data: heroes } = useApi((opts) => getHeroes(opts));
  const { data: items } = useApi((opts) => getItems(opts));
  const { data: heroStats } = useApi((opts) => getHeroStats(opts));
  const { recentHeroes, removeRecentHero } = useRecentHeroes();
  const { recentItems, removeRecentItem } = useRecentItems();
  const { history: searchHistory, addToHistory, clearHistory, removeFromHistory } = useSearchHistory();
  const { theme, toggleTheme } = useTheme();
  const { colorblindMode, setColorblind } = useColorblind();
  const { favorites, setCategory, getCategory, getAllCategories, getFavoritesByCategory } = useFavorites();
  const [heroCategoryFilter, setHeroCategoryFilter] = useState('all');
  const [itemCategoryFilter, setItemCategoryFilter] = useState('all');
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [categoryModalType, setCategoryModalType] = useState(null);
  const [categoryModalId, setCategoryModalId] = useState(null);
  const [newCategoryName, setNewCategoryName] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const searchModalRef = useFocusTrap(searchOpen);
  const settingsRef = useFocusTrap(settingsOpen);
  const shortcutsRef = useFocusTrap(shortcutsOpen);
  const gKeyPressedRef = useRef(false);
  const gKeyTimeoutRef = useRef(null);

  const closeMobile = () => setMobileOpen(false);

  const heroList = heroes ? Object.values(heroes).filter(h => h.name).sort((a, b) => a.name.localeCompare(b.name)) : [];
  const itemList = items ? Object.values(items).filter(i => i.name).sort((a, b) => a.name.localeCompare(b.name)) : [];
  
  const heroCategories = getAllCategories('heroes');
  const itemCategories = getAllCategories('items');

  const handleOpenCategoryModal = (type, id) => {
    setCategoryModalType(type);
    setCategoryModalId(id);
    setNewCategoryName(getCategory(type, id) || '');
    setCategoryModalOpen(true);
  };

  const handleSaveCategory = () => {
    if (categoryModalType && categoryModalId) {
      setCategory(categoryModalType, categoryModalId, newCategoryName);
      setCategoryModalOpen(false);
      setNewCategoryName('');
    }
  };

  const filteredRecentHeroes = heroCategoryFilter === 'all' 
    ? recentHeroes 
    : recentHeroes.filter(h => getCategory('heroes', h.id) === heroCategoryFilter);

  const filteredRecentItems = itemCategoryFilter === 'all'
    ? recentItems
    : recentItems.filter(i => getCategory('items', i.id) === itemCategoryFilter);
  
  const statsMap = useMemo(() => {
    const map = {};
    if (heroStats) {
      heroStats.forEach(s => { map[s.hero_id] = s; });
    }
    return map;
  }, [heroStats]);

  const searchResults = useMemo(() => {
    if (!debouncedSearchQuery.trim()) return [];
    const q = debouncedSearchQuery.toLowerCase().trim();
    const results = [];

    // Apply type filter
    if (searchFilterType === 'all' || searchFilterType === 'page') {
      const pageResults = fuzzySearch(q, navItems, (item) => `${item.label} ${item.keywords}`);
      pageResults.forEach(item => {
        results.push({ type: 'page', item, priority: item._matchScore > 0.9 ? 1 : 2, _matchScore: item._matchScore });
      });
    }

    if (searchFilterType === 'all' || searchFilterType === 'hero') {
      const heroResults = fuzzySearch(q, heroList, (hero) => hero.name);
      heroResults.forEach(hero => {
        results.push({ type: 'hero', hero, priority: hero._matchScore > 0.9 ? 1 : 3, _matchScore: hero._matchScore });
      });
    }

    if (searchFilterType === 'all' || searchFilterType === 'item') {
      const itemResults = fuzzySearch(q, itemList, (item) => item.name);
      itemResults.forEach(item => {
        results.push({ type: 'item', item, priority: item._matchScore > 0.9 ? 2 : 4, _matchScore: item._matchScore });
      });
    }

    return results.sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      return (b._matchScore || 0) - (a._matchScore || 0);
    }).slice(0, 12);
  }, [debouncedSearchQuery, heroList, itemList, searchFilterType]);

  const searchSuggestions = useMemo(() => {
    if (!debouncedSearchQuery.trim() || debouncedSearchQuery.length < 2) return [];
    const q = debouncedSearchQuery.toLowerCase().trim();
    const suggestions = [];

    // Priority 1: Search history matches
    searchHistory.forEach(h => {
      if (h.query.toLowerCase().startsWith(q) && !suggestions.includes(h.query)) {
        suggestions.push({ text: h.query, type: 'history', icon: '🕐' });
      }
    });

    // Priority 2: Recent heroes/items matches
    recentHeroes.forEach(hero => {
      if (hero.name.toLowerCase().startsWith(q) && !suggestions.find(s => s.text === hero.name)) {
        suggestions.push({ text: hero.name, type: 'recent', icon: '⭐', heroId: hero.id });
      }
    });

    recentItems.forEach(item => {
      if (item.name.toLowerCase().startsWith(q) && !suggestions.find(s => s.text === item.name)) {
        suggestions.push({ text: item.name, type: 'recent', icon: '⭐', itemId: item.id });
      }
    });

    // Priority 3: All heroes (sorted by win rate if available)
    const heroesWithStats = heroList.map(hero => ({
      ...hero,
      winRate: statsMap[hero.id] ? (statsMap[hero.id].wins / statsMap[hero.id].matches) * 100 : 0
    })).sort((a, b) => b.winRate - a.winRate);

    heroesWithStats.forEach(hero => {
      if (hero.name.toLowerCase().startsWith(q) && !suggestions.find(s => s.text === hero.name) && suggestions.length < 8) {
        suggestions.push({ text: hero.name, type: 'hero', icon: '⚔️', heroId: hero.id, winRate: hero.winRate });
      }
    });

    // Priority 4: All items
    itemList.forEach(item => {
      if (item.name.toLowerCase().startsWith(q) && !suggestions.find(s => s.text === item.name) && suggestions.length < 12) {
        suggestions.push({ text: item.name, type: 'item', icon: '🛒', itemId: item.id });
      }
    });

    return suggestions.slice(0, 10);
  }, [debouncedSearchQuery, heroList, itemList, searchHistory, recentHeroes, recentItems, statsMap]);

  useEffect(() => {
    setSelectedIndex(-1);
  }, [searchQuery, searchResults.length]);

  useEffect(() => {
    document.documentElement.style.fontSize = fontSize === 'small' ? '14px' : fontSize === 'large' ? '18px' : '16px';
  }, [fontSize]);

  useEffect(() => {
    if (highContrast) {
      document.documentElement.setAttribute('data-high-contrast', 'true');
    } else {
      document.documentElement.removeAttribute('data-high-contrast');
    }
  }, [highContrast]);

  const handleContrastToggle = () => {
    setHighContrast(!highContrast);
    localStorage.setItem('deadlockcoach_highContrast', !highContrast);
  };

  const handleFontSizeChange = (size) => {
    setFontSize(size);
    localStorage.setItem('deadlockcoach_fontSize', size);
  };

  const handleTourToggle = () => {
    toggleTourEnabled();
  };

  const handleStartTour = () => {
    startTour();
    setSettingsOpen(false);
  };

  const handleHeroSelect = (heroId) => {
    const hero = heroList.find(h => h.id === heroId);
    if (hero) {
      addToHistory(searchQuery, { type: 'hero', id: heroId, name: hero.name });
    }
    navigate(`/heroes/${heroId}`);
    setSearchOpen(false);
    setSearchQuery('');
    closeMobile();
  };

  const handleItemSelect = (itemId) => {
    const item = itemList.find(i => i.id === itemId);
    if (item) {
      addToHistory(searchQuery, { type: 'item', id: itemId, name: item.name });
    }
    navigate(`/items?search=${encodeURIComponent(item?.name || '')}`);
    setSearchOpen(false);
    setSearchQuery('');
    closeMobile();
  };

  const handlePageSelect = (path) => {
    const page = navItems.find(n => n.path === path);
    if (page) {
      addToHistory(searchQuery, { type: 'page', path, label: page.label });
    }
    navigate(path);
    setSearchOpen(false);
    setSearchQuery('');
    closeMobile();
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setSearchOpen(prev => !prev);
      }
      if (e.key === '/' && !searchOpen && !['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) {
        e.preventDefault();
        setSearchOpen(true);
      }
      if (e.key === 'Escape' && searchOpen) {
        setSearchOpen(false);
        setSelectedIndex(-1);
      }
      if (e.key === 'Escape' && shortcutsOpen) {
        setShortcutsOpen(false);
      }
      if (e.key === '?' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        setShortcutsOpen(prev => !prev);
      }
      
      if (searchOpen) {
        const resultsCount = searchQuery.trim() ? searchResults.length : searchHistory.length + recentHeroes.length;
        
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setSelectedIndex(prev => (prev + 1) % resultsCount);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          setSelectedIndex(prev => prev <= 0 ? resultsCount - 1 : prev - 1);
        } else if (e.key === 'Enter' && selectedIndex >= 0) {
          e.preventDefault();
          if (searchQuery.trim() && searchResults[selectedIndex]) {
            const result = searchResults[selectedIndex];
            if (result.type === 'hero') handleHeroSelect(result.hero.id);
            else if (result.type === 'item') handleItemSelect(result.item.id);
            else handlePageSelect(result.item.path);
          } else if (!searchQuery.trim()) {
            if (selectedIndex < searchHistory.length) {
              const h = searchHistory[selectedIndex];
              setSearchQuery(h.query);
              if (h.result?.type === 'hero') handleHeroSelect(h.result.id);
              else if (h.result?.type === 'item') handleItemSelect(h.result.id);
              else if (h.result?.type === 'page') handlePageSelect(h.result.path);
            } else {
              const recentIndex = selectedIndex - searchHistory.length;
              if (recentHeroes[recentIndex]) handleHeroSelect(recentHeroes[recentIndex].id);
            }
          }
        }
      }
      
      if (e.key === 'g') {
        gKeyPressedRef.current = true;
        gKeyTimeoutRef.current = setTimeout(() => { gKeyPressedRef.current = false; }, 500);
      }

      if (gKeyPressedRef.current) {
        clearTimeout(gKeyTimeoutRef.current);
        gKeyPressedRef.current = false;

        switch (e.key.toLowerCase()) {
          case 'h': navigate('/heroes'); break;
          case 'd': navigate('/'); break;
          case 'i': navigate('/items'); break;
          case 'b': navigate('/builds'); break;
          case 'c': navigate('/counter-pick'); break;
          case 'l': navigate('/leaderboard'); break;
          case 'p': navigate('/profile'); break;
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (gKeyTimeoutRef.current) clearTimeout(gKeyTimeoutRef.current);
    };
  }, [searchOpen, searchQuery, searchResults, searchHistory, recentHeroes, selectedIndex, navigate]);

  return (
    <>
      <button className="sidebar-hamburger" onClick={() => setMobileOpen(true)} aria-label="Abrir menú de navegación" aria-expanded={mobileOpen}>
        <span className="hamburger-line" />
        <span className="hamburger-line" />
        <span className="hamburger-line" />
      </button>
      {mobileOpen && <div className="sidebar-overlay" onClick={closeMobile} aria-label="Cerrar menú" role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') closeMobile(); }} />}
      
      <button className="sidebar-search-trigger" onClick={() => setSearchOpen(true)} aria-label="Búsqueda rápida">
        <span>🔍</span>
        <span>Búsqueda rápida</span>
        <span className="search-shortcut">/</span>
      </button>

      {searchOpen && (
        <div className="sidebar-search-modal" onClick={() => setSearchOpen(false)}>
          <div className="search-modal-content" onClick={(e) => e.stopPropagation()} ref={searchModalRef} role="dialog" aria-modal="true" aria-label="Búsqueda">
            <input type="text" className="input search-modal-input" placeholder="Buscar héroes, ítems o páginas..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} autoFocus aria-label="Buscar héroes, ítems o páginas" list="search-suggestions" />
            <datalist id="search-suggestions">
              {searchSuggestions.map((suggestion, i) => (
                <option key={i} value={typeof suggestion === 'string' ? suggestion : suggestion.text}>
                  {typeof suggestion === 'string' ? suggestion : `${suggestion.icon} ${suggestion.text}${suggestion.winRate ? ` (${suggestion.winRate.toFixed(1)}%)` : ''}`}
                </option>
              ))}
            </datalist>
            <div className="search-type-filters">
              <button
                className={`search-type-filter ${searchFilterType === 'all' ? 'active' : ''}`}
                onClick={() => setSearchFilterType('all')}
                aria-label="Mostrar todos los resultados"
              >
                Todos
              </button>
              <button
                className={`search-type-filter ${searchFilterType === 'hero' ? 'active' : ''}`}
                onClick={() => setSearchFilterType('hero')}
                aria-label="Mostrar solo héroes"
              >
                ⚔️ Héroes
              </button>
              <button
                className={`search-type-filter ${searchFilterType === 'item' ? 'active' : ''}`}
                onClick={() => setSearchFilterType('item')}
                aria-label="Mostrar solo ítems"
              >
                🛒 Ítems
              </button>
              <button
                className={`search-type-filter ${searchFilterType === 'page' ? 'active' : ''}`}
                onClick={() => setSearchFilterType('page')}
                aria-label="Mostrar solo páginas"
              >
                📄 Páginas
              </button>
            </div>
            <div className="search-results">
              {!searchQuery.trim() && (
                <>
                  {searchHistory.length > 0 && (
                    <>
                      <div className="search-section-title">
                        Historial de búsqueda
                        <button className="search-clear-history" onClick={(e) => { e.stopPropagation(); clearHistory(); }} aria-label="Limpiar historial">Limpiar</button>
                      </div>
                      {searchHistory.map((h, i) => (
                        <div key={`history-${i}`} className={`search-result-item search-result-history ${selectedIndex === i ? 'search-result-selected' : ''}`} onClick={() => { setSearchQuery(h.query); if (h.result?.type === 'hero') handleHeroSelect(h.result.id); else if (h.result?.type === 'item') handleItemSelect(h.result.id); else if (h.result?.type === 'page') handlePageSelect(h.result.path); }} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') { setSearchQuery(h.query); } }}>
                          <span className="search-result-icon">🕐</span>
                          <span>{h.query}</span>
                          <button className="search-history-remove" onClick={(e) => { e.stopPropagation(); removeFromHistory(h.query); }} aria-label={`Eliminar ${h.query} del historial`}>✕</button>
                        </div>
                      ))}
                    </>
                  )}
                  {recentHeroes.length > 0 && (
                    <>
                      <div className="search-section-title">Vistos recientemente</div>
                      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
                        {recentHeroes.length} héroes vistos recientemente
                      </div>
                      {recentHeroes.map((hero, i) => {
                        const historyOffset = searchHistory.length;
                        return (
                          <div key={`recent-${hero.id}`} className={`search-result-item ${selectedIndex === historyOffset + i ? 'search-result-selected' : ''}`} onClick={() => handleHeroSelect(hero.id)} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') handleHeroSelect(hero.id); }}>
                            <ImageWithFallback src={getHeroImageUrl(hero)} alt="" className="search-result-img" fallbackIcon="⚔️" />
                            <span>{hero.name}</span>
                            <span className="search-result-type">Héroe</span>
                          </div>
                        );
                      })}
                    </>
                  )}
                </>
              )}
              {searchQuery.trim() && (
                <>
                  <div className="search-section-title">Resultados<span className="search-result-count">{searchResults.length} encontrados</span></div>
                  <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
                    {searchResults.length} resultados encontrados para "{searchQuery}"
                  </div>
                  {searchResults.length === 0 && (
                    <div className="search-empty">
                      <p>No se encontraron resultados para "{searchQuery}"</p>
                      <p className="search-suggestion">Intenta con términos más generales o verifica la ortografía</p>
                    </div>
                  )}
                  {searchResults.map((result, i) => (
                    <div 
                      key={`${result.type}-${i}`} 
                      className={`search-result-item search-result-${result.type} ${selectedIndex === i ? 'search-result-selected' : ''}`} 
                      onClick={() => { if (result.type === 'hero') handleHeroSelect(result.hero.id); else if (result.type === 'item') handleItemSelect(result.item.id); else handlePageSelect(result.item.path); }} 
                      role="button" 
                      tabIndex={0} 
                      onKeyDown={(e) => { if (e.key === 'Enter') { if (result.type === 'hero') handleHeroSelect(result.hero.id); else if (result.type === 'item') handleItemSelect(result.item.id); else handlePageSelect(result.item.path); } }}
                      onMouseEnter={() => setHoveredResult(result)}
                      onMouseLeave={() => setHoveredResult(null)}
                    >
                      {result.type === 'hero' && (
                        <>
                          <ImageWithFallback src={getHeroImageUrl(result.hero)} alt="" className="search-result-img" fallbackIcon="⚔️" />
                          <span>{highlightMatch(searchQuery, result.hero.name).map((f, i) => f.highlight ? <mark key={i}>{f.text}</mark> : <span key={i}>{f.text}</span>)}</span>
                          <span className="search-result-type">Héroe</span>
                        </>
                      )}
                      {result.type === 'item' && (
                        <>
                          <ImageWithFallback src={getItemImageUrl(result.item)} alt="" className="search-result-img" fallbackIcon="📦" />
                          <span>{highlightMatch(searchQuery, result.item.name).map((f, i) => f.highlight ? <mark key={i}>{f.text}</mark> : <span key={i}>{f.text}</span>)}</span>
                          <span className="search-result-type">Ítem</span>
                        </>
                      )}
                      {result.type === 'page' && (
                        <>
                          <span className="search-result-icon">{result.item.icon}</span>
                          <span>{highlightMatch(searchQuery, result.item.label).map((f, i) => f.highlight ? <mark key={i}>{f.text}</mark> : <span key={i}>{f.text}</span>)}</span>
                          <span className="search-result-type">Página</span>
                        </>
                      )}
                    </div>
                  ))}
                </>
              )}
            </div>
            <div className="search-footer">
              <span className="search-hint">Presiona <kbd>Esc</kbd> para cerrar</span>
              <span className="search-hint">Busca héroes, ítems y páginas</span>
            </div>
            {hoveredResult && hoveredResult.type === 'hero' && (
              <div className="search-result-preview">
                <div className="preview-header">
                  <ImageWithFallback src={getHeroImageUrl(hoveredResult.hero)} alt={hoveredResult.hero.name} fallbackIcon="⚔️" style={{ width: '48px', height: '48px' }} />
                  <div>
                    <h4>{hoveredResult.hero.name}</h4>
                    <span className="preview-role">{getHeroRole(hoveredResult.hero.name)}</span>
                  </div>
                </div>
                <div className="preview-stats">
                  {statsMap[hoveredResult.hero.id] && (() => {
                    const stats = statsMap[hoveredResult.hero.id];
                    const winRate = ((stats.wins / stats.matches) * 100).toFixed(1);
                    const kda = ((stats.total_kills + stats.total_assists) / Math.max(stats.total_deaths, 1)).toFixed(2);
                    return (
                      <>
                        <div className="preview-stat">
                          <span className="preview-stat-label">Win Rate</span>
                          <span className={`preview-stat-value ${parseFloat(winRate) >= 50 ? 'positive' : 'negative'}`}>{winRate}%</span>
                        </div>
                        <div className="preview-stat">
                          <span className="preview-stat-label">KDA</span>
                          <span className="preview-stat-value">{kda}</span>
                        </div>
                        <div className="preview-stat">
                          <span className="preview-stat-label">Partidas</span>
                          <span className="preview-stat-value">{stats.matches.toLocaleString()}</span>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <aside className={`sidebar${mobileOpen ? ' sidebar-open' : ''}`} aria-label="Navegación principal">
      <div className="sidebar-brand">
        <div className="brand-icon"><LightningIcon /></div>
        <div className="brand-text">
          <span className="brand-name">Deadlock</span>
          <span className="brand-sub">Coach</span>
        </div>
      </div>

        {recentHeroes.length > 0 && (
          <div className="sidebar-recent">
            <div className="sidebar-recent-header">
              <span className="sidebar-recent-title">Héroes recientes</span>
              <button 
                className="sidebar-category-filter-btn" 
                onClick={() => setHeroCategoryFilter(heroCategoryFilter === 'all' ? '' : 'all')}
                title="Filtrar por categoría"
              >
                🏷️
              </button>
            </div>
            {heroCategoryFilter !== 'all' && (
              <div className="sidebar-category-filters">
                <button 
                  className={`sidebar-category-tab ${heroCategoryFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setHeroCategoryFilter('all')}
                >
                  Todos
                </button>
                {heroCategories.map(cat => (
                  <button 
                    key={cat}
                    className={`sidebar-category-tab ${heroCategoryFilter === cat ? 'active' : ''}`}
                    onClick={() => setHeroCategoryFilter(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}
            <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
              {filteredRecentHeroes.length} héroes vistos recientemente
            </div>
          <div className="sidebar-recent-list">
            {filteredRecentHeroes.map(hero => (
              <div key={`recent-${hero.id}`} className="sidebar-recent-item-with-category">
                <NavLink to={`/heroes/${hero.id}`} className={({ isActive }) => `sidebar-recent-item ${isActive ? 'active' : ''}`} onClick={closeMobile} title={hero.name}>
                  <ImageWithFallback src={getHeroImageUrl(hero)} alt={hero.name} className="sidebar-recent-img" fallbackIcon="⚔️" />
                  <span className="sidebar-recent-name">{hero.name}</span>
                </NavLink>
                <div className="sidebar-recent-actions">
                  <button
                    className="sidebar-set-category-btn"
                    onClick={() => handleOpenCategoryModal('heroes', hero.id)}
                    title={getCategory('heroes', hero.id) || 'Asignar categoría'}
                  >
                    {getCategory('heroes', hero.id) || '🏷️'}
                  </button>
                  <button
                    className="sidebar-recent-remove"
                    onClick={() => removeRecentHero(hero.id)}
                    title="Eliminar de recientes"
                    aria-label={`Eliminar ${hero.name} de recientes`}
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {recentItems.length > 0 && (
        <div className="sidebar-recent">
          <div className="sidebar-recent-header">
            <span className="sidebar-recent-title">Ítems recientes</span>
            <button 
              className="sidebar-category-filter-btn" 
              onClick={() => setItemCategoryFilter(itemCategoryFilter === 'all' ? '' : 'all')}
              title="Filtrar por categoría"
            >
              🏷️
            </button>
          </div>
          {itemCategoryFilter !== 'all' && (
            <div className="sidebar-category-filters">
              <button 
                className={`sidebar-category-tab ${itemCategoryFilter === 'all' ? 'active' : ''}`}
                onClick={() => setItemCategoryFilter('all')}
              >
                Todos
              </button>
              {itemCategories.map(cat => (
                <button 
                  key={cat}
                  className={`sidebar-category-tab ${itemCategoryFilter === cat ? 'active' : ''}`}
                  onClick={() => setItemCategoryFilter(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
          <div className="sidebar-recent-list">
            {filteredRecentItems.map(item => (
              <div key={`recent-item-${item.id}`} className="sidebar-recent-item-with-category">
                <NavLink to={`/items?search=${encodeURIComponent(item.name)}`} className={({ isActive }) => `sidebar-recent-item ${isActive ? 'active' : ''}`} onClick={closeMobile} title={item.name}>
                  <ImageWithFallback src={getItemImageUrl(item)} alt={item.name} className="sidebar-recent-img" fallbackIcon="📦" />
                  <span className="sidebar-recent-name">{item.name}</span>
                </NavLink>
                <button 
                  className="sidebar-set-category-btn"
                  onClick={() => handleOpenCategoryModal('items', item.id)}
                  title={getCategory('items', item.id) || 'Asignar categoría'}
                >
                  {getCategory('items', item.id) || '🏷️'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <nav className="sidebar-nav">
        {navItems.map((item) => (
          <NavLink key={item.path} to={item.path} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} end={item.path === '/'} onClick={closeMobile}>
            <span className="nav-icon" aria-hidden="true">{item.icon}</span>
            <span className="nav-label">{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">
        <div className="sidebar-footer-badge">
          <span className="footer-dot"></span>
          <span>Deadlock API</span>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button className="theme-toggle-btn" onClick={() => setShortcutsOpen(true)} aria-label="Ver atajos de teclado" title="Atajos de teclado">⌨️</button>
          <button className="theme-toggle-btn" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}>{theme === 'dark' ? '☀️' : '🌙'}</button>
          <button className="theme-toggle-btn" onClick={() => setSettingsOpen(!settingsOpen)} aria-label="Configuración de accesibilidad">⚙️</button>
        </div>
      </div>

      {settingsOpen && (
        <div className="settings-dropdown" ref={settingsRef} role="dialog" aria-modal="true" aria-label="Configuración de accesibilidad">
          <h4>Accesibilidad</h4>
          <div className="settings-section">
            <label>Modo daltónico:</label>
            <select className="input settings-select" value={colorblindMode} onChange={(e) => setColorblind(e.target.value)}>
              <option value="none">Normal</option>
              <option value="protanopia">Protanopia (sin rojo)</option>
              <option value="deuteranopia">Deuteranopia (sin verde)</option>
              <option value="tritanopia">Tritanopia (sin azul)</option>
              <option value="achromatopsia">Monocromático</option>
            </select>
          </div>
          <div className="settings-section">
            <label>Tamaño de fuente:</label>
            <div className="font-size-controls">
              <button 
                className={`btn btn-ghost btn-sm ${fontSize === 'small' ? 'active' : ''}`}
                onClick={() => handleFontSizeChange('small')}
              >
                A-
              </button>
              <button 
                className={`btn btn-ghost btn-sm ${fontSize === 'normal' ? 'active' : ''}`}
                onClick={() => handleFontSizeChange('normal')}
              >
                A
              </button>
              <button 
                className={`btn btn-ghost btn-sm ${fontSize === 'large' ? 'active' : ''}`}
                onClick={() => handleFontSizeChange('large')}
              >
                A+
              </button>
            </div>
          </div>
          <div className="settings-section">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={highContrast}
                onChange={handleContrastToggle}
              />
              <span>Alto contraste</span>
            </label>
          </div>
          <div className="settings-section">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={tourEnabled}
                onChange={handleTourToggle}
              />
              <span>Habilitar tour</span>
            </label>
          </div>
          <div className="settings-section">
            <button 
              className="btn btn-primary btn-sm" 
              onClick={handleStartTour}
              disabled={!tourEnabled}
            >
              🎯 Iniciar tour
            </button>
          </div>
        </div>
      )}

      <KeyboardShortcuts isOpen={shortcutsOpen} onClose={() => setShortcutsOpen(false)} modalRef={shortcutsRef} />

      {/* Category Modal */}
      {categoryModalOpen && (
        <div className="modal-overlay" onClick={() => setCategoryModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>🏷️ Asignar Categoría</h3>
              <button className="modal-close" onClick={() => setCategoryModalOpen(false)}>✕</button>
            </div>
            <div className="modal-body">
              <label>Nombre de la categoría:</label>
              <input
                type="text"
                className="input"
                placeholder="Ej: Meta, Para probar, Favoritos..."
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                autoFocus
                list="existing-categories"
              />
              <datalist id="existing-categories">
                {(categoryModalType === 'heroes' ? heroCategories : itemCategories).map(cat => (
                  <option key={cat} value={cat} />
                ))}
              </datalist>
              <div className="modal-actions">
                <button className="btn btn-secondary" onClick={() => setCategoryModalOpen(false)}>
                  Cancelar
                </button>
                <button className="btn btn-primary" onClick={handleSaveCategory}>
                  Guardar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </aside>
    </>
  );
}