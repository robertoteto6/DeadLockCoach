import { useApi } from '../hooks/useApi';
import { useMetaNotifications } from '../hooks/useMetaNotifications';
import { getPatches } from '../api/deadlockApi';
import { useData } from '../context/DataContext';
import { analyzeWinRate, getGeneralTips, getHeroRole } from '../utils/coachingEngine';
import { PageLoader } from '../components/common/LoadingSkeleton';
import ErrorMessage from '../components/common/ErrorMessage';
import Breadcrumb from '../components/common/Breadcrumb';
import Tour from '../components/common/Tour';
import { useToast } from '../components/common/Toast';
import { useNavigate } from 'react-router-dom';
import { useState, useMemo, useCallback } from 'react';
import { useTourContext } from '../components/common/TourContext';
import './Dashboard.css';

  const DASHBOARD_WIDGET_ORDER_KEY = 'deadlockcoach_dashboardWidgetOrder';
  const DEFAULT_WIDGET_ORDER = ['tierList', 'tips', 'patches'];

  const readStoredValue = (key, fallback) => {
  if (typeof window === 'undefined') return fallback;

  try {
    const value = window.localStorage.getItem(key);
    return value ?? fallback;
  } catch {
    return fallback;
  }
};

  const readStoredJson = (key, fallback) => {
  if (typeof window === 'undefined') return fallback;

  try {
    const value = window.localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
};

  const formatPatchDate = (value) => {
  if (!value) return 'â€”';
  const numericValue = Number(value);
  const timestamp = numericValue > 1e12 ? numericValue : numericValue * 1000;
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime()) ? 'â€”' : date.toLocaleDateString('es-ES');
};

