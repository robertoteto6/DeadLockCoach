import { useState, useMemo, useCallback } from 'react';
import { useApi } from '../hooks/useApi';
import { getHeroes, searchBuilds } from '../api/deadlockApi';
import { PageLoader } from '../components/common/LoadingSkeleton';
import ErrorMessage from '../components/common/ErrorMessage';
import Breadcrumb from '../components/common/Breadcrumb';
import './Builds.css';

export default function Builds() {
  const { data: heroes, loading: heroesLoading, error: heroesError, refetch: refetchHeroes } = useApi(() => getHeroes());
  const [selectedHero, setSelectedHero] = useState('');
  const [sortBy, setSortBy] = useState('weekly_favorites');
  const [compareMode, setCompareMode] = useState(false);
  const [selectedBuilds, setSelectedBuilds] = useState([]);

  const { data: builds, loading: buildsLoading } = useApi(
    () => searchBuilds({
      ...(selectedHero ? { hero_id: selectedHero } : {}),
      sort_by: sortBy,
      sort_direction: 'desc',
      only_latest: true,
      limit: 30,
    }),
    [selectedHero, sortBy]
  );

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

  const toggleBuildSelection = useCallback((buildIndex) => {
    setSelectedBuilds(prev => {
      if (prev.includes(buildIndex)) {
        return prev.filter(i => i !== buildIndex);
      }
      if (prev.length >= 3) return prev;
      return [...prev, buildIndex];
    });
  }, []);

  const clearBuildSelection = useCallback(() => {
    setSelectedBuilds([]);
  }, []);

  if (heroesLoading) return <PageLoader />;
  if (heroesError) return (
    <div className="page-content animate-in">
      <ErrorMessage error={heroesError} onRetry={refetchHeroes} />
    </div>
  );

  return (
    <div className="page-content animate-in">
      <Breadcrumb items={[{ label: 'Builds' }]} />
      <div className="page-header">
        <h1>📋 Builds</h1>
        <p>Explora builds creados por la comunidad para cada héroe.</p>
      </div>

      {/* Controls */}
      <div className="builds-controls">
        <select
          className="input builds-hero-select"
          value={selectedHero}
          onChange={(e) => setSelectedHero(e.target.value)}
          id="build-hero-select"
        >
          <option value="">Todos los héroes</option>
          {heroList.map(h => (
            <option key={h.id} value={h.id}>{h.name}</option>
          ))}
        </select>

        <div className="tabs">
          <button className={`tab ${sortBy === 'weekly_favorites' ? 'active' : ''}`} onClick={() => setSortBy('weekly_favorites')}>🔥 Trending</button>
          <button className={`tab ${sortBy === 'favorites' ? 'active' : ''}`} onClick={() => setSortBy('favorites')}>⭐ Favoritos</button>
          <button className={`tab ${sortBy === 'updated_at' ? 'active' : ''}`} onClick={() => setSortBy('updated_at')}>🕐 Recientes</button>
        </div>

        <button
          className={`btn btn-ghost btn-sm ${compareMode ? 'active' : ''}`}
          onClick={() => setCompareMode(!compareMode)}
          title={compareMode ? 'Salir de modo comparación' : 'Activar modo comparación'}
        >
          ⚖️ Comparar
        </button>

        {compareMode && selectedBuilds.length > 0 && (
          <button
            className="btn btn-ghost btn-sm"
            onClick={clearBuildSelection}
            title="Limpiar selección"
          >
            🗑️ Limpiar ({selectedBuilds.length}/3)
          </button>
        )}
      </div>

      {compareMode && selectedBuilds.length > 0 && (
        <div className="builds-comparison-bar glass-card">
          <span>Builds seleccionados para comparar: {selectedBuilds.length}/3</span>
          {selectedBuilds.length >= 2 && (
            <button className="btn btn-primary btn-sm">
              Ver comparación
            </button>
          )}
        </div>
      )}

      {/* Builds List */}
      {buildsLoading ? (
        <PageLoader />
      ) : (
        <div className="builds-grid stagger-children">
          {builds && builds.length > 0 ? builds.map((build, i) => {
            const hero = heroMap[build.hero_build?.hero_id];
            const isSelected = selectedBuilds.includes(i);
            return (
              <div key={i} className={`glass-card build-card-full ${isSelected ? 'build-card-selected' : ''} ${compareMode ? 'build-card-compare-mode' : ''}`}>
                {compareMode && (
                  <button
                    className="build-select-checkbox"
                    onClick={() => toggleBuildSelection(i)}
                    aria-label={isSelected ? 'Deseleccionar build' : 'Seleccionar build'}
                  >
                    {isSelected ? '✓' : '○'}
                  </button>
                )}
                <div className="build-card-header">
                  <div>
                    <h3>{build.hero_build?.name || 'Build sin nombre'}</h3>
                    {hero && <span className="build-hero-tag">{hero.name}</span>}
                  </div>
                  <div className="build-card-badges">
                    {build.num_weekly_favorites > 0 && (
                      <span className="badge badge-weapon">🔥 {build.num_weekly_favorites}</span>
                    )}
                    {build.num_favorites > 0 && (
                      <span className="badge badge-spirit">⭐ {build.num_favorites}</span>
                    )}
                  </div>
                </div>
                {build.hero_build?.description && (
                  <p className="build-card-desc">{build.hero_build.description}</p>
                )}
                <div className="build-card-footer">
                  {build.hero_build?.last_updated_timestamp && (
                    <span className="build-date">
                      Actualizado: {new Date(build.hero_build.last_updated_timestamp * 1000).toLocaleDateString('es-ES')}
                    </span>
                  )}
                  <span className="build-version">v{build.hero_build?.version || '?'}</span>
                </div>
              </div>
            );
          }) : (
            <div className="empty-state" style={{ gridColumn: '1 / -1' }}>
              <span className="empty-icon">📋</span>
              <p>No se encontraron builds{selectedHero ? ' para este héroe' : ''}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
