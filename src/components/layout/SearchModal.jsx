import { highlightMatch } from "../../utils/fuzzySearch";
import ImageWithFallback from "../common/ImageWithFallback";
import { getHeroImageUrl, getItemImageUrl } from "../../api/deadlockApi";
import { getHeroRoleLabel } from "../../utils/coachingEngine";
import useModalTransition from "../../hooks/useModalTransition";
import useFocusTrap from "../../hooks/useFocusTrap";
import { useI18n } from "../../i18n/I18nProvider";
import { formatNumber } from "../../i18n";

export default function SearchModal({
  isOpen,
  searchQuery,
  setSearchQuery,
  searchFilterType,
  setSearchFilterType,
  searchResults,
  searchSuggestions,
  searchHistory,
  recentHeroes,
  selectedIndex,
  hoveredResult,
  setHoveredResult,
  statsMap,
  onHeroSelect,
  onItemSelect,
  onPageSelect,
  onClose,
  clearHistory,
  removeFromHistory,
}) {
  const { t } = useI18n();
  const { visible, animating } = useModalTransition(isOpen, 200);
  const modalRef = useFocusTrap(visible);

  if (!visible) return null;
  const handleResultAction = (result) => {
    if (result.type === "hero") onHeroSelect(result.hero.id);
    else if (result.type === "item") onItemSelect(result.item.id);
    else onPageSelect(result.item.path);
  };

  const handleHistoryAction = (entry) => {
    setSearchQuery(entry.query);
    if (entry.result?.type === "hero") onHeroSelect(entry.result.id);
    else if (entry.result?.type === "item") onItemSelect(entry.result.id);
    else if (entry.result?.type === "page") onPageSelect(entry.result.path);
  };

  const renderResult = (result, i) => (
    <div
      key={`${result.type}-${i}`}
      className={`search-result-item search-result-${result.type} ${selectedIndex === i ? "search-result-selected" : ""}`}
      onClick={() => handleResultAction(result)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleResultAction(result);
        }
      }}
      onMouseEnter={() => setHoveredResult?.(result)}
      onMouseLeave={() => setHoveredResult?.(null)}
    >
      {result.type === "hero" && (
        <>
          <ImageWithFallback
            src={getHeroImageUrl(result.hero)}
            alt=""
            className="search-result-img"
            fallbackIcon="⚔️"
          />
          <span>
            {highlightMatch(searchQuery, result.hero.name).map((f, i) =>
              f.highlight ? <mark key={i}>{f.text}</mark> : <span key={i}>{f.text}</span>
            )}
          </span>
          <span className="search-result-type">{t("common.hero")}</span>
        </>
      )}
      {result.type === "item" && (
        <>
          <ImageWithFallback
            src={getItemImageUrl(result.item)}
            alt=""
            className="search-result-img"
            fallbackIcon="📦"
          />
          <span>
            {highlightMatch(searchQuery, result.item.name).map((f, i) =>
              f.highlight ? <mark key={i}>{f.text}</mark> : <span key={i}>{f.text}</span>
            )}
          </span>
          <span className="search-result-type">{t("common.item")}</span>
        </>
      )}
      {result.type === "page" && (
        <>
          <span className="search-result-icon">{result.item.icon}</span>
          <span>
            {highlightMatch(searchQuery, result.item.label).map((f, i) =>
              f.highlight ? <mark key={i}>{f.text}</mark> : <span key={i}>{f.text}</span>
            )}
          </span>
          <span className="search-result-type">{t("common.pageNoun")}</span>
        </>
      )}
    </div>
  );

  return (
    <div className={`sidebar-search-modal ${animating ? "modal-enter" : "modal-exit"}`} onClick={onClose}>
      <div
        className="search-modal-content"
        onClick={(e) => e.stopPropagation()}
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-label={t("search.title")}
      >
        <input
          type="text"
          className="input search-modal-input"
          placeholder={t("search.placeholder")}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          aria-label={t("search.aria")}
          list="search-suggestions"
        />
        <datalist id="search-suggestions">
          {searchSuggestions.map((suggestion, i) => (
            <option key={i} value={typeof suggestion === "string" ? suggestion : suggestion.text}>
              {typeof suggestion === "string"
                ? suggestion
                : `${suggestion.icon} ${suggestion.text}${Number.isFinite(Number(suggestion.winRate)) ? ` (${Number(suggestion.winRate).toFixed(1)}%)` : ""}`}
            </option>
          ))}
        </datalist>
        <div className="search-type-filters">
          {["all", "hero", "item", "page"].map((type) => (
            <button
              key={type}
              className={`search-type-filter ${searchFilterType === type ? "active" : ""}`}
              onClick={() => setSearchFilterType(type)}
              type="button"
              aria-label={
                type === "all"
                  ? t("search.showAll")
                  : type === "hero"
                    ? t("search.showHeroes")
                    : type === "item"
                      ? t("search.showItems")
                      : t("search.showPages")
              }
            >
              {type === "all"
                ? t("search.typeAll")
                : type === "hero"
                  ? t("search.typeHeroes")
                  : type === "item"
                    ? t("search.typeItems")
                    : t("search.typePages")}
            </button>
          ))}
        </div>
        <div className="search-results">
          {!searchQuery.trim() && (
            <>
              {searchHistory.length > 0 && (
                <>
                  <div className="search-section-title">
                    {t("search.history")}
                    <button
                      type="button"
                      className="search-clear-history"
                      onClick={(e) => {
                        e.stopPropagation();
                        clearHistory?.();
                      }}
                      aria-label={t("search.clearHistory")}
                    >
                      {t("common.clear")}
                    </button>
                  </div>
                  {searchHistory.map((h, i) => (
                    <div
                      key={`history-${i}`}
                      className={`search-result-item search-result-history ${selectedIndex === i ? "search-result-selected" : ""}`}
                      onClick={() => handleHistoryAction(h)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleHistoryAction(h);
                        }
                      }}
                    >
                      <span className="search-result-icon">🕐</span>
                      <span>{h.query}</span>
                      <button
                        className="search-history-remove"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeFromHistory?.(h.query);
                        }}
                        aria-label={t("search.removeHistory", { query: h.query })}
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </>
              )}
              {recentHeroes.length > 0 && (
                <>
                  <div className="search-section-title">{t("search.recent")}</div>
                  <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
                    {t("search.recentCount", { count: recentHeroes.length })}
                  </div>
                  {recentHeroes.map((hero, i) => {
                    const historyOffset = searchHistory.length;
                    return (
                      <div
                        key={`recent-${hero.id}`}
                        className={`search-result-item ${selectedIndex === historyOffset + i ? "search-result-selected" : ""}`}
                        onClick={() => onHeroSelect(hero.id)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onHeroSelect(hero.id);
                          }
                        }}
                      >
                        <ImageWithFallback
                          src={getHeroImageUrl(hero)}
                          alt=""
                          className="search-result-img"
                          fallbackIcon="⚔️"
                        />
                        <span>{hero.name}</span>
                        <span className="search-result-type">{t("common.hero")}</span>
                      </div>
                    );
                  })}
                </>
              )}
            </>
          )}
          {searchQuery.trim() && (
            <>
              <div className="search-section-title">
                {t("search.results")}
                <span className="search-result-count">{t("search.foundCount", { count: searchResults.length })}</span>
              </div>
              <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
                {t("search.foundFor", { count: searchResults.length, query: searchQuery })}
              </div>
              {searchResults.length === 0 && (
                <div className="search-empty">
                  <p>{t("search.empty", { query: searchQuery })}</p>
                  <p className="search-suggestion">
                    {t("search.emptyHint")}
                  </p>
                </div>
              )}
              {searchResults.map(renderResult)}
            </>
          )}
        </div>
        <div className="search-footer">
          <span className="search-hint">
            {t("search.hintEsc")}
          </span>
          <span className="search-hint">{t("search.hintScope")}</span>
        </div>
        {hoveredResult && hoveredResult.type === "hero" && (
          <SearchResultPreview result={hoveredResult} statsMap={statsMap} />
        )}
      </div>
    </div>
  );
}

