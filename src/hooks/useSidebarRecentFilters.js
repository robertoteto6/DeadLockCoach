import { useMemo, useState } from 'react';

const DEFAULT_FILTER = 'all';

export default function useSidebarRecentFilters({ getCategory, recentHeroes, recentItems }) {
  const [heroCategoryFilter, setHeroCategoryFilter] = useState(DEFAULT_FILTER);
  const [itemCategoryFilter, setItemCategoryFilter] = useState(DEFAULT_FILTER);

  const heroCategories = useMemo(() => getCategory ? [] : [], [getCategory]);

  const filteredRecentHeroes = useMemo(() => {
    if (heroCategoryFilter === DEFAULT_FILTER || !getCategory) return recentHeroes;
    return recentHeroes.filter(h => getCategory('heroes', h.id) === heroCategoryFilter);
  }, [heroCategoryFilter, recentHeroes, getCategory]);

  const filteredRecentItems = useMemo(() => {
    if (itemCategoryFilter === DEFAULT_FILTER || !getCategory) return recentItems;
    return recentItems.filter(i => getCategory('items', i.id) === itemCategoryFilter);
  }, [itemCategoryFilter, recentItems, getCategory]);

  return {
    heroCategoryFilter,
    setHeroCategoryFilter,
    itemCategoryFilter,
    setItemCategoryFilter,
    filteredRecentHeroes,
    filteredRecentItems,
  };
}
