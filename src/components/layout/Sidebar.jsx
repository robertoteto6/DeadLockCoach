import { useState, useEffect } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  HomeIcon,
  SwordIcon,
  ShoppingIcon,
  ClipboardIcon,
  TargetIcon,
  TrophyIcon,
  UserIcon,
  LightningIcon,
  ActivityIcon,
  RadioIcon,
  BarChartIcon,
  StarIcon,
} from "../common/Icon";
import { useData } from "../../context/DataContext";
import { useTheme } from "../../hooks/useTheme";
import { useColorblind } from "../../hooks/useColorblind";
import { useRecentHeroes } from "../../hooks/useRecentHeroes";
import { useRecentItems } from "../../hooks/useRecentItems";
import { useSearchHistory } from "../../hooks/useSearchHistory";
import { useFavorites } from "../../hooks/useFavorites";
import useFocusTrap from "../../hooks/useFocusTrap";
import useModalTransition from "../../hooks/useModalTransition";
import { useTourContext } from "../common/TourContext";
import KeyboardShortcuts from "../common/KeyboardShortcuts";
import KeyboardTooltip from "../common/KeyboardTooltip";
import SearchModal from "./SearchModal";
import SettingsDropdown from "./SettingsDropdown";
import CategoryModal from "./CategoryModal";
import RecentSection from "./RecentSection";
import useSidebarPreferences from "../../hooks/useSidebarPreferences";
import useSidebarSearch from "../../hooks/useSidebarSearch";
import useSidebarRecentFilters from "../../hooks/useSidebarRecentFilters";
import useKeyboardShortcuts from "../../hooks/useKeyboardShortcuts";
import { useAchievements } from "../../hooks/useAchievements";
import CacheIndicator from "../common/CacheIndicator";
import { getCacheSummary, CACHE_EVENT_NAME } from "../../api/deadlockApi";
import { prefetchRoute } from "../../utils/routePrefetch";
import { useI18n } from "../../i18n/I18nProvider";
import "./Sidebar.css";

function getNavItems(t) {
  return [
    { path: "/", routeName: "dashboard", icon: <HomeIcon />, label: t("nav.home"), keywords: "inicio home principal dashboard" },
    {
      path: "/live-game",
      routeName: "liveGame",
      icon: <ActivityIcon />,
      label: t("nav.liveGame"),
      keywords: "live directo partida activa en vivo",
    },
    {
      path: "/active-matches",
      routeName: "activeMatches",
      icon: <RadioIcon />,
      label: t("nav.activeMatches"),
      keywords: "partidas en vivo espectador active matches",
    },
    {
      path: "/heroes",
      routeName: "heroes",
      icon: <SwordIcon />,
      label: t("nav.heroes"),
      keywords: "heroes personajes campeones",
    },
    { path: "/items", routeName: "items", icon: <ShoppingIcon />, label: t("nav.items"), keywords: "items objetos equipo" },
    { path: "/builds", routeName: "builds", icon: <ClipboardIcon />, label: t("nav.builds"), keywords: "builds configuraciones" },
    {
      path: "/counter-pick",
      routeName: "counterPick",
      icon: <TargetIcon />,
      label: t("nav.counterPick"),
      badge: t("nav.badgeDraft"),
      keywords: "counter counterpick counters contrapick draft picks composicion enemigos",
    },
    {
      path: "/compare",
      routeName: "compare",
      icon: <BarChartIcon />,
      label: t("nav.compare"),
      keywords: "comparar vs versus comparacion",
    },
    {
      path: "/leaderboard",
      routeName: "leaderboard",
      icon: <TrophyIcon />,
      label: t("nav.leaderboard"),
      keywords: "ranking clasificacion top leaderboard",
    },
    {
      path: "/achievements",
      routeName: "achievements",
      icon: <StarIcon />,
      label: t("nav.achievements"),
      keywords: "logros progreso medallas trofeos stats coach nivel level achievements",
    },
    { path: "/profile", routeName: "profile", icon: <UserIcon />, label: t("nav.profile"), keywords: "perfil jugador stats" },
  ];
}