export default function Dashboard() {
    const navigate = useNavigate();
  const { error: showError } = useToast();
  const { heroes, heroStats, heroesLoading, statsLoading, heroesError, statsError } = useData();
  const { data: patches, error: patchesError, refetch: refetchPatches } = useApi((opts) => getPatches(opts));
  const { hasNewPatch, latestPatch, dismissPatch, metaChanges, dismissMetaChanges } = useMetaNotifications(patches, heroStats);
  const { tourActive, setTourActive } = useTourContext();
  const [tourStep, setTourStep] = useState(0);
  const [tourExercise, setTourExercise] = useState(null);
  const [tourCompleted, setTourCompleted] = useState(() => readStoredValue('deadlockcoach_tourCompleted', 'false') === 'true');
  const [tourMode, setTourMode] = useState(() => readStoredValue('deadlockcoach_tourMode', 'full'));
  const [customizeMode, setCustomizeMode] = useState(false);
  const [widgetOrder, setWidgetOrder] = useState(() => readStoredJson(DASHBOARD_WIDGET_ORDER_KEY, DEFAULT_WIDGET_ORDER));

    const loading = heroesLoading || statsLoading;
  const error = heroesError || statsError || patchesError;

  const heroesList = useMemo(() => {
    if (Array.isArray(heroes)) return heroes;
    if (heroes && Array.isArray(heroes.data)) return heroes.data;
    if (heroes && Array.isArray(heroes.heroes)) return heroes.heroes;
    if (heroes && typeof heroes === 'object') return Object.values(heroes);
    return [];
  }, [heroes]);

  const patchesList = useMemo(() => {
    if (Array.isArray(patches)) return patches;
    if (patches && Array.isArray(patches.data)) return patches.data;
    if (patches && Array.isArray(patches.patches)) return patches.patches;
    return [];
  }, [patches]);

  const heroMap = useMemo(() => {
    const map = {};
    heroesList.forEach((hero) => {
      map[hero.id] = hero;
    });
    return map;
  }, [heroesList]);

  const heroStatsList = useMemo(() => {
    if (Array.isArray(heroStats)) return heroStats;
    if (heroStats && Array.isArray(heroStats.data)) return heroStats.data;
    if (heroStats && Array.isArray(heroStats.stats)) return heroStats.stats;
    return [];
  }, [heroStats]);

  const tierList = useMemo(() => {
    const list = [];

    if (heroStatsList.length && heroesList.length) {
      heroStatsList.forEach((stat) => {
        const hero = heroMap[stat.hero_id];
        if (hero && stat.matches > 0) {
          const winRate = (stat.wins / stat.matches) * 100;
          list.push({ ...stat, hero, winRate, tier: analyzeWinRate(winRate) });
        }
      });

      list.sort((a, b) => b.winRate - a.winRate);
    }

    return list;
  }, [heroStatsList, heroesList, heroMap]);

  const tips = getGeneralTips();

  const [tierListExpanded, setTierListExpanded] = useState(false);
  const [tierListFilter, setTierListFilter] = useState('all');

  const filteredTierList = useMemo(() => {
    if (tierListFilter === 'all') return tierList;
    return tierList.filter(entry => {
      const heroRole = entry.hero?.name ? getHeroRole(entry.hero.name) : null;
      return heroRole === tierListFilter;
    });
  }, [tierList, tierListFilter]);

  const tourSteps = [
    {
      id: 'search',
      title: 'ðŸ” BÃºsqueda Global',
      content: 'Presiona âŒ˜K (o Ctrl+K) para buscar hÃ©roes, Ã­tems y pÃ¡ginas rÃ¡pidamente. Ejercicio: Presiona âŒ˜K ahora y busca "Haze".',
      position: { top: '80px', right: '20px' },
      exercise: 'search',
      exerciseTarget: 'Haze'
    },
    {
      id: 'shortcuts',
      title: 'âŒ¨ï¸ Atajos de Teclado',
      content: 'Usa atajos rÃ¡pidos: G+H para HÃ©roes, G+D para Dashboard, G+I para Ãtems. Ejercicio: Presiona ? para ver todos los atajos.',
      position: { top: '80px', left: '20px' },
      exercise: 'shortcuts',
      exerciseTarget: '?'
    },
    {
      id: 'favorites',
      title: 'â­ Favoritos',
      content: 'Marca tus hÃ©roes favoritos con la estrella. Ejercicio: Haz clic en un hÃ©roe de la tier list y aÃ±Ã¡delo a favoritos.',
      position: { top: '300px', left: '20px' },
      exercise: 'favorite',
      exerciseTarget: 'tier-list'
    },
    {
      id: 'filters',
      title: 'ðŸ’¾ Guardar Vistas',
      content: 'Guarda filtros como presets. Ejercicio: Navega a HÃ©roes, aplica un filtro y guÃ¡rdalo como preset.',
      position: { top: '200px', left: '50%' },
      exercise: 'navigate',
      exerciseTarget: '/heroes'
    },
    {
      id: 'theme',
      title: 'ðŸŽ¨ Tema y Accesibilidad',
      content: 'Cambia tema y accesibilidad desde la sidebar. Ejercicio: Cambia el tema de la aplicaciÃ³n.',
      position: { bottom: '100px', left: '20px' },
      exercise: 'theme',
      exerciseTarget: 'toggle'
    }
  ];

  const startTour = useCallback(() => {
    setTourActive(true);
    setTourStep(0);
    setTourExercise(null);
  }, [setTourActive]);

  const startSimpleTour = useCallback(() => {
    setTourMode('simple');
    setTourActive(true);
    setTourStep(0);
    setTourExercise(null);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('deadlockcoach_tourMode', 'simple');
    }
  }, [setTourActive]);

  const completeTour = useCallback(() => {
    setTourActive(false);
    setTourStep(0);
    setTourExercise(null);
    setTourCompleted(true);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('deadlockcoach_tourCompleted', 'true');
    }
  }, [setTourActive]);

  const nextTourStep = useCallback(() => {
    if (tourExercise) {
      const correct = tourExercise === 'filter' || tourExercise === 'sort' || tourExercise === 'toggle';
      if (correct) {
        setTourExercise(null);
        setTourStep(tourStep + 1);
      } else {
        showError('Inténtalo de nuevo');
      }
    } else {
      if (tourMode === 'simple' && tourStep >= 2) {
        completeTour();
        return;
      }
      if (tourStep < tourSteps.length - 1) {
        setTourStep(tourStep + 1);
      } else {
        completeTour();
      }
    }
  }, [tourStep, tourExercise, tourSteps.length, tourMode, completeTour]);

  const skipTour = useCallback(() => {
    setTourActive(false);
    setTourStep(0);
    setTourExercise(null);
    setTourCompleted(true);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('deadlockcoach_tourCompleted', 'true');
    }
  }, [setTourActive]);

  const startTourExercise = useCallback((step) => {
    if (step.exercise === 'search') {
      setTourExercise({ [step.id]: false });
      window.dispatchEvent(new KeyboardEvent('keydown', { metaKey: true, key: 'k' }));
    } else if (step.exercise === 'navigate') {
      navigate(step.exerciseTarget);
    } else if (step.exercise === 'shortcuts') {
      setTourExercise({ [step.id]: false });
      window.dispatchEvent(new KeyboardEvent('keydown', { ctrlKey: true, key: '?' }));
    }
  }, [navigate]);

  // Dashboard customization functions
  const moveWidget = useCallback((fromIndex, toIndex) => {
    setWidgetOrder((prev) => {
      const newOrder = [...prev];
      const [removed] = newOrder.splice(fromIndex, 1);
      newOrder.splice(toIndex, 0, removed);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(DASHBOARD_WIDGET_ORDER_KEY, JSON.stringify(newOrder));
      }
      return newOrder;
    });
  }, []);

  const handleWidgetDragStart = useCallback((e, index) => {
    if (!customizeMode) return;
    e.dataTransfer.setData('widgetIndex', String(index));
  }, [customizeMode]);

  const handleWidgetDrop = useCallback((e, index) => {
    if (!customizeMode) return;
    const fromIndex = Number.parseInt(e.dataTransfer.getData('widgetIndex'), 10);
    if (Number.isNaN(fromIndex) || fromIndex === index) return;
    moveWidget(fromIndex, index);
  }, [customizeMode, moveWidget]);

  const resetWidgetOrder = useCallback(() => {
    setWidgetOrder(DEFAULT_WIDGET_ORDER);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(DASHBOARD_WIDGET_ORDER_KEY, JSON.stringify(DEFAULT_WIDGET_ORDER));
    }
  }, []);

  const showInitialLoader = loading && !heroesList.length && !heroStatsList.length && !patchesList.length;
  const topHero = tierList[0];
  const topPatch = patchesList[0];

  if (error && !heroesList.length && !heroStatsList.length && !patchesList.length) return (
    <div className="page-content animate-in">
      <ErrorMessage error={error} onRetry={() => { refetchPatches(); }} />
    </div>
  );

  return (
    <div className="page-content animate-in">
      {showInitialLoader && <PageLoader />}
      {hasNewPatch && latestPatch && (
        <div className="patch-notification glass-card">
          <span className="patch-notification-icon">ðŸ“¢</span>
          <div className="patch-notification-content">
            <strong>Nuevo parche disponible:</strong> {latestPatch.title}
          </div>
          <button className="btn btn-ghost btn-sm" onClick={dismissPatch}>
            âœ•
          </button>
        </div>
      )}
      {metaChanges.length > 0 && (
        <div className="meta-changes-notification glass-card">
          <span className="patch-notification-icon">ðŸ“Š</span>
          <div className="patch-notification-content">
            <strong>Cambios significativos en el meta:</strong>
            <div className="meta-changes-list">
              {metaChanges.slice(0, 3).map((change, i) => {
                const hero = heroMap[change.heroId];
                return (
                  <span key={i} className="meta-change-item">
                    {hero?.name || `Hero #${change.heroId}`}{' '}
                    <span className={change.type === 'buff' ? 'positive' : 'negative'}>
                      {change.diff > 0 ? '+' : ''}{change.diff.toFixed(1)}%
                    </span>
                  </span>
                );
              })}
            </div>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={dismissMetaChanges}>
            âœ•
          </button>
        </div>
      )}
      <Breadcrumb items={[{ label: 'Dashboard' }]} />
      <div className="page-header">
        <div>
          <h1>ðŸ“Š Dashboard</h1>
          <p>Resumen general del meta y estadÃ­sticas de Deadlock</p>
        </div>
        <div className="page-header-actions">
          {!tourCompleted && (
            <div className="tour-buttons">
              <button className="btn btn-primary btn-sm" onClick={startTour}>
                ðŸŽ¯ Tour Completo
              </button>
              <button className="btn btn-ghost btn-sm" onClick={startSimpleTour}>
                âš¡ Tour RÃ¡pido
              </button>
            </div>
          )}
          <button
            className={`btn btn-ghost btn-sm ${customizeMode ? 'active' : ''}`}
            onClick={() => setCustomizeMode(!customizeMode)}
            title={customizeMode ? 'Salir de modo personalizaciÃ³n' : 'Personalizar dashboard'}
          >
            {customizeMode ? 'âœ“ Guardar' : 'âš™ï¸ Personalizar'}
          </button>
        </div>
      </div>

      {customizeMode && (
        <div className="dashboard-customization-bar glass-card">
          <span>Modo de personalizaciÃ³n: Arrastra las secciones para reordenarlas</span>
          <button className="btn btn-ghost btn-sm" onClick={resetWidgetOrder}>
            ðŸ”„ Restablecer orden
          </button>
        </div>
      )}

      <div className="dashboard-summary grid-stats stagger-children" style={{ marginBottom: 'var(--space-xl)' }} aria-label="Resumen general del dashboard">
        <div className="glass-card stat-card glow-amber">
          <span className="stat-label">HÃ©roes en el roster</span>
          <span className="stat-value accent">{heroesList.length}</span>
        </div>
        <div className="glass-card stat-card glow-cyan">
          <span className="stat-label">HÃ©roe Top Win Rate</span>
          <span className="stat-value positive">
            {topHero?.hero?.name || 'â€”'}
          </span>
          {topHero && (
            <span style={{ color: 'var(--accent-green)', fontSize: '0.85rem' }}>
              {topHero.winRate.toFixed(1)}%
            </span>
          )}
        </div>
        <div className="glass-card stat-card">
          <span className="stat-label">Parches registrados</span>
          <span className="stat-value">{patchesList.length || 'â€”'}</span>
        </div>
        <div className="glass-card stat-card">
          <span className="stat-label">Ãšltimo parche</span>
          <span className="stat-value">{topPatch?.title || 'â€”'}</span>
          {topPatch?.created_at && (
            <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
              {formatPatchDate(topPatch.created_at)}
            </span>
          )}
        </div>
      </div>

      {/* Main Grid */}
      <div className="dashboard-grid">
        {widgetOrder.map((widgetId, index) => {
          if (widgetId === 'tierList') {
            return (
              <div 
                key="tierList" 
                className={`glass-card dashboard-tier-list ${customizeMode ? 'dashboard-widget-draggable' : ''}`}
                draggable={customizeMode}
                onDragStart={(e) => handleWidgetDragStart(e, index)}
                onDragOver={(e) => customizeMode && e.preventDefault()}
                onDrop={(e) => handleWidgetDrop(e, index)}
              >
                {customizeMode && <div className="widget-drag-handle">â‹®â‹®</div>}
                <div className="section-title">
                  <h2>ðŸ† Tier List del Meta</h2>
                  <button 
                    className="btn btn-ghost btn-sm" 
                    onClick={() => setTierListExpanded(!tierListExpanded)}
                    aria-label={tierListExpanded ? 'Colapsar tier list' : 'Expandir tier list'}
                    title={tierListExpanded ? 'Mostrar menos hÃ©roes' : 'Mostrar mÃ¡s hÃ©roes'}
                  >
                    {tierListExpanded ? 'â—€' : 'â–¶'}
                  </button>
                </div>
                <div className="tier-list-filters">
                  <button 
                    className={`tab ${tierListFilter === 'all' ? 'active' : ''}`}
                    onClick={() => setTierListFilter('all')}
                  >
                    Todos
                  </button>
                  <button 
                    className={`tab ${tierListFilter === 'carries' ? 'active' : ''}`}
                    onClick={() => setTierListFilter('carries')}
                  >
                    âš”ï¸ Carry
                  </button>
                  <button 
                    className={`tab ${tierListFilter === 'tanks' ? 'active' : ''}`}
                    onClick={() => setTierListFilter('tanks')}
                  >
                    ðŸ›¡ï¸ Tank
                  </button>
                  <button 
                    className={`tab ${tierListFilter === 'supports' ? 'active' : ''}`}
                    onClick={() => setTierListFilter('supports')}
                  >
                    ðŸ’š Support
                  </button>
                </div>
                <div className="tier-list-content">
                  {filteredTierList.slice(0, tierListExpanded ? 50 : 15).map((entry, i) => (
                    <div
                      key={entry.hero_id}
                      className="tier-row"
                      onClick={() => navigate(`/heroes/${entry.hero_id}`)}
                    >
                      <span className="tier-rank">#{i + 1}</span>
                      <div className="tier-badge" style={{ background: entry.tier.color, color: '#0a0a0f' }}>
                        {entry.tier.tier}
                      </div>
                      <span className="tier-hero-name">{entry.hero.name}</span>
                      <span className={`tier-winrate ${entry.winRate >= 50 ? 'positive' : 'negative'}`}>
                        {entry.winRate.toFixed(1)}%
                      </span>
                      <span className="tier-matches">{entry.matches.toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          } else if (widgetId === 'tips') {
            return (
              <div 
                key="tips" 
                className={`glass-card dashboard-tips ${customizeMode ? 'dashboard-widget-draggable' : ''}`}
                draggable={customizeMode}
                onDragStart={(e) => handleWidgetDragStart(e, index)}
                onDragOver={(e) => customizeMode && e.preventDefault()}
                onDrop={(e) => handleWidgetDrop(e, index)}
              >
                {customizeMode && <div className="widget-drag-handle">â‹®â‹®</div>}
                <div className="section-title">
                  <h2>ðŸ’¡ Tips de Coaching</h2>
                </div>
                <div className="tips-list">
                  {tips.map((tip, i) => (
                    <div key={i} className="tip-card">
                      <span className="tip-icon">{tip.icon}</span>
                      <div className="tip-content">
                        <h5>{tip.title}</h5>
                        <p>{tip.text}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          } else if (widgetId === 'patches') {
            return (
              <div 
                key="patches" 
                className={`glass-card dashboard-patches ${customizeMode ? 'dashboard-widget-draggable' : ''}`}
                draggable={customizeMode}
                onDragStart={(e) => handleWidgetDragStart(e, index)}
                onDragOver={(e) => customizeMode && e.preventDefault()}
                onDrop={(e) => handleWidgetDrop(e, index)}
              >
                {customizeMode && <div className="widget-drag-handle">â‹®â‹®</div>}
                <div className="section-title">
                  <h2>ðŸ“° Ãšltimos Parches</h2>
                </div>
                <div className="patches-list">
                  {patchesList.length > 0 ? patchesList.slice(0, 5).map((patch, i) => (
                    <div key={i} className="patch-item">
                      <span className="patch-date">{formatPatchDate(patch.created_at)}</span>
                      <span className="patch-title">{patch.title}</span>
                    </div>
                  )) : <p style={{ color: 'var(--text-muted)' }}>No hay parches disponibles</p>}
                </div>
              </div>
            );
          }
          return null;
        })}
      </div>
      <Tour 
        steps={tourSteps} 
        isActive={tourActive}
        onComplete={completeTour}
        onSkip={skipTour}
      />
    </div>
  );
}
