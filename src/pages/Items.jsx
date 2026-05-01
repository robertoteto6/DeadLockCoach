import { useState, useMemo } from 'react';
import { useApi } from '../hooks/useApi';
import { getItems, getItemStats, getItemImageUrl } from '../api/deadlockApi';
import { WinRateIndicator } from '../components/common/StatBar';
import { PageLoader } from '../components/common/LoadingSkeleton';
import ErrorMessage from '../components/common/ErrorMessage';
import Breadcrumb from '../components/common/Breadcrumb';
import Pagination from '../components/common/Pagination';
import './Items.css';

const CATEGORY_MAP = {
  0: { name: 'Weapon', badge: 'badge-weapon', color: 'weapon' },
  1: { name: 'Vitality', badge: 'badge-vitality', color: 'vitality' },
  2: { name: 'Spirit', badge: 'badge-spirit', color: 'spirit' },
};

export default function Items() {
  const { data: items, loading: itemsLoading, error: itemsError, refetch: refetchItems } = useApi(() => getItems());
  const { data: itemStats, loading: statsLoading, error: statsError, refetch: refetchStats } = useApi(() => getItemStats({ min_matches: 200 }));
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sortBy, setSortBy] = useState('winrate');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 50;

  const loading = itemsLoading || statsLoading;
  const error = itemsError || statsError;

  // Build stats map
  const statsMap = useMemo(() => {
    const map = {};
    if (itemStats) {
      itemStats.forEach(s => { map[s.item_id] = s; });
    }
    return map;
  }, [itemStats]);

  // Build sorted item list
  const itemList = useMemo(() => {
    if (!items) return [];
    let list = Object.values(items).filter(i => i.name && i.id);

    // Filter by search
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(i => i.name.toLowerCase().includes(q));
    }

    // Filter by category
    if (categoryFilter !== 'all') {
      list = list.filter(i => String(i.item_slot_type) === categoryFilter);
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
        case 'cost':
          return (a.cost || 0) - (b.cost || 0);
        default:
          return 0;
      }
    });

    return list;
  }, [items, search, categoryFilter, sortBy, statsMap]);

  const totalPages = Math.ceil(itemList.length / PAGE_SIZE);
  const paginatedItems = itemList.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // Reset page when filters change
  useMemo(() => {
    setPage(1);
  }, [search, categoryFilter, sortBy]);

  if (loading) return <PageLoader />;
  if (error) return (
    <div className="page-content animate-in">
      <ErrorMessage error={error} onRetry={() => { refetchItems(); refetchStats(); }} />
    </div>
  );

  return (
    <div className="page-content animate-in">
      <Breadcrumb items={[{ label: 'Ítems' }]} />
      <div className="page-header">
        <h1>🛒 Ítems</h1>
        <p>Explora todos los ítems de Deadlock con estadísticas de win rate.</p>
      </div>

      {/* Controls */}
      <div className="items-controls">
        <input
          type="text"
          className="input"
          placeholder="🔍 Buscar ítem..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ maxWidth: 280 }}
          id="item-search"
        />

        <div className="tabs">
          <button className={`tab ${categoryFilter === 'all' ? 'active' : ''}`} onClick={() => setCategoryFilter('all')}>Todos</button>
          <button className={`tab ${categoryFilter === '0' ? 'active' : ''}`} onClick={() => setCategoryFilter('0')}>⚔️ Weapon</button>
          <button className={`tab ${categoryFilter === '1' ? 'active' : ''}`} onClick={() => setCategoryFilter('1')}>💚 Vitality</button>
          <button className={`tab ${categoryFilter === '2' ? 'active' : ''}`} onClick={() => setCategoryFilter('2')}>💜 Spirit</button>
        </div>

        <div className="tabs">
          <button className={`tab ${sortBy === 'winrate' ? 'active' : ''}`} onClick={() => setSortBy('winrate')}>Win Rate</button>
          <button className={`tab ${sortBy === 'pickrate' ? 'active' : ''}`} onClick={() => setSortBy('pickrate')}>Pick Rate</button>
          <button className={`tab ${sortBy === 'cost' ? 'active' : ''}`} onClick={() => setSortBy('cost')}>Coste</button>
          <button className={`tab ${sortBy === 'name' ? 'active' : ''}`} onClick={() => setSortBy('name')}>Nombre</button>
        </div>
      </div>

      {/* Items Table */}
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
              const wr = stat ? ((stat.wins / stat.matches) * 100) : null;
              const cat = CATEGORY_MAP[item.item_slot_type];
              const globalIndex = (page - 1) * PAGE_SIZE + i;
              return (
                <tr key={item.id} className="clickable-row">
                  <td data-label="#" style={{ color: 'var(--text-muted)' }}>#{globalIndex + 1}</td>
                  <td data-label="Ítem">
                    <div className="item-name-cell">
                      <img
                        src={getItemImageUrl(item.id)}
                        alt={item.name}
                        className="item-icon"
                        loading="lazy"
                        onError={(e) => { e.target.style.display = 'none'; }}
                      />
                      <span style={{ fontWeight: 500 }}>{item.name}</span>
                    </div>
                  </td>
                  <td data-label="Categoría">
                    {cat && <span className={`badge ${cat.badge}`}>{cat.name}</span>}
                  </td>
                  <td data-label="Coste" style={{ fontFamily: 'var(--font-display)', fontWeight: 600 }}>
                    {item.cost ? `${item.cost}` : '—'}
                  </td>
                  <td data-label="Win Rate">
                    {wr !== null ? <WinRateIndicator winRate={wr} size="sm" /> : '—'}
                  </td>
                  <td data-label="Partidas" style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                    {stat?.matches?.toLocaleString() || '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {totalPages > 1 && <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />}
      </div>

      {itemList.length === 0 && (
        <div className="empty-state">
          <span className="empty-icon">🔍</span>
          <p className="empty-title">No se encontraron ítems</p>
          <p className="empty-description">No hay ítems que coincidan con tu búsqueda actual</p>
          
          <div className="empty-state-actions">
            <div className="quick-filters">
              <p className="quick-filters-title">Filtros rápidos:</p>
              <div className="quick-filter-buttons">
                <button className="btn btn-ghost btn-sm" onClick={() => { setSearch(''); setCategoryFilter('all'); }}>
                  Ver todos los ítems
                </button>
                <button className="btn btn-ghost btn-sm" onClick={() => { setSearch(''); setCategoryFilter('weapon'); }}>
                  Armas
                </button>
                <button className="btn btn-ghost btn-sm" onClick={() => { setSearch(''); setCategoryFilter('vitality'); }}>
                  Vitalidad
                </button>
                <button className="btn btn-ghost btn-sm" onClick={() => { setSearch(''); setCategoryFilter('spirit'); }}>
                  Espíritu
                </button>
              </div>
            </div>
            
            <div className="empty-state-tips">
              <p className="empty-tips-title">Consejos:</p>
              <ul>
                <li>Usa la búsqueda fuzzy para encontrar ítems con nombres similares</li>
                <li>Filtra por categoría para encontrar el tipo de ítem que necesitas</li>
                <li>Explora los ítems más populares del meta actual</li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
