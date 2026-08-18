import { NavLink } from 'react-router-dom';
import ImageWithFallback from '../common/ImageWithFallback';
import { getHeroImageUrl, getItemImageUrl } from '../../api/deadlockApi';
import { useI18n } from '../../i18n/I18nProvider';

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
  const { t } = useI18n();
  if (!items || items.length === 0) return null;

  const categoryList = Array.isArray(categories) ? categories : [];
  const visibleItems = Array.isArray(filteredItems) ? filteredItems : [];
  const categoryFilterUnavailable = categoryFilter === 'all' && categoryList.length === 0;

  return (
    <div className="sidebar-recent">
      <div className="sidebar-recent-header">
        <span className="sidebar-recent-title">{title}</span>
        <button
          className="sidebar-category-filter-btn"
          onClick={() => onCategoryFilterChange(categoryFilter === 'all' ? categoryList[0] || 'all' : 'all')}
          title={categoryFilterUnavailable ? t('recent.assignToFilter') : categoryFilter === 'all' ? t('recent.filterByCategory') : t('recent.viewAll')}
          aria-label={categoryFilterUnavailable ? t('recent.noCategories') : categoryFilter === 'all' ? t('recent.filterByCategory') : t('recent.viewAllItems')}
          disabled={categoryFilterUnavailable}
          type="button"
        >
          🏷️
        </button>
      </div>
      {categoryFilter !== 'all' && (
        <div className="sidebar-category-filters" aria-label={t('recent.categoryFilters')}>
          <button
            className={`sidebar-category-tab ${categoryFilter === 'all' ? 'active' : ''}`}
            onClick={() => onCategoryFilterChange('all')}
          >
            {t('common.all')}
          </button>
          {categoryList.map(cat => (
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
        {type === 'heroes' ? t('recent.seenHeroes', { count: visibleItems.length }) : t('recent.seenItems', { count: visibleItems.length })}
      </div>
      <div className="sidebar-recent-list">
        {visibleItems.map(item => (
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
                title={getCategory?.(type, item.id) || t('recent.assignCategory')}
                aria-label={getCategory?.(type, item.id) ? t('recent.editCategory', { name: item.name }) : t('recent.assignCategoryTo', { name: item.name })}
                type="button"
              >
                {getCategory?.(type, item.id) || '🏷️'}
              </button>
              <button
                className="sidebar-recent-remove"
                onClick={() => onRemoveItem(item.id)}
                title={t('recent.removeRecent')}
                aria-label={t('recent.removeRecentNamed', { name: item.name })}
                type="button"
              >
                ✕
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
