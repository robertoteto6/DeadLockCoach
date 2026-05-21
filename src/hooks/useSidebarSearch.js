import { useMemo, useState, useEffect } from 'react';
import useDebounce from './useDebounce';
import { fuzzySearch } from '../utils/fuzzySearch';

const MAX_RESULTS = 12;

const normalizeList = (value) => {
  if (Array.isArray(value)) return value;
  if (value && Array.isArray(value.data)) return value.data;
  if (value && Array.isArray(value.items)) return value.items;
  if (value && Array.isArray(value.heroes)) return value.heroes;
  if (value && Array.isArray(value.stats)) return value.stats;
  if (value && Array.isArray(value.patches)) return value.patches;
  if (value && Array.isArray(value.matches)) return value.matches;
  return [];
};

const buildStatsMap = (heroStats) => {
  const map = {};
  normalizeList(heroStats).forEach(s => {
    map[s.hero_id] = s;
  });
  return map;
};

export default function useSidebarSearch({
  heroes,
  items,
  heroStats,
  navItems,
  searchHistory,
  recentHeroes,
  recentItems,
}) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFilterType, setSearchFilterType] = useState('all');
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [hoveredResult, setHoveredResult] = useState(null);
  const debouncedSearchQuery = useDebounce(searchQuery, 300);

  const heroList = useMemo(() => normalizeList(heroes).filter(h => h.name).sort((a, b) => a.name.localeCompare(b.name)), [heroes]);
  const itemList = useMemo(() => normalizeList(items).filter(i => i.name).sort((a, b) => a.name.localeCompare(b.name)), [items]);
  const statsMap = useMemo(() => buildStatsMap(heroStats), [heroStats]);

  const searchResults = useMemo(() => {
    if (!debouncedSearchQuery.trim()) return [];
    const q = debouncedSearchQuery.toLowerCase().trim();
    const results = [];

    if (searchFilterType === 'all' || searchFilterType === 'page') {
      fuzzySearch(q, navItems, (item) => `${item.label} ${item.keywords}`).forEach(item => {
        results.push({ type: 'page', item, priority: item._matchScore > 0.9 ? 1 : 2, _matchScore: item._matchScore });
      });
    }

    if (searchFilterType === 'all' || searchFilterType === 'hero') {
      fuzzySearch(q, heroList, (hero) => hero.name).forEach(hero => {
        results.push({ type: 'hero', hero, priority: hero._matchScore > 0.9 ? 1 : 3, _matchScore: hero._matchScore });
      });
    }

    if (searchFilterType === 'all' || searchFilterType === 'item') {
      fuzzySearch(q, itemList, (item) => item.name).forEach(item => {
        results.push({ type: 'item', item, priority: item._matchScore > 0.9 ? 2 : 4, _matchScore: item._matchScore });
      });
    }

    return results
      .sort((a, b) => (a.priority !== b.priority ? a.priority - b.priority : (b._matchScore || 0) - (a._matchScore || 0)))
      .slice(0, MAX_RESULTS);
  }, [debouncedSearchQuery, searchFilterType, navItems, heroList, itemList]);

  const searchSuggestions = useMemo(() => {
    if (!debouncedSearchQuery.trim() || debouncedSearchQuery.length < 2) return [];
    const q = debouncedSearchQuery.toLowerCase().trim();
    const suggestions = [];

    searchHistory.forEach(h => {
      if (h.query.toLowerCase().startsWith(q) && !suggestions.some(s => s.text === h.query)) {
        suggestions.push({ text: h.query, type: 'history', icon: '🕐' });
      }
    });

    recentHeroes.forEach(hero => {
      if (hero.name.toLowerCase().startsWith(q) && !suggestions.some(s => s.text === hero.name)) {
        suggestions.push({ text: hero.name, type: 'recent', icon: '⭐', heroId: hero.id });
      }
    });

    recentItems.forEach(item => {
      if (item.name.toLowerCase().startsWith(q) && !suggestions.some(s => s.text === item.name)) {
        suggestions.push({ text: item.name, type: 'recent', icon: '⭐', itemId: item.id });
      }
    });

    heroList
      .map(hero => ({ ...hero, winRate: statsMap[hero.id] ? (statsMap[hero.id].wins / statsMap[hero.id].matches) * 100 : 0 }))
      .sort((a, b) => b.winRate - a.winRate)
      .forEach(hero => {
        if (hero.name.toLowerCase().startsWith(q) && !suggestions.some(s => s.text === hero.name) && suggestions.length < 8) {
          suggestions.push({ text: hero.name, type: 'hero', icon: '⚔️', heroId: hero.id, winRate: hero.winRate });
        }
      });

    itemList.forEach(item => {
      if (item.name.toLowerCase().startsWith(q) && !suggestions.some(s => s.text === item.name) && suggestions.length < 12) {
        suggestions.push({ text: item.name, type: 'item', icon: '🛒', itemId: item.id });
      }
    });

    return suggestions.slice(0, 10);
  }, [debouncedSearchQuery, heroList, itemList, searchHistory, recentHeroes, recentItems, statsMap]);

  useEffect(() => {
    setSelectedIndex(-1);
    setHoveredResult(null);
    // eslint-disable-next-line react-hooks/set-state-in-effect
  }, [searchQuery, searchResults.length]);

  const resetSearch = () => {
    setSearchOpen(false);
    setSearchQuery('');
    setSearchFilterType('all');
    setSelectedIndex(-1);
    setHoveredResult(null);
  };

  return {
    searchOpen,
    setSearchOpen,
    searchQuery,
    setSearchQuery,
    searchFilterType,
    setSearchFilterType,
    selectedIndex,
    setSelectedIndex,
    hoveredResult,
    setHoveredResult,
    searchResults,
    searchSuggestions,
    heroList,
    itemList,
    statsMap,
    resetSearch,
  };
}
