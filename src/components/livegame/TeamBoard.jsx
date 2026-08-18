import { getHeroImageUrl } from "../../api/deadlockApi";
import { getHeroRoleLabel } from "../../utils/coachingEngine";
import { formatCompactNumber } from "../../utils/shared";
import { ShieldIcon, SwordIcon, UsersIcon } from "../common/Icon";
import { useI18n } from "../../i18n/I18nProvider";

export default function TeamBoard({
  model,
  onToggleLaneOpponent,
  onToggleLanePartner,
  onSelectCoachedHero,
}) {
  const { t } = useI18n();
  const { teamCompositions, playerTeam, laneOpponents, lanePartner, laneSource, focusTargets, counterAnalysis } =
    model;
  const laneHint =
    laneSource === "auto"
      ? t("live.laneDetected")
      : t("live.markLane");

  return (
    <section className="team-board-panel">
      <div className="section-heading-row">
        <div>
          <UsersIcon />
          <h2>{t("live.teamsLane")}</h2>
        </div>
        <span>{laneHint}</span>
      </div>

      <div className="team-board-grid">
        <TeamColumn
          title={t("common.amber")}
          t={t}
          team="amber"
          players={teamCompositions.amber}
          isPlayerTeam={playerTeam === "amber"}
          laneOpponents={laneOpponents}
          lanePartner={lanePartner}
          focusTargets={focusTargets}
          counterAnalysis={counterAnalysis}
          onToggleLaneOpponent={onToggleLaneOpponent}
          onToggleLanePartner={onToggleLanePartner}
          onSelectCoachedHero={onSelectCoachedHero}
        />
        <TeamColumn
          title={t("common.sapphire")}
          t={t}
          team="sapphire"
          players={teamCompositions.sapphire}
          isPlayerTeam={playerTeam === "sapphire"}
          laneOpponents={laneOpponents}
          lanePartner={lanePartner}
          focusTargets={focusTargets}
          counterAnalysis={counterAnalysis}
          onToggleLaneOpponent={onToggleLaneOpponent}
          onToggleLanePartner={onToggleLanePartner}
          onSelectCoachedHero={onSelectCoachedHero}
        />
      </div>
    </section>
  );
}

function TeamColumn({
  title,
  t,
  team,
  players,
  isPlayerTeam,
  laneOpponents,
  lanePartner,
  focusTargets,
  counterAnalysis = [],
  onToggleLaneOpponent,
  onToggleLanePartner,
  onSelectCoachedHero,
}) {
  return (
    <div className={`team-board-column ${team} ${isPlayerTeam ? "player-team" : "enemy-team"}`}>
      <div className="team-board-column-title">
        {isPlayerTeam ? <ShieldIcon /> : <SwordIcon />}
        <h3>{title}</h3>
        {isPlayerTeam && <span>Tu equipo</span>}
      </div>
      <div className="team-board-players">
        {players.map((player) => {
          const selectedOpponent = laneOpponents.includes(player.heroName);
          const selectedPartner = lanePartner === player.heroName;
          const isHunt = focusTargets?.hunt?.heroName === player.heroName;
          const isRespect = focusTargets?.respect?.heroName === player.heroName;
          const matchup = counterAnalysis.find((entry) => String(entry.enemyHeroId) === String(player.hero_id));
          const kda =
            player.kills != null || player.deaths != null
              ? `${player.kills ?? 0}/${player.deaths ?? 0}/${player.assists ?? 0}`
              : null;
          const souls = player.netWorth != null ? formatCompactNumber(player.netWorth) : null;
          return (
            <article
              key={`${player.team}-${player.hero_id}-${player.account_id || player.player_slot || player.heroName}`}
              className={`team-board-player ${player.is_local ? "is-local" : ""} ${
                selectedOpponent ? "is-lane-opponent" : ""
              } ${selectedPartner ? "is-lane-partner" : ""} ${isHunt ? "is-hunt" : ""} ${
                isRespect ? "is-respect" : ""
              }`}
            >
              <button
                className="team-board-hero-button"
                type="button"
                onClick={() =>
                  player.isEnemy ? onToggleLaneOpponent(player) : onToggleLanePartner(player)
                }
              >
                {player.hero_id ? (
                  <img
                    src={getHeroImageUrl({ id: player.hero_id, name: player.heroName })}
                    alt={player.heroName}
                    onError={(event) => {
                      event.currentTarget.style.display = "none";
                    }}
                  />
                ) : (
                  <span className="hero-avatar-placeholder" />
                )}
                <span>
                  <strong>{player.heroName}</strong>
                  <small>{getHeroRoleLabel(player.heroRole || player.heroName)}</small>
                  {(kda || souls || selectedOpponent || selectedPartner) && (
                    <small className="team-board-player-meta">
                      {kda}
                      {kda && souls ? " · " : ""}
                      {souls ? `${souls} almas` : ""}
                      {selectedOpponent ? " · Linea" : ""}
                      {selectedPartner ? " · Duo" : ""}
                      {isHunt ? " · Cazar" : ""}
                      {isRespect ? t("live.respectMark") : ""}
                      {matchup ? ` · ${matchup.winRate}%` : ""}
                    </small>
                  )}
                </span>
              </button>

              <button
                className="coach-target-button"
                type="button"
                onClick={() => onSelectCoachedHero(player)}
                aria-label={`Analizar ${player.heroName}`}
              >
                Coach
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
}
