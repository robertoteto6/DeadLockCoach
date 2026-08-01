import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Sidebar from '../Sidebar';

vi.mock('../../../hooks/useApi', () => ({
  useApi: vi.fn(() => ({ data: {} })),
}));

vi.mock('../../../hooks/useRecentHeroes', () => ({
  useRecentHeroes: vi.fn(() => ({ recentHeroes: [], removeRecentHero: vi.fn() })),
}));

vi.mock('../../../hooks/useRecentItems', () => ({
  useRecentItems: vi.fn(() => ({ recentItems: [], removeRecentItem: vi.fn() })),
}));

vi.mock('../../../hooks/useSearchHistory', () => ({
  useSearchHistory: vi.fn(() => ({ history: [], addToHistory: vi.fn(), clearHistory: vi.fn(), removeFromHistory: vi.fn() })),
}));

vi.mock('../../../hooks/useTheme', () => ({
  useTheme: vi.fn(() => ({ theme: 'dark', toggleTheme: vi.fn() })),
}));

vi.mock('../../../hooks/useColorblind', () => ({
  useColorblind: vi.fn(() => ({ colorblindMode: 'none', setColorblind: vi.fn() })),
}));

vi.mock('../../../hooks/useFavorites', () => ({
  useFavorites: vi.fn(() => ({ setCategory: vi.fn(), getCategory: vi.fn(() => ''), getAllCategories: vi.fn(() => []) })),
}));

vi.mock('../../../hooks/useSidebarPreferences', () => ({
  default: vi.fn(() => ({ fontSize: 'normal', setFontSize: vi.fn(), highContrast: false, setHighContrast: vi.fn() })),
}));

vi.mock('../../../hooks/useSidebarSearch', () => ({
  default: vi.fn(() => ({
    searchOpen: false,
    setSearchOpen: vi.fn(),
    searchQuery: '',
    setSearchQuery: vi.fn(),
    searchFilterType: 'all',
    setSearchFilterType: vi.fn(),
    selectedIndex: -1,
    setSelectedIndex: vi.fn(),
    hoveredResult: null,
    setHoveredResult: vi.fn(),
    searchResults: [],
    searchSuggestions: [],
    heroList: [],
    itemList: [],
    statsMap: {},
    resetSearch: vi.fn(),
  })),
}));

vi.mock('../../../hooks/useSidebarRecentFilters', () => ({
  default: vi.fn(() => ({
    heroCategoryFilter: 'all',
    setHeroCategoryFilter: vi.fn(),
    itemCategoryFilter: 'all',
    setItemCategoryFilter: vi.fn(),
    filteredRecentHeroes: [],
    filteredRecentItems: [],
  })),
}));

vi.mock('../../../hooks/useFocusTrap', () => ({
  default: vi.fn(() => ({ current: null })),
}));

vi.mock('../../common/TourContext', () => ({
  useTourContext: vi.fn(() => ({ tourEnabled: true, toggleTourEnabled: vi.fn(), startTour: vi.fn() })),
}));

vi.mock('../../../api/deadlockApi', () => ({
  getHeroes: vi.fn(),
  getItems: vi.fn(),
  getHeroStats: vi.fn(),
  getAllCachedData: vi.fn(() => ({})),
  getCacheTimestamp: vi.fn(() => null),
  getCacheSummary: vi.fn(() => ({ count: 0, lastUpdated: null, sizeBytes: 0 })),
  CACHE_EVENT_NAME: 'deadlockcoach:cache-update',
}));

vi.mock('../../../context/DataContext', () => ({
  DataProvider: ({ children }) => children,
  useData: vi.fn(() => ({
    heroes: {},
    heroMap: {},
    items: {},
    itemMap: {},
    heroStats: [],
    heroesLoading: false,
    itemsLoading: false,
    statsLoading: false,
    heroesError: null,
    itemsError: null,
    statsError: null,
    refetchHeroes: vi.fn(),
    refetchItems: vi.fn(),
    refetchStats: vi.fn(),
    isReady: false,
    isLoading: false,
  })),
}));

vi.mock('../SearchModal', () => ({ default: () => <div data-testid="search-modal" /> }));
vi.mock('../SettingsDropdown', () => ({ default: () => <div data-testid="settings-dropdown" /> }));
vi.mock('../CategoryModal', () => ({ default: () => <div data-testid="category-modal" /> }));
vi.mock('../../common/KeyboardShortcuts', () => ({ default: () => <div data-testid="shortcuts" /> }));

const renderSidebar = () => render(<MemoryRouter><Sidebar /></MemoryRouter>);

describe('Sidebar', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders navigation and action controls', () => {
    renderSidebar();
    expect(screen.getByLabelText('Abrir menú de navegación')).toBeInTheDocument();
    expect(screen.getByLabelText('Búsqueda rápida')).toBeInTheDocument();
    expect(screen.getByLabelText('Configuración de accesibilidad')).toBeInTheDocument();
  });

  it('opens mobile overlay when hamburger is clicked', () => {
    renderSidebar();
    fireEvent.click(screen.getByLabelText('Abrir menú de navegación'));
    expect(screen.getByLabelText('Cerrar menú')).toBeInTheDocument();
  });
});
