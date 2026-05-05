import { NavLink } from 'react-router-dom';
import ImageWithFallback from '../common/ImageWithFallback';
import { getHeroImageUrl, getItemImageUrl } from '../../api/deadlockApi';

export default function RecentSection({
  title,
  items,
  filteredItems,
  type,
  categoryFilter,
  categories,
  onCategoryFilterChange,
  onRemoveItem,
  onOpenCategoryModal,
  getCategory,
  closeMobile,
}) {
  if (!items || items.length === 0) return null;

  return (
    <div className="sidebar-recent">
      <div className="sidebar-recent-header">
        <span className="sidebar-recent-title">{title}</span>
        <button
          className="sidebar-category-filter-btn"
          onClick={() => onCategoryFilterChange(categoryFilter === 'all' ? categories[0] || 'all' : 'all')}
          title={categoryFilter === 'all' ? 'Filtrar por categoría' : 'Ver todos'}
          aria-label={categoryFilter === 'all' ? 'Filtrar por categoría' : 'Ver todos los elementos'}
        >
          🏷️
        </button>
      </div>
      {categoryFilter !== 'all' && (
        <div className="sidebar-category-filters" aria-label="Filtros por categoría">
          <button
            className={`sidebar-category-tab ${categoryFilter === 'all' ? 'active' : ''}`}
            onClick={() => onCategoryFilterChange('all')}
          >
            Todos
          </button>
          {categories.map(cat => (
            <button
              key={cat}
              className={`sidebar-category-tab ${categoryFilter === cat ? 'active' : ''}`}
              onClick={() => onCategoryFilterChange(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      )}
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {filteredItems.length} {type === 'heroes' ? 'héroes' : 'ítems'} vistos recientemente
      </div>
      <div className="sidebar-recent-list">
        {filteredItems.map(item => (
          <div key={`recent-${item.id}`} className="sidebar-recent-item-with-category">
            <NavLink
              to={type === 'heroes' ? `/heroes/${item.id}` : `/items?search=${encodeURIComponent(item.name)}`}
              className={({ isActive }) => `sidebar-recent-item ${isActive ? 'active' : ''}`}
              onClick={closeMobile}
              title={item.name}
            >
              <ImageWithFallback
                src={type === 'heroes' ? getHeroImageUrl(item) : getItemImageUrl(item)}
                alt={item.name}
                className="sidebar-recent-img"
                fallbackIcon={type === 'heroes' ? '⚔️' : '📦'}
              />
              <span className="sidebar-recent-name">{item.name}</span>
            </NavLink>
            <div className="sidebar-recent-actions">
              <button
                className="sidebar-set-category-btn"
                onClick={() => onOpenCategoryModal(type, item.id)}
                title={getCategory?.(type, item.id) || 'Asignar categoría'}
              >
                {getCategory?.(type, item.id) || '🏷️'}
              </button>
              {type === 'heroes' && (
                <button
                  className="sidebar-recent-remove"
                  onClick={() => onRemoveItem(item.id)}
                  title="Eliminar de recientes"
                  aria-label={`Eliminar ${item.name} de recientes`}
                >
                  ✕
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