export default function Sidebar() {
  const { t } = useI18n();
  const navItems = getNavItems(t);
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobileTransition = useModalTransition(mobileOpen, 250);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [categoryModalType, setCategoryModalType] = useState(null);
  const [categoryModalId, setCategoryModalId] = useState(null);
  const [newCategoryName, setNewCategoryName] = useState("");
  const navigate = useNavigate();
  const { heroes, items, heroStats } = useData();
  const { recentHeroes, removeRecentHero } = useRecentHeroes();
  const { recentItems, removeRecentItem } = useRecentItems();
  const {
    history: searchHistory,
    addToHistory,
    clearHistory,
    removeFromHistory,
  } = useSearchHistory();
  const { theme, toggleTheme } = useTheme();
  const { colorblindMode, setColorblind } = useColorblind();
  const { setCategory, getCategory, getAllCategories } = useFavorites();
  const { tourEnabled, toggleTourEnabled, startTour } = useTourContext();
  const { fontSize, setFontSize, highContrast, setHighContrast, reduceMotion, setReduceMotion } = useSidebarPreferences();
  const { trackSearch } = useAchievements();
  const [cacheInfo, setCacheInfo] = useState({ isCached: false, lastUpdated: null, size: null });
  useEffect(() => {
    const updateCacheInfo = () => {
      try {
        const summary = getCacheSummary();
        if (summary.count > 0) {
          setCacheInfo({ isCached: true, lastUpdated: summary.lastUpdated, size: summary.sizeBytes });
        } else {
          setCacheInfo({ isCached: false, lastUpdated: null, size: null });
        }
      } catch {
        setCacheInfo({ isCached: false, lastUpdated: null, size: null });
      }
    };
    updateCacheInfo();
    const onCacheUpdate = () => updateCacheInfo();
    const onFocus = () => updateCacheInfo();
    window.addEventListener(CACHE_EVENT_NAME, onCacheUpdate);
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener(CACHE_EVENT_NAME, onCacheUpdate);
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  const {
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
  } = useSidebarSearch({
    heroes,
    items,
    heroStats,
    navItems,
    searchHistory,
    recentHeroes,
    recentItems,
  });

  const {
    heroCategoryFilter,
    setHeroCategoryFilter,
    itemCategoryFilter,
    setItemCategoryFilter,
    filteredRecentHeroes,
    filteredRecentItems,
  } = useSidebarRecentFilters({
    getCategory,
    recentHeroes,
    recentItems,
  });

  const settingsTransition = useModalTransition(settingsOpen, 200);
  const settingsRef = useFocusTrap(settingsTransition.visible);
  const shortcutsRef = useFocusTrap(shortcutsOpen);

  const closeMobile = () => setMobileOpen(false);

  const handleOpenCategoryModal = (type, id) => {
    setCategoryModalType(type);
    setCategoryModalId(id);
    setNewCategoryName(getCategory(type, id) || "");
    setCategoryModalOpen(true);
  };

  const handleSaveCategory = () => {
    if (categoryModalType && categoryModalId) {
      setCategory(categoryModalType, categoryModalId, newCategoryName);
      setCategoryModalOpen(false);
      setNewCategoryName("");
    }
  };

  const handleHeroSelect = (heroId) => {
    const hero = heroList.find((h) => h.id === heroId);
    if (hero) addToHistory(searchQuery, { type: "hero", id: heroId, name: hero.name });
    trackSearch();
    navigate(`/heroes/${heroId}`);
    resetSearch();
    closeMobile();
  };

  const handleItemSelect = (itemId) => {
    const item = itemList.find((i) => i.id === itemId);
    if (item) addToHistory(searchQuery, { type: "item", id: itemId, name: item.name });
    trackSearch();
    navigate(`/items?search=${encodeURIComponent(item?.name || "")}`);
    resetSearch();
    closeMobile();
  };

  const handlePageSelect = (path) => {
    const page = navItems.find((n) => n.path === path);
    if (page) addToHistory(searchQuery, { type: "page", path, label: page.label });
    trackSearch();
    navigate(path);
    resetSearch();
    closeMobile();
  };

  const handleSearchClose = () => resetSearch();
  const handleSettingsClose = () => setSettingsOpen(false);
  const handleShortcutsClose = () => setShortcutsOpen(false);

  const handleSearchResultSelect = (index, result) => {
    if (typeof result === "object" && result) {
      if (result.type === "hero") handleHeroSelect(result.hero.id);
      else if (result.type === "item") handleItemSelect(result.item.id);
      else if (result.type === "page") handlePageSelect(result.item.path);
      return;
    }
    setSelectedIndex(index);
  };

  useKeyboardShortcuts({
    onOpenSearch: () => setSearchOpen(true),
    onCloseSearch: () => setSearchOpen(false),
    onToggleShortcuts: () => setShortcutsOpen((prev) => !prev),
    onEscape: () => {
      if (settingsOpen) setSettingsOpen(false);
      if (shortcutsOpen) setShortcutsOpen(false);
    },
    onNavigate: navigate,
    searchOpen,
    searchQuery,
    searchResults,
    searchHistory,
    recentHeroes,
    selectedIndex,
    onResultSelect: handleSearchResultSelect,
  });

  return (
    <>
      <button
        className="sidebar-hamburger"
        onClick={() => setMobileOpen(true)}
        aria-label={t("nav.openMenu")}
        aria-expanded={mobileOpen}
      >
        <span className="hamburger-line" />
        <span className="hamburger-line" />
        <span className="hamburger-line" />
      </button>
      {mobileTransition.visible && (
        <button
          className={`sidebar-overlay ${mobileTransition.animating ? "overlay-enter" : "overlay-exit"}`}
          onClick={closeMobile}
          aria-label={t("nav.closeMenu")}
          type="button"
        />
      )}

      <KeyboardTooltip shortcut="/" position="right">
        <button
          className="sidebar-search-trigger"
          onClick={() => setSearchOpen(true)}
          aria-label={t("nav.quickSearch")}
          id="search"
        >
          <span>🔍</span>
          <span>{t("nav.quickSearch")}</span>
          <span className="search-shortcut">/</span>
        </button>
      </KeyboardTooltip>

      <SearchModal
        isOpen={searchOpen}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        searchFilterType={searchFilterType}
        setSearchFilterType={setSearchFilterType}
        searchResults={searchResults}
        searchSuggestions={searchSuggestions}
        searchHistory={searchHistory}
        recentHeroes={recentHeroes}
        selectedIndex={selectedIndex}
        hoveredResult={hoveredResult}
        setHoveredResult={setHoveredResult}
        statsMap={statsMap}
        onHeroSelect={handleHeroSelect}
        onItemSelect={handleItemSelect}
        onPageSelect={handlePageSelect}
        onClose={handleSearchClose}
        clearHistory={clearHistory}
        removeFromHistory={removeFromHistory}
      />

      <aside
        className={`sidebar ${mobileTransition.animating ? "sidebar-open" : ""}`}
        aria-label={t("nav.main")}
      >
        <div className="sidebar-brand">
          <div className="brand-icon">
            <LightningIcon />
          </div>
          <div className="brand-text">
            <span className="brand-name">Deadlock</span>
            <span className="brand-sub">Coach</span>
          </div>
        </div>

        <RecentSection
          title={t("nav.recentHeroes")}
          items={recentHeroes}
          filteredItems={filteredRecentHeroes}
          type="heroes"
          categoryFilter={heroCategoryFilter}
          categories={getAllCategories("heroes")}
          onCategoryFilterChange={setHeroCategoryFilter}
          onRemoveItem={removeRecentHero}
          onOpenCategoryModal={handleOpenCategoryModal}
          getCategory={getCategory}
          closeMobile={closeMobile}
        />

        <RecentSection
          title={t("nav.recentItems")}
          items={recentItems}
          filteredItems={filteredRecentItems}
          type="items"
          categoryFilter={itemCategoryFilter}
          categories={getAllCategories("items")}
          onCategoryFilterChange={setItemCategoryFilter}
          onRemoveItem={removeRecentItem}
          onOpenCategoryModal={handleOpenCategoryModal}
          getCategory={getCategory}
          closeMobile={closeMobile}
        />

        <nav className="sidebar-nav" id="navigation">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
              end={item.path === "/"}
              onClick={closeMobile}
              onMouseEnter={() => item.routeName && prefetchRoute(item.routeName)}
              onFocus={() => item.routeName && prefetchRoute(item.routeName)}
              onTouchStart={() => item.routeName && prefetchRoute(item.routeName)}
            >
              <span className="nav-icon" aria-hidden="true">
                {item.icon}
              </span>
              <span className="nav-label">{item.label}</span>
              {item.badge && <span className="nav-badge">{item.badge}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-footer-badge">
            <div className="api-status-label">
              <span className="footer-dot" />
              <span>Deadlock API</span>
            </div>
            <CacheIndicator isCached={cacheInfo.isCached} lastUpdated={cacheInfo.lastUpdated} size={cacheInfo.size} />
          </div>
          <div className="sidebar-footer-actions">
            <button
              className="theme-toggle-btn"
              onClick={() => setShortcutsOpen(true)}
              aria-label={t("nav.viewShortcuts")}
              title={t("nav.keyboardShortcuts")}
            >
              ⌨️
            </button>
            <button
              className="theme-toggle-btn"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? t("nav.themeToLight") : t("nav.themeToDark")}
            >
              {theme === "dark" ? "☀️" : "🌙"}
            </button>
            <button
              className="theme-toggle-btn"
              onClick={() => setSettingsOpen(!settingsOpen)}
              aria-label={t("nav.settingsA11y")}
            >
              ⚙️
            </button>
          </div>
        </div>

        <SettingsDropdown
          isOpen={settingsTransition.visible}
          animating={settingsTransition.animating}
          colorblindMode={colorblindMode}
          setColorblind={setColorblind}
          fontSize={fontSize}
          onFontSizeChange={setFontSize}
          highContrast={highContrast}
          onContrastToggle={() => setHighContrast((prev) => !prev)}
          reduceMotion={reduceMotion}
          onReduceMotionToggle={() => setReduceMotion((prev) => !prev)}
          tourEnabled={tourEnabled}
          onTourToggle={toggleTourEnabled}
          onStartTour={() => {
            startTour();
            setSettingsOpen(false);
          }}
          onClose={handleSettingsClose}
          settingsRef={settingsRef}
        />

        <KeyboardShortcuts
          isOpen={shortcutsOpen}
          onClose={handleShortcutsClose}
          modalRef={shortcutsRef}
        />

        <CategoryModal
          isOpen={categoryModalOpen}
          type={categoryModalType}
          itemId={categoryModalId}
          categoryName={newCategoryName}
          setCategoryName={setNewCategoryName}
          existingCategories={
            categoryModalType === "heroes" ? getAllCategories("heroes") : getAllCategories("items")
          }
          onSave={handleSaveCategory}
          onClose={() => setCategoryModalOpen(false)}
        />
      </aside>
    </>
  );
}
