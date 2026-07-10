import { getHeroImageUrl } from "../../api/deadlockApi";
import CoachActionPanel from "./CoachActionPanel";
import ItemChecklist from "./ItemChecklist";
import TeamBoard from "./TeamBoard";

export default function LiveMatchCoach({
  model,
  matchData,
  itemCategory,
  onChangeItemCategory,
  onTogglePurchased,
  onToggleLaneOpponent,
  onToggleLanePartner,
  onSelectCoachedHero,
  onStopSpectating,
}) {
  return (
    <section className="live-match-coach" aria-label="Asistente de partida en directo">
      {matchData?.isSpectating && (
        <div className="spectator-warning-banner">
          <span>Modo espectador activo. La experiencia principal sigue optimizada para tu partida.</span>
          <button className="live-secondary-button" onClick={onStopSpectating}>
            Salir de espectador
          </button>
        </div>
      )}

      <section className="live-hero-summary">
        {model.playerHero && (
          <img
            src={getHeroImageUrl(model.playerHero)}
            alt={model.playerHero.name}
            onError={(event) => {
              event.currentTarget.style.display = "none";
            }}
          />
        )}
        <div>
          <span className="live-eyebrow">Coach activo</span>
          <h2>{model.playerHero?.name || "Héroe detectado"}</h2>
          <p>
            {model.playerHero
              ? `Rol estimado: ${model.players.find((player) => player.is_local)?.heroRole || "unknown"}`
              : "Esperando datos completos del héroe."}
          </p>
        </div>
      </section>

      <div className="live-coach-layout">
        <div className="live-coach-main-column">
          <TeamBoard
            model={model}
            onToggleLaneOpponent={onToggleLaneOpponent}
            onToggleLanePartner={onToggleLanePartner}
            onSelectCoachedHero={onSelectCoachedHero}
          />
          <ItemChecklist
            items={model.itemRecommendations}
            itemCategory={itemCategory}
            onChangeCategory={onChangeItemCategory}
            onTogglePurchased={onTogglePurchased}
          />
        </div>
        <CoachActionPanel model={model} />
      </div>
    </section>
  );
}
