import { getItemImageUrl } from "../../api/deadlockApi";
import { CheckCircleIcon, ShoppingIcon } from "../common/Icon";

const TABS = [
  { id: "all", label: "Todos" },
  { id: "weapon", label: "Arma" },
  { id: "vitality", label: "Vitalidad" },
  { id: "spirit", label: "Espíritu" },
];

export default function ItemChecklist({
  items,
  itemCategory,
  onChangeCategory,
  onTogglePurchased,
}) {
  return (
    <section className="item-checklist-panel">
      <div className="section-heading-row">
        <div>
          <ShoppingIcon />
          <h2>Compras recomendadas</h2>
        </div>
      </div>

      <div className="live-segmented-tabs">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            className={itemCategory === tab.id ? "active" : ""}
            type="button"
            onClick={() => onChangeCategory(tab.id)}
          >
            {tab.label}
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
                <span className="item-checklist-tag phase">Buena para esta fase</span>
              )}
            </button>
          ))}
        </div>
      ) : (
        <div className="live-empty-state">
          No hay datos suficientes para esta categoría. Cambia el filtro o marca rivales de línea.
        </div>
      )}
    </section>
  );
}
