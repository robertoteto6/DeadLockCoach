import { getItemImageUrl } from "../../api/deadlockApi";
import { getItemCategory, ITEM_CATEGORY_LABELS } from "../../utils/shared";
import ImageWithFallback from "./ImageWithFallback";
import { StarIcon } from "./Icon";
import { WinRateIndicator } from "./StatBar";
import { useI18n } from "../../i18n/I18nProvider";
import { formatNumber } from "../../i18n";
import "./ItemCard.css";

const CATEGORY_META = {
  weapon: { badge: "badge-weapon", color: "weapon" },
  vitality: { badge: "badge-vitality", color: "vitality" },
  spirit: { badge: "badge-spirit", color: "spirit" },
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
  const { t } = useI18n();
  const matches = Number(stats?.matches) || 0;
  const wr = matches > 0 ? ((Number(stats.wins) || 0) / matches) * 100 : null;
  const category = getItemCategory(item);
  const cat = CATEGORY_META[category];
  const categoryLabel = ITEM_CATEGORY_LABELS[category];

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
      className={`item-card ${compact ? "item-card-compact" : ""} ${cat ? `item-card--${cat.color}` : ""}`}
    >
      <button
        className="item-card-main"
        onClick={onClick}
        type="button"
        aria-label={t("cards.viewItem", { name: item.name })}
      >
        <div className="item-card-header">
          <div className="item-card-icon-wrapper">
            <ImageWithFallback
              src={getItemImageUrl(item)}
              alt=""
              fallbackIcon="◆"
              className="item-card-icon"
              loading="lazy"
            />
            {tier && (
              <div
                className="item-card-tier"
                style={{ background: tierColors[tier] || "var(--accent-amber)" }}
                title={t("cards.shopTier", { tier })}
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
              {categoryLabel}
            </span>
          )}

          <div className="item-card-stats">
            <div className="item-card-stat">
              <span className="item-card-stat-label">{t("common.cost")}</span>
              <span className="item-card-stat-value">{item.cost ?? "—"}</span>
            </div>

            <div className="item-card-stat">
              <span className="item-card-stat-label">{t("common.winRate")}</span>
              {wr !== null ? (
                <WinRateIndicator winRate={wr} size="sm" />
              ) : (
                <span className="item-card-stat-value">—</span>
              )}
            </div>

            {stats && (
              <div className="item-card-stat">
                <span className="item-card-stat-label">{t("common.matches")}</span>
                <span className="item-card-stat-value">
                  {matches > 0 ? formatNumber(matches) : "—"}
                </span>
              </div>
            )}
          </div>
        </div>
      </button>
      {showFavorite && (
        <button
          className={`item-card-favorite ${isFavorite ? "is-active" : ""}`}
          onClick={() => onToggleFavorite?.(item.id)}
          aria-label={
            isFavorite
              ? t("cards.removeFav", { name: item.name })
              : t("cards.addFav", { name: item.name })
          }
          type="button"
        >
          <StarIcon size={16} filled={isFavorite} />
        </button>
      )}
    </article>
  );
}
