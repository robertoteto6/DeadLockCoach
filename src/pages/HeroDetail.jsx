import { useState, useMemo, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useApi } from '../hooks/useApi';
import { useToast } from '../components/common/Toast';
import {
  getHeroes, getHeroStats, getHeroCounterStats, getHeroSynergyStats,
  getItemStats, getAbilityOrderStats, searchBuilds, getHeroImageUrl, getItems,
  getHeroIconUrl, getItemImageUrl
} from '../api/deadlockApi';
import { useRecentHeroes } from '../hooks/useRecentHeroes';
import { analyzeWinRate, analyzeBestAbilityOrder, generateCounterTips } from '../utils/coachingEngine';
import StatBar, { WinRateIndicator } from '../components/common/StatBar';
import { PageLoader } from '../components/common/LoadingSkeleton';
import Breadcrumb from '../components/common/Breadcrumb';
import './HeroDetail.css';

export default function HeroDetail() {
  const { heroId } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { success, error } = useToast();
  const { addRecentHero } = useRecentHeroes();
  const [activeTab, setActiveTab] = useState(searchParams.get('tab') || 'overview');
  const [tabLoading, setTabLoading] = useState(false);
  const [compareModalOpen, setCompareModalOpen] = useState(false);
  const [compareSearch, setCompareSearch] = useState('');
  const [selectedCompareHero, setSelectedCompareHero] = useState(null);
  const [tabTransition, setTabTransition] = useState(false);

  const { data: heroes } = useApi(() => getHeroes());
  const { data: allItems } = useApi(() => getItems());
  const { data: heroStats } = useApi(() => getHeroStats());
  const { data: counters } = useApi(
    () => getHeroCounterStats({ same_lane_filter: false, min_matches: 50 }), [heroId]
  );
  const { data: synergies } = useApi(
    () => getHeroSynergyStats({ same_lane_filter: false, min_matches: 50 }), [heroId]
  );
  const { data: itemStats } = useApi(
    () => getItemStats({ hero_ids: heroId, min_matches: 50 }), [heroId]
  );
  const { data: builds } = useApi(
    () => searchBuilds({ hero_id: heroId, limit: 10 }), [heroId]
  );
  const { data: abilityOrder } = useApi(
    () => getAbilityOrderStats(heroId, { min_matches: 50 }), [heroId]
  );

  const handleTabChange = (newTab) => {
    if (newTab === activeTab) return;
    setTabTransition(true);
    setTabLoading(true);
    setActiveTab(newTab);
    setSearchParams({ tab: newTab }, { replace: true });
    
    setTimeout(() => {
      setTabLoading(false);
      setTimeout(() => setTabTransition(false), 150);
    }, 200);
  };

  // Hero info
  const heroMap = useMemo(() => {
    if (!heroes) return {};
    const map = {};
    Object.values(heroes).forEach(h => { map[h.id] = h; });
    return map;
  }, [heroes]);

  const itemMap = useMemo(() => {
    if (!allItems) return {};
    const map = {};
    Object.values(allItems).forEach(i => { map[i.id] = i; });
    return map;
  }, [allItems]);

  const hero = heroMap[parseInt(heroId)];
  const stats = heroStats?.find(s => s.hero_id === parseInt(heroId));

  // Add to recent heroes when loaded
  useEffect(() => {
    if (hero) {
      addRecentHero({ id: hero.id, name: hero.name });
    }
  }, [hero, addRecentHero]);

  // Sync tab with URL
  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab && tab !== activeTab) {
      setActiveTab(tab);
    }
  }, [searchParams, activeTab]);

  if (!hero) return <PageLoader />;

  const winRate = stats ? (stats.wins / stats.matches) * 100 : 0;
  const tier = analyzeWinRate(winRate);
  const avgKills = stats ? (stats.total_kills / stats.matches).toFixed(1) : '—';
  const avgDeaths = stats ? (stats.total_deaths / stats.matches).toFixed(1) : '—';
  const avgAssists = stats ? (stats.total_assists / stats.matches).toFixed(1) : '—';
  const avgNetWorth = stats ? Math.round(stats.total_net_worth / stats.matches).toLocaleString() : '—';

  // Filter counters for this hero
  const heroCounters = counters?.filter(c => c.hero_id === parseInt(heroId)) || [];
  const heroSynergies = synergies?.filter(c => 
    c.hero_id1 === parseInt(heroId) || c.hero_id2 === parseInt(heroId)
  ) || [];

  // Sort counters by win rate
  const sortedCounters = [...heroCounters].sort((a, b) => (a.wins / a.matches) - (b.wins / b.matches));
  const hardCounters = sortedCounters.slice(0, 8);
  const easyMatchups = [...sortedCounters].reverse().slice(0, 8);

  // Sort synergies by win rate
  const sortedSynergies = [...heroSynergies]
    .filter(s => s.matches >= 50)
    .sort((a, b) => (b.wins / b.matches) - (a.wins / a.matches))
    .slice(0, 10);

  // Sort items by win rate
  const sortedItems = (itemStats || [])
    .filter(i => i.matches >= 100)
    .sort((a, b) => (b.wins / b.matches) - (a.wins / a.matches))
    .slice(0, 15);

  const bestAbilityOrder = analyzeBestAbilityOrder(abilityOrder);

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'counters', label: 'Counter-Picks' },
    { id: 'synergies', label: 'Sinergias' },
    { id: 'items', label: 'Ítems' },
    { id: 'abilities', label: 'Ability Order' },
    { id: 'builds', label: 'Builds' },
  ];

  const handleCopyLink = async () => {
    try {
      const url = window.location.href;
      await navigator.clipboard.writeText(url);
      success('Enlace copiado al portapapeles');
    } catch (err) {
      error('No se pudo copiar el enlace');
    }
  };

  const handleCompareClick = () => {
    setCompareModalOpen(true);
  };

  const handleCompareSelect = (compareHeroId) => {
    if (compareHeroId === parseInt(heroId)) {
      error('No puedes comparar un héroe consigo mismo');
      return;
    }
    navigate(`/compare?heroes=${heroId},${compareHeroId}`);
  };

  const filteredHeroes = useMemo(() => {
    if (!compareSearch) return heroList.filter(h => h.id !== parseInt(heroId));
    const q = compareSearch.toLowerCase();
    return heroList.filter(h => h.id !== parseInt(heroId) && h.name.toLowerCase().includes(q));
  }, [heroList, compareSearch, heroId]);

  return (
    <div className="page-content animate-in">
      {/* Hero Header */}
      <Breadcrumb items={[{ label: 'Héroes', to: '/heroes' }, { label: hero.name }]} />
      <div className="hero-detail-header">
        <div className="hero-detail-actions">
          <button className="btn btn-ghost" onClick={() => navigate('/heroes')}>← Volver</button>
          <div className="hero-detail-action-buttons">
            <button className="btn btn-ghost btn-sm" onClick={handleCompareClick} title="Comparar con otro héroe">
              ⚖️ Comparar
            </button>
            <button className="btn btn-ghost btn-sm" onClick={handleCopyLink} title="Copiar enlace">
              🔗 Copiar enlace
            </button>
          </div>
        </div>
        <div className="hero-detail-banner">
          <div className="hero-detail-portrait">
            <img src={getHeroImageUrl(heroId)} alt={hero.name} />
          </div>
          <div className="hero-detail-info">
            <div className="hero-detail-title">
              <h1>{hero.name}</h1>
              <div className="hero-tier-badge" style={{ background: tier.color, color: '#0a0a0f' }}>
                {tier.label}
              </div>
            </div>
            <p className="hero-tier-desc">{tier.description}</p>
            <div className="hero-detail-quick-stats">
              <div className="quick-stat">
                <span className="quick-stat-label">Win Rate</span>
                <WinRateIndicator winRate={winRate} size="lg" />
              </div>
              <div className="quick-stat">
                <span className="quick-stat-label">KDA</span>
                <span className="quick-stat-value">{avgKills}/{avgDeaths}/{avgAssists}</span>
              </div>
              <div className="quick-stat">
                <span className="quick-stat-label">Partidas</span>
                <span className="quick-stat-value">{stats?.matches?.toLocaleString() || '—'}</span>
              </div>
              <div className="quick-stat">
                <span className="quick-stat-label">Net Worth Avg</span>
                <span className="quick-stat-value">{avgNetWorth}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs">
        {tabs.map(tab => (
          <button
            key={tab.id}
            className={`tab ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => handleTabChange(tab.id)}
            disabled={tabLoading}
            aria-label={`Ver ${tab.label}`}
          >
            {tabLoading && activeTab === tab.id ? (
              <span className="tab-spinner" aria-hidden="true" />
            ) : tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div className="hero-tab-content">
          <div className="hero-overview-grid">
            <div className="glass-card">
              <h3>📊 Estadísticas Detalladas</h3>
              <div className="stats-detail-list">
                <StatBar label="Win Rate" value={winRate} maxValue={100} color={winRate >= 50 ? 'green' : 'red'} suffix="%" tooltip="Porcentaje de partidas ganadas" />
                <StatBar label="Daño Avg" value={stats ? Math.round(stats.total_player_damage / stats.matches) : 0} maxValue={80000} color="amber" suffix="" tooltip="Daño promedio infligido por partida" />
                <StatBar label="Last Hits" value={stats ? Math.round(stats.total_last_hits / stats.matches) : 0} maxValue={300} color="cyan" suffix="" tooltip="Creeps de último hit promedio por partida" />
                <StatBar label="Precisión" value={stats ? Math.round((stats.total_shots_hit / (stats.total_shots_hit + stats.total_shots_missed)) * 100) : 0} maxValue={100} color="amber" suffix="%" tooltip="Porcentaje de tiros acertados" />
              </div>
            </div>
            <div className="glass-card">
              <h3>💡 Consejos de Coaching</h3>
              <div className="coaching-tips-list">
                {generateCounterTips(hero.name, heroCounters, heroMap).slice(0, 4).map((tip, i) => (
                  <div key={i} className={`coaching-tip coaching-tip-${tip.type}`}>
                    <span>{tip.icon}</span>
                    <p>{tip.text}</p>
                  </div>
                ))}
                {heroCounters.length === 0 && <p style={{ color: 'var(--text-muted)' }}>Cargando datos de matchups...</p>}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'counters' && (
        <div className="hero-tab-content">
          <div className="counters-grid">
            <div className="glass-card">
              <h3>⚠️ Peores Matchups (Counter te)</h3>
              <div className="matchup-list">
                {hardCounters.map((c, i) => {
                  const wr = ((c.wins / c.matches) * 100).toFixed(1);
                  const enemyHero = heroMap[c.enemy_hero_id];
                  return (
                    <div key={i} className="matchup-row" onClick={() => navigate(`/heroes/${c.enemy_hero_id}`)}>
                      <span className="matchup-name">{enemyHero?.name || `Hero #${c.enemy_hero_id}`}</span>
                      <StatBar value={parseFloat(wr)} maxValue={100} color="red" suffix="%" showValue={true} />
                      <span className="matchup-games">{c.matches} games</span>
                    </div>
                  );
                })}
                {hardCounters.length === 0 && <p style={{ color: 'var(--text-muted)' }}>Cargando...</p>}
              </div>
            </div>
            <div className="glass-card">
              <h3>✅ Mejores Matchups</h3>
              <div className="matchup-list">
                {easyMatchups.map((c, i) => {
                  const wr = ((c.wins / c.matches) * 100).toFixed(1);
                  const enemyHero = heroMap[c.enemy_hero_id];
                  return (
                    <div key={i} className="matchup-row" onClick={() => navigate(`/heroes/${c.enemy_hero_id}`)}>
                      <span className="matchup-name">{enemyHero?.name || `Hero #${c.enemy_hero_id}`}</span>
                      <StatBar value={parseFloat(wr)} maxValue={100} color="green" suffix="%" showValue={true} />
                      <span className="matchup-games">{c.matches} games</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'synergies' && (
        <div className="hero-tab-content">
          <div className="glass-card">
            <h3>🤝 Mejores Sinergias</h3>
            <p style={{ marginBottom: 'var(--space-md)', fontSize: '0.85rem' }}>
              Héroes que funcionan mejor como aliados en tu equipo.
            </p>
            <div className="matchup-list">
              {sortedSynergies.map((s, i) => {
                const wr = ((s.wins / s.matches) * 100).toFixed(1);
                const partnerId = s.hero_id1 === parseInt(heroId) ? s.hero_id2 : s.hero_id1;
                const partner = heroMap[partnerId];
                return (
                  <div key={i} className="matchup-row" onClick={() => navigate(`/heroes/${partnerId}`)}>
                    <span className="matchup-name">{partner?.name || `Hero #${partnerId}`}</span>
                    <StatBar value={parseFloat(wr)} maxValue={100} color="cyan" suffix="%" showValue={true} />
                    <span className="matchup-games">{s.matches} games</span>
                  </div>
                );
              })}
              {sortedSynergies.length === 0 && <p style={{ color: 'var(--text-muted)' }}>Cargando datos de sinergias...</p>}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'items' && (
        <div className="hero-tab-content">
          <div className="glass-card">
            <h3>🛒 Mejores Ítems por Win Rate</h3>
            <p style={{ marginBottom: 'var(--space-md)', fontSize: '0.85rem' }}>
              Ítems con mayor porcentaje de victoria cuando se compran con este héroe.
            </p>
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Ítem</th>
                  <th>Win Rate</th>
                  <th>Partidas</th>
                </tr>
              </thead>
              <tbody>
                {sortedItems.map((item, i) => {
                  const wr = ((item.wins / item.matches) * 100).toFixed(1);
                  const itemInfo = itemMap[item.item_id];
                  return (
                    <tr key={i}>
                      <td style={{ color: 'var(--text-muted)' }}>#{i + 1}</td>
                      <td style={{ fontWeight: 500 }}>{itemInfo?.name || `Item #${item.item_id}`}</td>
                      <td><WinRateIndicator winRate={parseFloat(wr)} size="sm" /></td>
                      <td style={{ color: 'var(--text-muted)' }}>{item.matches.toLocaleString()}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {sortedItems.length === 0 && <p style={{ color: 'var(--text-muted)', padding: '20px' }}>Cargando datos de ítems...</p>}
          </div>
        </div>
      )}

      {activeTab === 'abilities' && (
        <div className="hero-tab-content">
          <div className="glass-card">
            <h3>🔮 Orden de Habilidades Óptimo</h3>
            <p style={{ marginBottom: 'var(--space-md)', fontSize: '0.85rem' }}>
              Orden de habilidades con mayor win rate basado en datos estadísticos.
            </p>
            {bestAbilityOrder ? (
              <div className="ability-order-section">
                <div className="ability-order-result">
                  <div className="ability-order-label">Mejor orden encontrado</div>
                  <div className="ability-order-sequence">
                    {bestAbilityOrder.order.map((abilityId, i) => {
                      const abilityInfo = itemMap[abilityId];
                      return (
                        <div key={i} className="ability-order-step">
                          <span className="ability-order-level">Nivel {i + 1}</span>
                          <img
                            src={abilityInfo?.icon_url || getHeroIconUrl(heroId)}
                            alt={abilityInfo?.name || `Ability #${abilityId}`}
                            className="ability-order-icon"
                            onError={(e) => { e.target.style.display = 'none'; }}
                          />
                          <span className="ability-order-name">
                            {abilityInfo?.name || `Habilidad #${abilityId}`}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  <div className="ability-order-stats">
                    <span className="ability-wr">
                      <WinRateIndicator winRate={parseFloat(bestAbilityOrder.winRate)} size="md" />
                    </span>
                    <span className="ability-matches" style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                      {bestAbilityOrder.matches.toLocaleString()} partidas
                    </span>
                  </div>
                </div>
              </div>
            ) : abilityOrder && abilityOrder.length > 0 ? (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Orden de Habilidades</th>
                    <th>Win Rate</th>
                    <th>Partidas</th>
                  </tr>
                </thead>
                <tbody>
                  {abilityOrder.slice(0, 10).map((entry, i) => {
                    const wr = ((entry.wins / entry.matches) * 100).toFixed(1);
                    return (
                      <tr key={i}>
                        <td style={{ color: 'var(--text-muted)' }}>#{i + 1}</td>
                        <td>
                          <div className="ability-order-list">
                            {entry.abilities.map((abilityId, j) => {
                              const abilityInfo = itemMap[abilityId];
                              return (
                                <span key={j} className="ability-badge">
                                  {abilityInfo?.name?.split(' ').slice(0, 2).join(' ') || `#${abilityId}`}
                                </span>
                              );
                            })}
                          </div>
                        </td>
                        <td><WinRateIndicator winRate={parseFloat(wr)} size="sm" /></td>
                        <td style={{ color: 'var(--text-muted)' }}>{entry.matches.toLocaleString()}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <p style={{ color: 'var(--text-muted)', padding: '20px' }}>Cargando datos de ability order...</p>
            )}
          </div>
        </div>
      )}

      {activeTab === 'builds' && (
        <div className="hero-tab-content">
          <div className="glass-card">
            <h3>📋 Builds Populares</h3>
            <p style={{ marginBottom: 'var(--space-md)', fontSize: '0.85rem' }}>
              Builds creados por la comunidad ordenados por favoritos.
            </p>
            <div className="builds-list">
              {builds && builds.length > 0 ? builds.map((build, i) => {
                const buildItems = build.hero_build?.slots || [];
                return (
                <div key={i} className="build-card">
                  <div className="build-header">
                    <h4>{build.hero_build?.name || 'Build sin nombre'}</h4>
                    <div className="build-meta">
                      {build.num_favorites > 0 && <span className="badge badge-weapon">⭐ {build.num_favorites}</span>}
                      {build.num_weekly_favorites > 0 && <span className="badge badge-spirit">🔥 {build.num_weekly_favorites}/sem</span>}
                    </div>
                  </div>
                  {build.hero_build?.description && (
                    <p className="build-desc">{build.hero_build.description}</p>
                  )}
                  {buildItems.length > 0 && (
                    <div className="build-items-grid">
                      {buildItems.map((slot, j) => {
                        const slotItem = itemMap[slot.item_id];
                        if (!slotItem) return null;
                        const cat = slotItem.item_slot_type;
                        return (
                          <div key={j} className="build-item" title={slotItem.name}>
                            <img
                              src={getItemImageUrl(slot.item_id)}
                              alt={slotItem.name}
                              className="build-item-icon"
                              loading="lazy"
                              onError={(e) => { e.target.style.display = 'none'; }}
                            />
                            <span className={`build-item-name ${cat === 0 ? 'weapon' : cat === 1 ? 'vitality' : 'spirit'}`}>
                              {slotItem.name}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );}) : <p style={{ color: 'var(--text-muted)' }}>Cargando builds...</p>}
            </div>
          </div>
        </div>
      )}

      {/* Compare Modal */}
      {compareModalOpen && (
        <div className="modal-overlay" onClick={() => setCompareModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>⚖️ Comparar {hero.name} con...</h3>
              <button className="modal-close" onClick={() => setCompareModalOpen(false)}>✕</button>
            </div>
            <input
              type="text"
              className="input"
              placeholder="🔍 Buscar héroe para comparar..."
              value={compareSearch}
              onChange={(e) => setCompareSearch(e.target.value)}
              autoFocus
            />
            <div className="compare-modal-list">
              {filteredHeroes.slice(0, 10).map(h => (
                <div
                  key={h.id}
                  className="compare-modal-item"
                  onClick={() => handleCompareSelect(h.id)}
                >
                  <img src={getHeroImageUrl(h.id)} alt={h.name} className="compare-modal-img" />
                  <span>{h.name}</span>
                </div>
              ))}
              {filteredHeroes.length === 0 && (
                <p className="compare-modal-empty">No se encontraron héroes</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
