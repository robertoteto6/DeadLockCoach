import { useEffect, useRef, useState } from "react";
import { getHeroImageUrl } from "../../api/deadlockApi";
import { prefetchRoute } from "../../utils/routePrefetch";
import { useFavorites } from "../../hooks/useFavorites";
import { useToast } from "./Toast";
import ImageWithFallback from "./ImageWithFallback";
import { StarIcon, TagIcon } from "./Icon";
import { getHeroRole, getHeroRoleLabel, analyzeWinRate } from "../../utils/coachingEngine";
import { useI18n } from "../../i18n/I18nProvider";
import { formatNumber } from "../../i18n";
import "./HeroCard.css";

export default function HeroCard({
  hero,
  stats,
  onClick,
  showFavorite = false,
  compact = false,
  selected = false,
  compareMode = false,
  onCompareToggle,
  onManageTags,
}) {
  const { t } = useI18n();
  const { isHeroFavorite, toggleHero } = useFavorites();
  const { success, info } = useToast();
  const matches = Number(stats?.matches) || 0;
  const hasMatches = matches > 0;
  const winRate = hasMatches ? (((Number(stats.wins) || 0) / matches) * 100).toFixed(1) : null;
  const pickRate = stats ? matches : null;
  const avgKills = hasMatches ? ((Number(stats.total_kills) || 0) / matches).toFixed(1) : null;
  const avgDeaths = hasMatches ? ((Number(stats.total_deaths) || 0) / matches).toFixed(1) : null;
  const avgAssists = hasMatches ? ((Number(stats.total_assists) || 0) / matches).toFixed(1) : null;
  const isFav = isHeroFavorite(hero.id);
  const heroRole = getHeroRole(hero.name);
  const roleLabel = getHeroRoleLabel(heroRole);
  const tier = winRate ? analyzeWinRate(parseFloat(winRate)) : null;
  const [animating, setAnimating] = useState(false);
  const animationTimerRef = useRef(null);
  const winRateValue = winRate != null ? parseFloat(winRate) : null;

  useEffect(() => {
    return () => {
      if (animationTimerRef.current) {
        clearTimeout(animationTimerRef.current);
      }
    };
  }, []);

  const handleFavoriteClick = (e) => {
    e.stopPropagation();
    const willBeFav = !isFav;
    toggleHero(hero.id);
    if (willBeFav) {
      setAnimating(true);
      if (animationTimerRef.current) {
        clearTimeout(animationTimerRef.current);
      }
      animationTimerRef.current = setTimeout(() => {
        setAnimating(false);
        animationTimerRef.current = null;
      }, 600);
      success(t("cards.addedFav", { name: hero.name }));
    } else {
      info(t("cards.removedFav", { name: hero.name }));
    }
  };

  const handlePrefetch = () => {
    prefetchRoute("heroDetail");
  };

  const handleActivate = () => {
    if (compareMode) {
      onCompareToggle?.();
      return;
    }
    onClick?.();
  };

  const cardClass = [
    "hero-card",
    compact ? "hero-card--compact" : "",
    `hero-card--${heroRole || "unknown"}`,
    selected ? "is-selected" : "",
    compareMode ? "is-compare" : "",
    animating ? "animate-success" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <article className={cardClass} onMouseEnter={handlePrefetch}>
      <button
        className="hero-card-main"
        onClick={handleActivate}
        onFocus={handlePrefetch}
        type="button"
        aria-pressed={compareMode ? selected : undefined}
        aria-label={
          compareMode
            ? selected
              ? t("cards.deselectCompare", { name: hero.name })
              : t("cards.selectCompare", { name: hero.name })
            : t("cards.viewHero", { name: hero.name })
        }
      >
        <div className="hero-card-media">
          <ImageWithFallback
            src={getHeroImageUrl(hero)}
            alt=""
            fallbackIcon="⚔️"
            className="hero-card-img"
            loading="lazy"
          />
          {tier && (
            <span
              className="hero-card-tier"
              style={{ background: tier.color, color: "#0a0a0f" }}
              title={t("cards.metaTier", { tier: tier.tier })}
            >
              {tier.tier}
            </span>
          )}
          <span className="hero-card-role" title={roleLabel}>
            {roleLabel}
          </span>
          <div className="hero-card-overlay">
            <h3 className="hero-card-name">{hero.name}</h3>
            <div className="hero-card-meta">
              {winRate && (
                <span
                  className={`hero-card-wr ${winRateValue >= 50 ? "is-positive" : "is-negative"}`}
                >
                  {winRate}%
                </span>
              )}
              {pickRate > 0 && (
                <span className="hero-card-picks">{formatNumber(pickRate)}</span>
              )}
            </div>
            {!compact && stats && (
              <div className="hero-card-extra">
                <span className="hero-card-kda">
                  {avgKills}/{avgDeaths}/{avgAssists}
                </span>
                {pickRate > 0 && (
                  <span className="hero-card-matches">
                    {t("cards.matches", { count: formatNumber(pickRate) })}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </button>
      {showFavorite && (
        <button
          className={`hero-card-fav ${isFav ? "is-active" : ""}`}
          onClick={handleFavoriteClick}
          aria-label={
            isFav ? t("cards.removeFav", { name: hero.name }) : t("cards.addFav", { name: hero.name })
          }
          type="button"
        >
          <StarIcon size={16} filled={isFav} />
        </button>
      )}
      {onManageTags && (
        <button
          className="hero-card-tag"
          onClick={() => onManageTags(hero.id)}
          title={t("cards.manageTags")}
          aria-label={t("cards.manageTagsNamed", { name: hero.name })}
          type="button"
        >
          <TagIcon size={15} />
        </button>
      )}
    </article>
  );
}
