import { useApi } from '../hooks/useApi';
import { useMetaNotifications } from '../hooks/useMetaNotifications';
import { getHeroStats, getHeroes, getPatches, getCacheTimestamp } from '../api/deadlockApi';
import { analyzeWinRate, getGeneralTips } from '../utils/coachingEngine';
import { PageLoader } from '../components/common/LoadingSkeleton';
import ErrorMessage from '../components/common/ErrorMessage';
import DataFreshness from '../components/common/DataFreshness';
import Breadcrumb from '../components/common/Breadcrumb';
import Tour from '../components/common/Tour';
import { useNavigate } from 'react-router-dom';
import { useState, useMemo, useCallback } from 'react';
import { useTourContext } from '../components/common/TourContext';
import { getHeroRole } from '../utils/coachingEngine';
import { getHeroImageUrl } from '../api/deadlockApi';
import './Dashboard.css';

export default function Dashboard() {
  const navigate = useNavigate();
  const { data: heroes, loading: heroesLoading, error: heroesError, refetch: refetchHeroes } = useApi((opts) => getHeroes(opts));
  const { data: heroStats, loading: statsLoading, error: statsError, refetch: refetchStats } = useApi((opts) => getHeroStats({}, opts));
  const { data: patches, error: patchesError, refetch: refetchPatches } = useApi((opts) => getPatches(opts));
  const { hasNewPatch, latestPatch, dismissPatch, metaChanges, dismissMetaChanges } = useMetaNotifications(patches, heroStats);
  const { tourActive, setTourActive } = useTourContext();
  const [tourStep, setTourStep] = useState(0);
  const [tourExercise, setTourExercise] = useState(null);
  const [tourCompleted, setTourCompleted] = useState(localStorage.getItem('deadlockcoach_tourCompleted') === 'true');
  const [tourMode, setTourMode] = useState(localStorage.getItem('deadlockcoach_tourMode') || 'full'); // 'full' or 'simple'
  const [customizeMode, setCustomizeMode] = useState(false);
  const [widgetOrder, setWidgetOrder] = useState(() => {
    const saved = localStorage.getItem('deadlockcoach_dashboardWidgetOrder');
    return saved ? JSON.parse(saved) : ['tierList', 'tips', 'patches'];
  });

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

  // Build hero map
  const heroMap = useMemo(() => {
    const map = {};
    heroesList.forEach(h => { map[h.id] = h; });
    return map;
  }, [heroesList]);

  const heroStatsList = useMemo(() => {
    if (Array.isArray(heroStats)) return heroStats;
    if (heroStats && Array.isArray(heroStats.data)) return heroStats.data;
    if (heroStats && Array.isArray(heroStats.stats)) return heroStats.stats;
    return [];
  }, [heroStats]);

  // Build tier list from hero stats
  const tierList = useMemo(() => {
    const list = [];
    if (heroStatsList.length && heroesList.length) {
      heroStatsList.forEach(stat => {
        const hero = heroMap[stat.hero_id];
        if (hero && stat.matches > 0) {
          const wr = (stat.wins / stat.matches) * 100;
          list.push({ ...stat, hero, winRate: wr, tier: analyzeWinRate(wr) });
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
      title: '🔍 Búsqueda Global',
      content: 'Presiona ⌘K (o Ctrl+K) para buscar héroes, ítems y páginas rápidamente. Ejercicio: Presiona ⌘K ahora y busca "Haze".',
      position: { top: '80px', right: '20px' },
      exercise: 'search',
      exerciseTarget: 'Haze'
    },
    {
      id: 'shortcuts',
      title: '⌨️ Atajos de Teclado',
      content: 'Usa atajos rápidos: G+H para Héroes, G+D para Dashboard, G+I para Ítems. Ejercicio: Presiona ? para ver todos los atajos.',
      position: { top: '80px', left: '20px' },
      exercise: 'shortcuts',
      exerciseTarget: '?'
    },
    {
      id: 'favorites',
      title: '⭐ Favoritos',
      content: 'Marca tus héroes favoritos con la estrella. Ejercicio: Haz clic en un héroe de la tier list y añádelo a favoritos.',
      position: { top: '300px', left: '20px' },
      exercise: 'favorite',
      exerciseTarget: 'tier-list'
    },
    {
      id: 'filters',
      title: '💾 Guardar Vistas',
      content: 'Guarda filtros como presets. Ejercicio: Navega a Héroes, aplica un filtro y guárdalo como preset.',
      position: { top: '200px', left: '50%' },
      exercise: 'navigate',
      exerciseTarget: '/heroes'
    },
    {
      id: 'theme',
      title: '🎨 Tema y Accesibilidad',
      content: 'Cambia tema y accesibilidad desde la sidebar. Ejercicio: Cambia el tema de la aplicación.',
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
    localStorage.setItem('deadlockcoach_tourMode', 'simple');
  }, [setTourActive]);

  const completeTour = useCallback(() => {
    setTourActive(false);
    setTourStep(0);
    setTourExercise(null);
    setTourCompleted(true);
    localStorage.setItem('deadlockcoach_tourCompleted', 'true');
  }, [setTourActive]);

  const nextTourStep = useCallback(() => {
    if (tourExercise) {
      const correct = tourExercise === 'filter' || tourExercise === 'sort' || tourExercise === 'toggle';
      if (correct) {
        setTourExercise(null);
        setTourStep(tourStep + 1);
      } else {
        alert('Inténtalo de nuevo');
      }
    } else {
      if (tourMode === 'simple' && tourStep >= 2) {
        // Simple tour only has 3 steps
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
    localStorage.setItem('deadlockcoach_tourCompleted', 'true');
  }, [setTourActive]);

  const startTourExercise = (step) => {
    if (step.exercise === 'search') {
      setTourExercise({ [step.id]: false });
      // Trigger search modal via window event
      window.dispatchEvent(new KeyboardEvent('keydown', { metaKey: true, key: 'k' }));
    } else if (step.exercise === 'navigate') {
      navigate(step.exerciseTarget);
    } else if (step.exercise === 'shortcuts') {
      setTourExercise({ [step.id]: false });
      window.dispatchEvent(new KeyboardEvent('keydown', { ctrlKey: true, key: '?' }));
    }
  };

  // Dashboard customization functions
  const moveWidget = useCallback((fromIndex, toIndex) => {
    setWidgetOrder(prev => {
      const newOrder = [...prev];
      const [removed] = newOrder.splice(fromIndex, 1);
      newOrder.splice(toIndex, 0, removed);
      localStorage.setItem('dashboardWidgetOrder', JSON.stringify(newOrder));
      return newOrder;
    });
  }, []);

  const resetWidgetOrder = useCallback(() => {
    const defaultOrder = ['tierList', 'tips', 'patches'];
    setWidgetOrder(defaultOrder);
    localStorage.setItem('dashboardWidgetOrder', JSON.stringify(defaultOrder));
  }, []);

  const showInitialLoader = loading && !heroesList.length && !heroStatsList.length && !patchesList.length;

  if (error && !heroesList.length && !heroStatsList.length && !patchesList.length) return (
    <div className="page-content animate-in">
      <ErrorMessage error={error} onRetry={() => { refetchHeroes(); refetchStats(); refetchPatches(); }} />
    </div>
  );

  return (
    <div className="page-content animate-in">
      {showInitialLoader && <PageLoader />}
      {hasNewPatch && latestPatch && (
        <div className="patch-notification glass-card">
          <span className="patch-notification-icon">📢</span>
          <div className="patch-notification-content">
            <strong>Nuevo parche disponible:</strong> {latestPatch.title}
          </div>
          <button className="btn btn-ghost btn-sm" onClick={dismissPatch}>
            ✕
          </button>
        </div>
      )}
      {metaChanges.length > 0 && (
        <div className="meta-changes-notification glass-card">
          <span className="patch-notification-icon">📊</span>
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
            ✕
          </button>
        </div>
      )}
      <Breadcrumb items={[{ label: 'Dashboard' }]} />
      <div className="page-header">
        <div>
          <h1>📊 Dashboard</h1>
          <p>Resumen general del meta y estadísticas de Deadlock</p>
        </div>
        <div className="page-header-actions">
          {!tourCompleted && (
            <div className="tour-buttons">
              <button className="btn btn-primary btn-sm" onClick={startTour}>
                🎯 Tour Completo
              </button>
              <button className="btn btn-ghost btn-sm" onClick={startSimpleTour}>
                ⚡ Tour Rápido
              </button>
            </div>
          )}
          <button
            className={`btn btn-ghost btn-sm ${customizeMode ? 'active' : ''}`}
            onClick={() => setCustomizeMode(!customizeMode)}
            title={customizeMode ? 'Salir de modo personalización' : 'Personalizar dashboard'}
          >
            {customizeMode ? '✓ Guardar' : '⚙️ Personalizar'}
          </button>
        </div>
      </div>

      {customizeMode && (
        <div className="dashboard-customization-bar glass-card">
          <span>Modo de personalización: Arrastra las secciones para reordenarlas</span>
          <button className="btn btn-ghost btn-sm" onClick={resetWidgetOrder}>
            🔄 Restablecer orden
          </button>
        </div>
      )}

      {/* Quick Stats Row */}
      <div className="grid-stats stagger-children" style={{ marginBottom: 'var(--space-xl)' }}>
        <div className="glass-card stat-card glow-amber">
          <span className="stat-label">Héroes en el roster</span>
          <span className="stat-value accent">{heroesList.length}</span>
        </div>
        <div className="glass-card stat-card glow-cyan">
          <span className="stat-label">Héroe Top Win Rate</span>
          <span className="stat-value positive">
            {tierList[0]?.hero?.name || '—'}
          </span>
          {tierList[0] && <span style={{ color: 'var(--accent-green)', fontSize: '0.85rem' }}>{tierList[0].winRate.toFixed(1)}%</span>}
        </div>
        <div className="glass-card stat-card">
          <span className="stat-label">Parches registrados</span>
          <span className="stat-value">{patchesList.length || '—'}</span>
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
                onDragStart={(e) => customizeMode && e.dataTransfer.setData('widgetIndex', index)}
                onDragOver={(e) => customizeMode && e.preventDefault()}
                onDrop={(e) => customizeMode && moveWidget(parseInt(e.dataTransfer.getData('widgetIndex')), index)}
              >
                {customizeMode && <div className="widget-drag-handle">⋮⋮</div>}
                <div className="section-title">
                  <h2>🏆 Tier List del Meta</h2>
                  <button 
                    className="btn btn-ghost btn-sm" 
                    onClick={() => setTierListExpanded(!tierListExpanded)}
                    aria-label={tierListExpanded ? 'Colapsar tier list' : 'Expandir tier list'}
                    title={tierListExpanded ? 'Mostrar menos héroes' : 'Mostrar más héroes'}
                  >
                    {tierListExpanded ? '◀' : '▶'}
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
                    ⚔️ Carry
                  </button>
                  <button 
                    className={`tab ${tierListFilter === 'tanks' ? 'active' : ''}`}
                    onClick={() => setTierListFilter('tanks')}
                  >
                    🛡️ Tank
                  </button>
                  <button 
                    className={`tab ${tierListFilter === 'supports' ? 'active' : ''}`}
                    onClick={() => setTierListFilter('supports')}
                  >
                    💚 Support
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
                onDragStart={(e) => customizeMode && e.dataTransfer.setData('widgetIndex', index)}
                onDragOver={(e) => customizeMode && e.preventDefault()}
                onDrop={(e) => customizeMode && moveWidget(parseInt(e.dataTransfer.getData('widgetIndex')), index)}
              >
                {customizeMode && <div className="widget-drag-handle">⋮⋮</div>}
                <div className="section-title">
                  <h2>💡 Tips de Coaching</h2>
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
                onDragStart={(e) => customizeMode && e.dataTransfer.setData('widgetIndex', index)}
                onDragOver={(e) => customizeMode && e.preventDefault()}
                onDrop={(e) => customizeMode && moveWidget(parseInt(e.dataTransfer.getData('widgetIndex')), index)}
              >
                {customizeMode && <div className="widget-drag-handle">⋮⋮</div>}
                <div className="section-title">
                  <h2>📰 Últimos Parches</h2>
                </div>
                <div className="patches-list">
                  {patchesList.length > 0 ? patchesList.slice(0, 5).map((patch, i) => (
                    <div key={i} className="patch-item">
                      <span className="patch-date">{new Date(patch.created_at * 1000).toLocaleDateString('es-ES')}</span>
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
