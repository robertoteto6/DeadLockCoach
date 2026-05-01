import { useState, useMemo } from 'react';
import { useApi } from '../hooks/useApi';
import { useNavigate } from 'react-router-dom';
import { getHeroes, getHeroCounterStats } from '../api/deadlockApi';
import { analyzeWinRate } from '../utils/coachingEngine';
import { WinRateIndicator } from '../components/common/StatBar';
import { PageLoader } from '../components/common/LoadingSkeleton';
import ErrorMessage from '../components/common/ErrorMessage';
import Breadcrumb from '../components/common/Breadcrumb';
import { getHeroImageUrl } from '../api/deadlockApi';
import './CounterPick.css';

export default function CounterPick() {
  const navigate = useNavigate();
  const { data: heroes, loading: heroesLoading, error: heroesError, refetch: refetchHeroes } = useApi(() => getHeroes());
  const { data: counters, loading: countersLoading, error: countersError, refetch: refetchCounters } = useApi(
    () => getHeroCounterStats({ same_lane_filter: false, min_matches: 50 })
  );
  const [selectedEnemies, setSelectedEnemies] = useState([]);
  const [search, setSearch] = useState('');

  const heroMap = useMemo(() => {
    if (!heroes) return {};
    const map = {};
    Object.values(heroes).forEach(h => { map[h.id] = h; });
    return map;
  }, [heroes]);

  const heroList = useMemo(() => {
    if (!heroes) return [];
    return Object.values(heroes).filter(h => h.name).sort((a, b) => a.name.localeCompare(b.name));
  }, [heroes]);

  // Calculate best counter-picks against selected enemies
  const recommendations = useMemo(() => {
    if (!counters || selectedEnemies.length === 0) return [];

    // For each hero, calculate combined win rate against all selected enemies
    const heroScores = {};

    counters.forEach(c => {
      if (selectedEnemies.includes(c.enemy_hero_id) && !selectedEnemies.includes(c.hero_id)) {
        if (!heroScores[c.hero_id]) {
          heroScores[c.hero_id] = { totalWr: 0, count: 0, totalMatches: 0 };
        }
        heroScores[c.hero_id].totalWr += (c.wins / c.matches) * 100;
        heroScores[c.hero_id].count += 1;
        heroScores[c.hero_id].totalMatches += c.matches;
      }
    });

    return Object.entries(heroScores)
      .map(([heroId, score]) => ({
        heroId: parseInt(heroId),
        hero: heroMap[parseInt(heroId)],
        avgWinRate: score.totalWr / score.count,
        matchupsAnalyzed: score.count,
        totalMatches: score.totalMatches,
      }))
      .filter(r => r.hero && r.matchupsAnalyzed >= Math.min(selectedEnemies.length, 3))
      .sort((a, b) => b.avgWinRate - a.avgWinRate)
      .slice(0, 12);
  }, [counters, selectedEnemies, heroMap]);

  const toggleEnemy = (heroId) => {
    setSelectedEnemies(prev => {
      if (prev.includes(heroId)) return prev.filter(id => id !== heroId);
      if (prev.length >= 6) return prev;
      return [...prev, heroId];
    });
  };

  const filteredHeroes = useMemo(() => {
    if (!search) return heroList;
    const q = search.toLowerCase();
    return heroList.filter(h => h.name.toLowerCase().includes(q));
  }, [heroList, search]);

  if (heroesLoading) return <PageLoader />;
  if (heroesError) return (
    <div className="page-content animate-in">
      <ErrorMessage error={heroesError} onRetry={refetchHeroes} />
    </div>
  );

  return (
    <div className="page-content animate-in">
      <Breadcrumb items={[{ label: 'Counter-Pick' }]} />
      <div className="page-header">
        <h1>🎯 Asesor de Counter-Pick</h1>
        <p>Selecciona los héroes enemigos y te recomendaremos los mejores counter-picks basados en datos estadísticos.</p>
      </div>

      {/* Selected Enemies */}
      <div className="glass-card cp-selected-section">
        <h3>Composición Enemiga ({selectedEnemies.length}/6)</h3>
        <div className="cp-selected-heroes">
          {selectedEnemies.length === 0 ? (
            <p className="cp-hint">Selecciona héroes enemigos de la lista inferior</p>
          ) : (
            selectedEnemies.map(id => {
              const hero = heroMap[id];
              return (
                <div key={id} className="cp-selected-hero" onClick={() => toggleEnemy(id)}>
                  <img src={getHeroImageUrl(id)} alt={hero?.name} />
                  <span>{hero?.name || `#${id}`}</span>
                  <button className="cp-remove" aria-label={`Eliminar ${hero?.name || 'héroe'} de la selección`} onClick={(e) => { e.stopPropagation(); toggleEnemy(id); }}>✕</button>
                </div>
              );
            })
          )}
        </div>
        {selectedEnemies.length > 0 && (
          <button className="btn btn-ghost btn-sm" onClick={() => setSelectedEnemies([])}>
            Limpiar selección
          </button>
        )}
      </div>

      <div className="cp-grid">
        {/* Hero Picker */}
        <div className="glass-card cp-picker">
          <h3>Seleccionar Enemigos</h3>
          <input
            type="text"
            className="input"
            placeholder="🔍 Buscar héroe..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            id="counter-pick-search"
          />
          <div className="cp-hero-list">
            {filteredHeroes.map(hero => (
              <div
                key={hero.id}
                className={`cp-hero-option ${selectedEnemies.includes(hero.id) ? 'selected' : ''}`}
                onClick={() => toggleEnemy(hero.id)}
                role="button"
                tabIndex={0}
                aria-pressed={selectedEnemies.includes(hero.id)}
                aria-label={`${selectedEnemies.includes(hero.id) ? 'Deseleccionar' : 'Seleccionar'} ${hero.name}`}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleEnemy(hero.id); } }}
              >
                <img src={getHeroImageUrl(hero.id)} alt={hero.name} />
                <span>{hero.name}</span>
                {selectedEnemies.includes(hero.id) && <span className="cp-check" aria-hidden="true">✓</span>}
              </div>
            ))}
          </div>
        </div>

        {/* Recommendations */}
        <div className="cp-recommendations">
          <div className="glass-card">
            <h3>🏆 Counter-Picks Recomendados</h3>
            {countersLoading ? (
              <PageLoader />
            ) : countersError ? (
              <ErrorMessage error={countersError} onRetry={refetchCounters} />
            ) : selectedEnemies.length === 0 ? (
              <div className="empty-state">
                <span className="empty-icon">🎯</span>
                <p>Selecciona al menos un héroe enemigo para ver recomendaciones</p>
              </div>
            ) : recommendations.length === 0 ? (
              <div className="empty-state">
                <span className="empty-icon">📊</span>
                <p>Cargando datos de matchups...</p>
              </div>
            ) : (
              <div className="cp-results">
                {recommendations.map((rec, i) => {
                  const tier = analyzeWinRate(rec.avgWinRate);
                  return (
                    <div key={rec.heroId} className="cp-result-row" onClick={() => navigate(`/heroes/${rec.heroId}`)} style={{ cursor: 'pointer' }}>
                      <span className="cp-result-rank">#{i + 1}</span>
                      <img src={getHeroImageUrl(rec.heroId)} alt={rec.hero.name} className="cp-result-img" />
                      <div className="cp-result-info">
                        <span className="cp-result-name">{rec.hero.name}</span>
                        <span className="cp-result-meta">
                          {rec.matchupsAnalyzed} matchups • {rec.totalMatches.toLocaleString()} games
                        </span>
                      </div>
                      <WinRateIndicator winRate={rec.avgWinRate} size="md" />
                      <div className="cp-result-tier" style={{ background: tier.color, color: '#0a0a0f' }}>
                        {tier.tier}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