function SearchResultPreview({ result, statsMap }) {
  const { t } = useI18n();
  if (!result || result.type !== "hero") return null;

  return (
    <div className="search-result-preview">
      <div className="preview-header">
        <ImageWithFallback
          src={getHeroImageUrl(result.hero)}
          alt={result.hero.name}
          fallbackIcon="⚔️"
          style={{ width: "48px", height: "48px" }}
        />
        <div>
          <h4>{result.hero.name}</h4>
          <span className="preview-role">{getHeroRoleLabel(result.hero.name)}</span>
        </div>
      </div>
      <div className="preview-stats">
        {statsMap[result.hero.id] &&
          (() => {
            const stats = statsMap[result.hero.id];
            const matches = Number(stats.matches) || 0;
            const winRate = matches > 0 ? (((Number(stats.wins) || 0) / matches) * 100).toFixed(1) : "0.0";
            const kda = (
              ((Number(stats.total_kills) || 0) + (Number(stats.total_assists) || 0)) /
              Math.max(Number(stats.total_deaths) || 0, 1)
            ).toFixed(2);
            return (
              <>
                <div className="preview-stat">
                  <span className="preview-stat-label">{t("common.winRate")}</span>
                  <span
                    className={`preview-stat-value ${parseFloat(winRate) >= 50 ? "positive" : "negative"}`}
                  >
                    {winRate}%
                  </span>
                </div>
                <div className="preview-stat">
                  <span className="preview-stat-label">KDA</span>
                  <span className="preview-stat-value">{kda}</span>
                </div>
                <div className="preview-stat">
                  <span className="preview-stat-label">{t("common.matches")}</span>
                  <span className="preview-stat-value">{formatNumber(matches)}</span>
                </div>
              </>
            );
          })()}
      </div>
    </div>
  );
}
