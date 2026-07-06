import { useEffect, useRef, useState } from "react";
import { getHeroImageUrl, getHeroStats } from "../../api/deadlockApi";
import { useFavorites } from "../../hooks/useFavorites";
import { useToast } from "./Toast";
import ImageWithFallback from "./ImageWithFallback";
import { getHeroRole, analyzeWinRate } from "../../utils/coachingEngine";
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
  const tier = winRate ? analyzeWinRate(parseFloat(winRate)) : null;
  const [animating, setAnimating] = useState(false);
  const animationTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (animationTimerRef.current) {
        clearTimeout(animationTimerRef.current);
      }
    };
  }, []);

  const getRoleIcon = (role) => {
    switch (role) {
      case "carries":
        return "⚔️";
      case "tanks":
        return "🛡️";
      case "supports":
        return "💚";
      default:
        return "";
    }
  };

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
      success(`${hero.name} añadido a favoritos`);
    } else {
      info(`${hero.name} eliminado de favoritos`);
    }
  };

  const handlePrefetch = () => {
    void getHeroStats({ hero_ids: hero.id, min_matches: 50 }).catch(() => {});
  };

  const handleActivate = () => {
    if (compareMode) {
      onCompareToggle?.();
      return;
    }
    onClick?.();
  };

  const cardStateClass = `${selected ? "selected" : ""} ${compareMode ? "compare-mode" : ""}`;

  if (compact) {
    return (
      <div
        className={`hero-card hero-card-compact glass-card ${cardStateClass} ${animating ? "animate-success" : ""}`}
        onClick={handleActivate}
        onMouseEnter={handlePrefetch}
        role="button"
        tabIndex={0}
        aria-pressed={compareMode ? selected : undefined}
        aria-label={
          compareMode
            ? `${selected ? "Deseleccionar" : "Seleccionar"} ${hero.name} para comparar`
            : undefined
        }
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleActivate();
          }
        }}
      >
        <div className="hero-card-image-compact">
          <ImageWithFallback
            src={getHeroImageUrl(hero)}
            alt={hero.name}
            fallbackIcon="⚔️"
            className="hero-card-img-inner-compact"
            loading="lazy"
          />
          <span className="hero-role-badge-compact">{getRoleIcon(heroRole)}</span>
          {winRate && (
            <span
              className={`hero-winrate-compact ${parseFloat(winRate) >= 50 ? "positive" : "negative"}`}
            >
              {winRate}%
            </span>
          )}
          {tier && (
            <div
              className="hero-tier-badge-compact"
              style={{ background: tier.color, color: "#0a0a0f" }}
              title={`Tier Meta: ${tier.tier}`}
            >
              {tier.tier}
            </div>
          )}
          {showFavorite && (
            <button
              className={`hero-favorite-btn hero-favorite-btn-compact ${isFav ? "active" : ""}`}
              onClick={handleFavoriteClick}
              aria-label={
                isFav ? `Quitar ${hero.name} de favoritos` : `Añadir ${hero.name} a favoritos`
              }
              type="button"
            >
              <span className="favorite-icon">{isFav ? "★" : "☆"}</span>
            </button>
          )}
          {onManageTags && (
            <button
              className="hero-tag-btn hero-tag-btn-compact"
              onClick={(e) => {
                e.stopPropagation();
                onManageTags(hero.id);
              }}
              title="Gestionar tags"
              type="button"
            >
              🏷️
            </button>
          )}
        </div>
        <div className="hero-card-info-compact">
          <h4 className="hero-card-name-compact">{hero.name}</h4>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`hero-card glass-card ${cardStateClass} ${animating ? "animate-success" : ""}`}
      onClick={handleActivate}
      onMouseEnter={handlePrefetch}
      role="button"
      tabIndex={0}
      aria-pressed={compareMode ? selected : undefined}
      aria-label={
        compareMode
          ? `${selected ? "Deseleccionar" : "Seleccionar"} ${hero.name} para comparar`
          : undefined
      }
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleActivate();
        }
      }}
    >
      <div className="hero-card-image">
        <ImageWithFallback
          src={getHeroImageUrl(hero)}
          alt={hero.name}
          fallbackIcon="⚔️"
          className="hero-card-img-inner"
          loading="lazy"
        />
        <span className="hero-role-badge">{getRoleIcon(heroRole)}</span>
        {tier && (
          <div
            className="hero-tier-badge"
            style={{ background: tier.color, color: "#0a0a0f" }}
            title={`Tier Meta: ${tier.tier}`}
          >
            {tier.tier}
          </div>
        )}
        <div className="hero-card-overlay">
          {winRate && (
            <span className={`hero-winrate ${parseFloat(winRate) >= 50 ? "positive" : "negative"}`}>
              {winRate}%
            </span>
          )}
        </div>
        {showFavorite && (
          <button
            className={`hero-favorite-btn ${isFav ? "active" : ""}`}
            onClick={handleFavoriteClick}
            aria-label={
              isFav ? `Quitar ${hero.name} de favoritos` : `Añadir ${hero.name} a favoritos`
            }
            type="button"
          >
            <span className="favorite-icon">{isFav ? "★" : "☆"}</span>
          </button>
        )}
        {onManageTags && (
          <button
            className="hero-tag-btn"
            onClick={(e) => {
              e.stopPropagation();
              onManageTags(hero.id);
            }}
            title="Gestionar tags"
            type="button"
          >
            🏷️
          </button>
        )}
      </div>
      <div className="hero-card-info">
        <h4 className="hero-card-name">{hero.name}</h4>
        {stats && (
          <div className="hero-card-stats">
            <span className="hero-kda">
              {avgKills}/{avgDeaths}/{avgAssists}
            </span>
            {pickRate && <span className="hero-picks">{pickRate.toLocaleString()} partidas</span>}
          </div>
        )}
      </div>
    </div>
  );
}
