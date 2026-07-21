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
      case "assassins":
        return "🗡️";
      default:
        return "❔";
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
      <article
        className={`hero-card hero-card-compact glass-card ${cardStateClass} ${animating ? "animate-success" : ""}`}
        onMouseEnter={handlePrefetch}
      >
        <button
          className="hero-card-main"
          onClick={handleActivate}
          type="button"
          aria-pressed={compareMode ? selected : undefined}
          aria-label={
            compareMode
              ? `${selected ? "Deseleccionar" : "Seleccionar"} ${hero.name} para comparar`
              : `Ver detalles de ${hero.name}`
          }
        >
          <div className="hero-card-image-compact">
            <ImageWithFallback
              src={getHeroImageUrl(hero)}
              alt={hero.name}
              fallbackIcon="⚔️"
              className="hero-card-img-inner-compact"
              loading="lazy"
            />
            <span className="hero-role-badge-compact" aria-hidden="true">
              {getRoleIcon(heroRole)}
            </span>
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
          </div>
          <div className="hero-card-info-compact">
            <h3 className="hero-card-name-compact">{hero.name}</h3>
          </div>
        </button>
        {showFavorite && (
          <button
            className={`hero-favorite-btn hero-favorite-btn-compact ${isFav ? "active" : ""}`}
            onClick={handleFavoriteClick}
            aria-label={
              isFav ? `Quitar ${hero.name} de favoritos` : `Añadir ${hero.name} a favoritos`
            }
            type="button"
          >
            <span className="favorite-icon" aria-hidden="true">
              {isFav ? "★" : "☆"}
            </span>
          </button>
        )}
        {onManageTags && (
          <button
            className="hero-tag-btn hero-tag-btn-compact"
            onClick={() => onManageTags(hero.id)}
            title="Gestionar tags"
            aria-label={`Gestionar etiquetas de ${hero.name}`}
            type="button"
          >
            🏷️
          </button>
        )}
      </article>
    );
  }

  return (
    <article
      className={`hero-card glass-card ${cardStateClass} ${animating ? "animate-success" : ""}`}
      onMouseEnter={handlePrefetch}
    >
      <button
        className="hero-card-main"
        onClick={handleActivate}
        type="button"
        aria-pressed={compareMode ? selected : undefined}
        aria-label={
          compareMode
            ? `${selected ? "Deseleccionar" : "Seleccionar"} ${hero.name} para comparar`
            : `Ver detalles de ${hero.name}`
        }
      >
        <div className="hero-card-image">
          <ImageWithFallback
            src={getHeroImageUrl(hero)}
            alt={hero.name}
            fallbackIcon="⚔️"
            className="hero-card-img-inner"
            loading="lazy"
          />
          <span className="hero-role-badge" aria-hidden="true">
            {getRoleIcon(heroRole)}
          </span>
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
              <span
                className={`hero-winrate ${parseFloat(winRate) >= 50 ? "positive" : "negative"}`}
              >
                {winRate}%
              </span>
            )}
          </div>
        </div>
        <div className="hero-card-info">
          <h3 className="hero-card-name">{hero.name}</h3>
          {stats && (
            <div className="hero-card-stats">
              <span className="hero-kda">
                {avgKills}/{avgDeaths}/{avgAssists}
              </span>
              {pickRate > 0 && (
                <span className="hero-picks">{pickRate.toLocaleString("es-ES")} partidas</span>
              )}
            </div>
          )}
        </div>
      </button>
      {showFavorite && (
        <button
          className={`hero-favorite-btn ${isFav ? "active" : ""}`}
          onClick={handleFavoriteClick}
          aria-label={
            isFav ? `Quitar ${hero.name} de favoritos` : `Añadir ${hero.name} a favoritos`
          }
          type="button"
        >
          <span className="favorite-icon" aria-hidden="true">
            {isFav ? "★" : "☆"}
          </span>
        </button>
      )}
      {onManageTags && (
        <button
          className="hero-tag-btn"
          onClick={() => onManageTags(hero.id)}
          title="Gestionar tags"
          aria-label={`Gestionar etiquetas de ${hero.name}`}
          type="button"
        >
          🏷️
        </button>
      )}
    </article>
  );
}
