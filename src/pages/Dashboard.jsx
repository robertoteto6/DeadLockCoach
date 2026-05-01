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
import { useState, useMemo, useEffect } from 'react';
import { getHeroRole } from '../utils/coachingEngine';
import './Dashboard.css';

export default function Dashboard() {
  const navigate = useNavigate();
  const { hasNewPatch, latestPatch, dismissPatch } = useMetaNotifications();
  const { data: heroes, loading: heroesLoading, error: heroesError, refetch: refetchHeroes } = useApi(() => getHeroes());
  const { data: heroStats, loading: statsLoading, error: statsError, refetch: refetchStats } = useApi(() => getHeroStats());
  const { data: patches, error: patchesError, refetch: refetchPatches } = useApi(() => getPatches());
  const [tourActive, setTourActive] = useState(false);

  // Sync tour state with window.tourState from Sidebar
  useEffect(() => {
    if (window.tourState) {
      setTourActive(window.tourState.tourActive);
    }
  }, []);

  const loading = heroesLoading || statsLoading;
  const error = heroesError || statsError || patchesError;

  // Build hero map
  const heroMap = {};
  if (heroes) {
    Object.values(heroes).forEach(h => { heroMap[h.id] = h; });
  }

  // Build tier list from hero stats
  const tierList = [];
  if (heroStats && heroes) {
    heroStats.forEach(stat => {
      const hero = heroMap[stat.hero_id];
      if (hero && stat.matches > 500) {
        const wr = (stat.wins / stat.matches) * 100;
        tierList.push({ ...stat, hero, winRate: wr, tier: analyzeWinRate(wr) });
      }
    });
    tierList.sort((a, b) => b.winRate - a.winRate);
  }

  const tips = getGeneralTips();

  const handleTourComplete = () => {
    if (window.tourState) {
      window.tourState.setTourActive(false);
    }
  };

  const handleTourSkip = () => {
    if (window.tourState) {
      window.tourState.setTourActive(false);
    }
  };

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
      title: '🔍 Búsqueda Global',
      content: 'Presiona ⌘K (o Ctrl+K) para buscar héroes, ítems y páginas rápidamente desde cualquier lugar de la aplicación. Al hacer hover verás estadísticas del héroe.',
      position: { top: '80px', right: '20px' }
    },
    {
      title: '⌨️ Atajos de Teclado',
      content: 'Usa atajos rápidos: Presiona G luego H para ir a Héroes, G luego D para Dashboard, G luego I para Ítems. Presiona ? para ver todos los atajos.',
      position: { top: '80px', left: '20px' }
    },
    {
      title: '⭐ Favoritos',
      content: 'Marca tus héroes favoritos con la estrella para acceder rápidamente a ellos desde la sidebar. Verás una animación al añadirlos.',
      position: { top: '300px', left: '20px' }
    },
    {
      title: '💾 Guardar Vistas',
      content: 'En la página de Héroes, usa el botón "💾 Guardar Vista" para guardar tus filtros favoritos y accederlos rápidamente.',
      position: { top: '200px', left: '50%' }
    },
    {
      title: '🎨 Tema y Accesibilidad',
      content: 'Cambia entre modo claro/oscuro y activa el modo daltónico desde los botones en la parte inferior de la sidebar. También puedes ajustar el tamaño de fuente.',
      position: { bottom: '100px', left: '20px' }
    }
  ];

  if (loading) return <PageLoader />;
  if (error) return (
    <div className="page-content animate-in">
      <ErrorMessage error={error} onRetry={() => { refetchHeroes(); refetchStats(); refetchPatches(); }} />
    </div>
  );

  return (
    <div className="page-content animate-in">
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
      <Breadcrumb items={[{ label: 'Dashboard' }]} />
      <div className="page-header">
        <h1>⚡ Dashboard</h1>
        <p>Tu centro de mando para dominar Deadlock. Datos actualizados del meta actual.</p>
        <DataFreshness timestamp={getCacheTimestamp('https://api.deadlock-api.com/v1/analytics/hero-stats')} />
      </div>

      {/* Quick Stats Row */}
      <div className="grid-stats stagger-children" style={{ marginBottom: 'var(--space-xl)' }}>
        <div className="glass-card stat-card glow-amber">
          <span className="stat-label">Héroes en el roster</span>
          <span className="stat-value accent">{Object.keys(heroMap).length}</span>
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
          <span className="stat-value">{patches?.length || '—'}</span>
        </div>
      </div>

      {/* Main Grid */}
      <div className="dashboard-grid">
        {/* Tier List */}
        <div className="glass-card dashboard-tier-list">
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

        {/* Coaching Tips */}
        <div className="glass-card dashboard-tips">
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
      </div>

      {/* Recent Patches */}
      {patches && patches.length > 0 && (
        <div className="glass-card" style={{ marginTop: 'var(--space-xl)' }}>
          <div className="section-title">
            <h2>📰 Últimos Parches</h2>
          </div>
          <div className="patches-list">
            {patches.slice(0, 5).map((patch, i) => (
              <a
                key={i}
                href={patch.url || patch.link}
                target="_blank"
                rel="noopener noreferrer"
                className="patch-item"
              >
                <div className="patch-info">
                  <h4>{patch.title}</h4>
                  {patch.pub_date && (
                    <span className="patch-date">
                      {new Date(patch.pub_date).toLocaleDateString('es-ES', {
                        year: 'numeric', month: 'short', day: 'numeric'
                      })}
                    </span>
                  )}
                </div>
                <span className="patch-arrow">→</span>
              </a>
            ))}
          </div>
        </div>
      )}
      <Tour 
        steps={tourSteps} 
        isActive={tourActive}
        onComplete={handleTourComplete}
        onSkip={handleTourSkip}
      />
    </div>
  );
}
