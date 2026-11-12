import { getHeroImageUrl } from "../../api/deadlockApi";
import { getHeroRoleLabel } from "../../utils/coachingEngine";
import { formatCompactNumber } from "../../utils/shared";
import CoachActionPanel from "./CoachActionPanel";
import ItemChecklist from "./ItemChecklist";
import TeamBoard from "./TeamBoard";
import { useI18n } from "../../i18n/I18nProvider";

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
  const { t } = useI18n();
  const localPlayer = model.players.find((player) => player.is_local);
  const roleLabel = getHeroRoleLabel(localPlayer?.heroRole || model.playerHero?.name);
  const scoreboard = model.scoreboard;

  return (
    <section className="live-match-coach" aria-label={t("live.coachAria")}>
      {matchData?.isSpectating && (
        <div className="spectator-warning-banner">
          <span>Modo espectador activo. La experiencia principal sigue optimizada para tu partida.</span>
          <button type="button" className="live-secondary-button" onClick={onStopSpectating}>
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
          <h2>{model.playerHero?.name || t("live.detectedHero")}</h2>
          <p>
            {model.playerHero
              ? `Rol estimado: ${roleLabel}`
              : t("live.waitingHero")}
            {model.laneSource === "auto" ? t("live.autoLane") : ""}
          </p>
          {scoreboard && (
            <p className="live-hero-scoreline">
              {scoreboard.hasCombat
                ? `Kills ${scoreboard.myKills}-${scoreboard.enemyKills}`
                : ""}
              {scoreboard.hasCombat && scoreboard.hasEconomy ? " · " : ""}
              {scoreboard.hasEconomy
                ? `Almas ${scoreboard.soulLead >= 0 ? "+" : ""}${formatCompactNumber(scoreboard.soulLead)}`
                : ""}
            </p>
          )}
          {model.winCondition && (
            <p className="live-hero-wincon">
              <strong>{model.winCondition.title}.</strong> {model.nextObjective ? ` ${model.nextObjective.title}.` : ""}
            </p>
          )}
        </div>
      </section>

      {model.callouts?.length > 0 && (
        <ul className="live-callout-strip" aria-label={t("live.callouts")}>
          {model.callouts.map((callout) => (
            <li key={callout.id} className={`live-callout ${callout.tone || "neutral"}`}>
              {callout.text}
            </li>
          ))}
        </ul>
      )}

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
