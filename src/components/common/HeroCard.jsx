import { useState } from "react";
import { getHeroImageUrl, getHeroStats } from "../../api/deadlockApi";
import { useFavorites } from "../../hooks/useFavorites";
import { useToast } from "./Toast";
import ImageWithFallback from "./ImageWithFallback";
import { getHeroRole } from "../../utils/coachingEngine";
import "./HeroCard.css";

export default function HeroCard({ hero, stats, onClick, showFavorite = false, compact = false }) {
  const { isHeroFavorite, toggleHero } = useFavorites();
  const { success, info } = useToast();
  const winRate = stats ? ((stats.wins / stats.matches) * 100).toFixed(1) : null;
  const pickRate = stats ? stats.matches : null;
  const avgKills = stats ? (stats.total_kills / stats.matches).toFixed(1) : null;
  const avgDeaths = stats ? (stats.total_deaths / stats.matches).toFixed(1) : null;
  const avgAssists = stats ? (stats.total_assists / stats.matches).toFixed(1) : null;
  const isFav = isHeroFavorite(hero.id);
  const heroRole = getHeroRole(hero.name);
  const [animating, setAnimating] = useState(false);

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
      setTimeout(() => setAnimating(false), 600);
      success(`${hero.name} añadido a favoritos`);
    } else {
      info(`${hero.name} eliminado de favoritos`);
    }
  };

  const handlePrefetch = () => {
    // Prefetch hero stats on hover
    try {
      getHeroStats({ hero_ids: hero.id, min_matches: 50 });
    } catch {
      // Silent fail for prefetch
    }
  };

  if (compact) {
    return (
      <div
        className={`hero-card hero-card-compact glass-card ${animating ? "animate-success" : ""}`}
        onClick={onClick}
        onMouseEnter={handlePrefetch}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onClick?.();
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
        </div>
        <div className="hero-card-info-compact">
          <h4 className="hero-card-name-compact">{hero.name}</h4>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`hero-card glass-card ${animating ? "animate-success" : ""}`}
      onClick={onClick}
      onMouseEnter={handlePrefetch}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick?.();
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
      </div>
      <div className="hero-card-info">
        <h4 className="hero-card-name">{hero.name}</h4>
        {stats && (
          <div className="hero-card-stats">
            <span className="hero-kda">
              {avgKills}/{avgDeaths}/{avgAssists}
            </span>
            {pickRate && <span className="hero-picks">{pickRate.toLocaleString()} games</span>}
          </div>
        )}
      </div>
    </div>
  );
}
