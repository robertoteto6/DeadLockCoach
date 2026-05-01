import { useState, useEffect, useMemo, useRef } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { HomeIcon, SwordIcon, ShoppingIcon, ClipboardIcon, TargetIcon, TrophyIcon, UserIcon, LightningIcon } from '../common/Icon';
import { useApi } from '../../hooks/useApi';
import { useTheme } from '../../hooks/useTheme';
import { useColorblind } from '../../hooks/useColorblind';
import { useRecentHeroes } from '../../hooks/useRecentHeroes';
import { useRecentItems } from '../../hooks/useRecentItems';
import { useSearchHistory } from '../../hooks/useSearchHistory';
import useDebounce from '../../hooks/useDebounce';
import useFocusTrap from '../../hooks/useFocusTrap';
import { getHeroes, getItems, getHeroStats } from '../../api/deadlockApi';
import { getHeroImageUrl, getItemImageUrl } from '../../api/deadlockApi';
import { fuzzySearch, highlightMatch } from '../../utils/fuzzySearch';
import { getHeroRole } from '../../utils/coachingEngine';
import KeyboardShortcuts from '../common/KeyboardShortcuts';
import './Sidebar.css';

const navItems = [
  { path: '/', icon: <HomeIcon />, label: 'Dashboard', keywords: 'inicio home principal' },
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
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [fontSize, setFontSize] = useState(localStorage.getItem('fontSize') || 'normal');
  const [highContrast, setHighContrast] = useState(localStorage.getItem('highContrast') === 'true');
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [tourEnabled, setTourEnabled] = useState(localStorage.getItem('tourEnabled') !== 'false');
  const [tourActive, setTourActive] = useState(false);
  const [hoveredResult, setHoveredResult] = useState(null);
  const { data: heroes } = useApi(() => getHeroes());
  const { data: items } = useApi(() => getItems());
  const { data: heroStats } = useApi(() => getHeroStats());
  const { recentHeroes, removeRecentHero } = useRecentHeroes();
  const { recentItems, removeRecentItem } = useRecentItems();
  const { history: searchHistory, addToHistory, clearHistory, removeFromHistory } = useSearchHistory();
  const { theme, toggleTheme } = useTheme();
  const { colorblindMode, setColorblind } = useColorblind();
  const navigate = useNavigate();
  const location = useLocation();
  const searchModalRef = useFocusTrap(searchOpen);
  const settingsRef = useFocusTrap(settingsOpen);
  const shortcutsRef = useFocusTrap(shortcutsOpen);

  const closeMobile = () => setMobileOpen(false);

  const heroList = heroes ? Object.values(heroes).filter(h => h.name).sort((a, b) => a.name.localeCompare(b.name)) : [];
  const itemList = items ? Object.values(items).filter(i => i.name).sort((a, b) => a.name.localeCompare(b.name)) : [];
  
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

    const pageResults = fuzzySearch(q, navItems, (item) => `${item.label} ${item.keywords}`);
    pageResults.forEach(item => {
      results.push({ type: 'page', item, priority: item._matchScore > 0.9 ? 1 : 2, _matchScore: item._matchScore });
    });

    const heroResults = fuzzySearch(q, heroList, (hero) => hero.name);
    heroResults.forEach(hero => {
      results.push({ type: 'hero', hero, priority: hero._matchScore > 0.9 ? 1 : 3, _matchScore: hero._matchScore });
    });

    const itemResults = fuzzySearch(q, itemList, (item) => item.name);
    itemResults.forEach(item => {
      results.push({ type: 'item', item, priority: item._matchScore > 0.9 ? 2 : 4, _matchScore: item._matchScore });
    });

    return results.sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      return (b._matchScore || 0) - (a._matchScore || 0);
    }).slice(0, 12);
  }, [debouncedSearchQuery, heroList, itemList]);

  const searchSuggestions = useMemo(() => {
    if (!debouncedSearchQuery.trim() || debouncedSearchQuery.length < 2) return [];
    const q = debouncedSearchQuery.toLowerCase().trim();
    const suggestions = new Set();

    heroList.forEach(hero => {
      if (hero.name.toLowerCase().startsWith(q) && suggestions.size < 5) {
        suggestions.add(hero.name);
      }
    });

    itemList.forEach(item => {
      if (item.name.toLowerCase().startsWith(q) && suggestions.size < 8) {
        suggestions.add(item.name);
      }
    });

    return Array.from(suggestions);
  }, [debouncedSearchQuery, heroList, itemList]);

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
    localStorage.setItem('highContrast', !highContrast);
  };

  const handleFontSizeChange = (size) => {
    setFontSize(size);
    localStorage.setItem('fontSize', size);
  };

  const handleTourToggle = () => {
    const newValue = !tourEnabled;
    setTourEnabled(newValue);
    localStorage.setItem('tourEnabled', newValue);
  };

  const startTour = () => {
    setTourActive(true);
    setSettingsOpen(false);
  };

  // Expose tour state to window for Dashboard to use
  useEffect(() => {
    window.tourState = { tourActive, setTourActive, tourEnabled };
    return () => {
      delete window.tourState;
    };
  }, [tourActive, tourEnabled]);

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
        window.gKeyPressed = true;
        window.gKeyTimeout = setTimeout(() => { window.gKeyPressed = false; }, 500);
      }
      
      if (window.gKeyPressed) {
        clearTimeout(window.gKeyTimeout);
        window.gKeyPressed = false;
        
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
      if (window.gKeyTimeout) clearTimeout(window.gKeyTimeout);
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
                <option key={i} value={suggestion} />
              ))}
            </datalist>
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
                            <img src={getHeroImageUrl(hero.id)} alt="" className="search-result-img" />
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
                          <img src={getHeroImageUrl(result.hero.id)} alt="" className="search-result-img" />
                          <span dangerouslySetInnerHTML={{ __html: highlightMatch(searchQuery, result.hero.name) }} />
                          <span className="search-result-type">Héroe</span>
                        </>
                      )}
                      {result.type === 'item' && (
                        <>
                          <img src={getItemImageUrl(result.item.id)} alt="" className="search-result-img" />
                          <span dangerouslySetInnerHTML={{ __html: highlightMatch(searchQuery, result.item.name) }} />
                          <span className="search-result-type">Ítem</span>
                        </>
                      )}
                      {result.type === 'page' && (
                        <>
                          <span className="search-result-icon">{result.item.icon}</span>
                          <span dangerouslySetInnerHTML={{ __html: highlightMatch(searchQuery, result.item.label) }} />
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
                  <img src={getHeroImageUrl(hoveredResult.hero.id)} alt={hoveredResult.hero.name} />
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
            </div>
            <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
              {recentHeroes.length} héroes vistos recientemente
            </div>
          <div className="sidebar-recent-list">
            {recentHeroes.map(hero => (
              <NavLink key={`recent-${hero.id}`} to={`/heroes/${hero.id}`} className={({ isActive }) => `sidebar-recent-item ${isActive ? 'active' : ''}`} onClick={closeMobile} title={hero.name}>
                <img src={getHeroImageUrl(hero.id)} alt={hero.name} className="sidebar-recent-img" />
                <span className="sidebar-recent-name">{hero.name}</span>
              </NavLink>
            ))}
          </div>
        </div>
      )}

      {recentItems.length > 0 && (
        <div className="sidebar-recent">
          <div className="sidebar-recent-header">
            <span className="sidebar-recent-title">Ítems recientes</span>
          </div>
          <div className="sidebar-recent-list">
            {recentItems.map(item => (
              <NavLink key={`recent-item-${item.id}`} to={`/items?search=${encodeURIComponent(item.name)}`} className={({ isActive }) => `sidebar-recent-item ${isActive ? 'active' : ''}`} onClick={closeMobile} title={item.name}>
                <img src={getItemImageUrl(item.id)} alt={item.name} className="sidebar-recent-img" />
                <span className="sidebar-recent-name">{item.name}</span>
              </NavLink>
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
              onClick={startTour}
              disabled={!tourEnabled}
            >
              🎯 Iniciar tour
            </button>
          </div>
        </div>
      )}

      <KeyboardShortcuts isOpen={shortcutsOpen} onClose={() => setShortcutsOpen(false)} modalRef={shortcutsRef} />
    </aside>
    </>
  );
}