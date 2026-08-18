import { getItemImageUrl } from "../../api/deadlockApi";
import { CheckCircleIcon, ShoppingIcon } from "../common/Icon";
import { useI18n } from "../../i18n/I18nProvider";

const TAB_IDS = ["all", "weapon", "vitality", "spirit"];

export default function ItemChecklist({
  items,
  itemCategory,
  onChangeCategory,
  onTogglePurchased,
}) {
  const { t } = useI18n();
  const tabLabels = {
    all: t("common.all"),
    weapon: t("items.categories.weapon"),
    vitality: t("items.categories.vitality"),
    spirit: t("items.categories.spirit"),
  };

  return (
    <section className="item-checklist-panel">
      <div className="section-heading-row">
        <div>
          <ShoppingIcon />
          <h2>{t("live.recommendedBuys")}</h2>
        </div>
      </div>

      <div className="live-segmented-tabs">
        {TAB_IDS.map((id) => (
          <button
            key={id}
            className={itemCategory === id ? "active" : ""}
            type="button"
            onClick={() => onChangeCategory(id)}
          >
            {tabLabels[id]}
          </button>
        ))}
      </div>

      {items.length > 0 ? (
        <div className="item-checklist-grid">
          {items.map((entry) => (
            <button
              key={entry.item.id}
              className={`item-checklist-card ${entry.isPurchased ? "is-purchased" : ""} ${
                entry.matchesPhase ? "phase-match" : ""
              }`}
              type="button"
              onClick={() => onTogglePurchased(entry.item.id)}
            >
              <div className="item-checklist-image">
                <img
                  src={getItemImageUrl(entry.item)}
                  alt={entry.item.name}
                  onError={(event) => {
                    event.currentTarget.style.display = "none";
                  }}
                />
                {entry.isPurchased && <CheckCircleIcon size={22} />}
              </div>
              <span className="item-checklist-name">{entry.item.name}</span>
              <span className="item-checklist-meta">{entry.winRate}% WR</span>
              {entry.why && <span className="item-checklist-why">{entry.why}</span>}
              {entry.reactiveTag && <span className="item-checklist-tag">{entry.reactiveTag}</span>}
              {entry.matchesPhase && !entry.reactiveTag && (
                <span className="item-checklist-tag phase">{t("live.goodForPhase")}</span>
              )}
            </button>
          ))}
        </div>
      ) : (
        <div className="live-empty-state">{t("live.noItemData")}</div>
      )}
    </section>
  );
}
