import { getItemImageUrl } from "../../api/deadlockApi";
import { WinRateIndicator } from "./StatBar";
import "./ItemCard.css";

const CATEGORY_MAP = {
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

  const getTier = (winRate) => {
    if (!winRate) return null;
    if (winRate >= 55) return { tier: "S", color: "var(--accent-gold)" };
    if (winRate >= 52) return { tier: "A", color: "var(--accent-green)" };
    if (winRate >= 48) return { tier: "B", color: "var(--accent-cyan)" };
    return { tier: "C", color: "var(--text-muted)" };
  };

  const tier = getTier(wr);

  return (
    <div
      className={`item-card ${compact ? "item-card-compact" : ""}`}
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter") onClick();
      }}
    >
      <div className="item-card-header">
        <div className="item-card-icon-wrapper">
          <img
            src={getItemImageUrl(item)}
            alt={item.name}
            className="item-card-icon"
            loading="lazy"
            onError={(e) => {
              e.target.style.display = "none";
            }}
          />
          {tier && (
            <div className="item-card-tier" style={{ background: tier.color }}>
              {tier.tier}
            </div>
          )}
        </div>
        {showFavorite && (
          <button
            className="item-card-favorite"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(item.id);
            }}
            aria-label={isFavorite ? "Quitar de favoritos" : "Añadir a favoritos"}
          >
            {isFavorite ? "⭐" : "☆"}
          </button>
        )}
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
            <span className="item-card-stat-value">{item.cost || "—"}</span>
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
              <span className="item-card-stat-value">{stats.matches?.toLocaleString() || "—"}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
