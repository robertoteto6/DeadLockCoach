import { getItemImageUrl } from "../../api/deadlockApi";
import { WinRateIndicator } from "./StatBar";
import "./ItemCard.css";

const CATEGORY_MAP = {
  weapon: { name: "Arma", badge: "badge-weapon", color: "weapon", icon: "⚔️" },
  vitality: { name: "Vitalidad", badge: "badge-vitality", color: "vitality", icon: "💚" },
  spirit: { name: "Espíritu", badge: "badge-spirit", color: "spirit", icon: "💜" },
  0: { name: "Arma", badge: "badge-weapon", color: "weapon", icon: "⚔️" },
  1: { name: "Vitalidad", badge: "badge-vitality", color: "vitality", icon: "💚" },
  2: { name: "Espíritu", badge: "badge-spirit", color: "spirit", icon: "💜" },
};

export default function ItemCard({
  item,
  stats,
  onClick,
  showFavorite,
  isFavorite,
  onToggleFavorite,
  compact = false,
}) {
  const matches = Number(stats?.matches) || 0;
  const wr = matches > 0 ? ((Number(stats.wins) || 0) / matches) * 100 : null;
  const cat = CATEGORY_MAP[item.item_slot_type];

  const itemTier = Number(item.item_tier);
  const tier = Number.isInteger(itemTier) && itemTier > 0 ? itemTier : null;
  const tierColors = {
    1: "var(--text-muted)",
    2: "var(--accent-green)",
    3: "var(--accent-cyan)",
    4: "var(--accent-amber)",
  };

  return (
    <article
      className={`item-card ${compact ? "item-card-compact" : ""}`}
    >
      <button
        className="item-card-main"
        onClick={onClick}
        type="button"
        aria-label={`Ver ${item.name}`}
      >
        <div className="item-card-header">
          <div className="item-card-icon-wrapper">
            <img
              src={getItemImageUrl(item)}
              alt={item.name}
              className="item-card-icon"
              loading="lazy"
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />
            {tier && (
              <div
                className="item-card-tier"
                style={{ background: tierColors[tier] || "var(--accent-amber)" }}
                title={`Tier ${tier} de tienda`}
              >
                {tier}
              </div>
            )}
          </div>
        </div>

        <div className="item-card-body">
          <h3 className="item-card-name">{item.name}</h3>

          {cat && (
            <span className={`badge ${cat.badge} item-card-category`}>
              {cat.icon} {cat.name}
            </span>
          )}

          <div className="item-card-stats">
            <div className="item-card-stat">
              <span className="item-card-stat-label">Coste</span>
              <span className="item-card-stat-value">{item.cost ?? "—"}</span>
            </div>

            <div className="item-card-stat">
              <span className="item-card-stat-label">Win Rate</span>
              {wr !== null ? (
                <WinRateIndicator winRate={wr} size="sm" />
              ) : (
                <span className="item-card-stat-value">—</span>
              )}
            </div>

            {stats && (
              <div className="item-card-stat">
                <span className="item-card-stat-label">Partidas</span>
                <span className="item-card-stat-value">
                  {matches > 0 ? matches.toLocaleString("es-ES") : "—"}
                </span>
              </div>
            )}
          </div>
        </div>
      </button>
      {showFavorite && (
        <button
          className="item-card-favorite"
          onClick={() => onToggleFavorite?.(item.id)}
          aria-label={
            isFavorite
              ? `Quitar ${item.name} de favoritos`
              : `Añadir ${item.name} a favoritos`
          }
          type="button"
        >
          {isFavorite ? "⭐" : "☆"}
        </button>
      )}
    </article>
  );
}
