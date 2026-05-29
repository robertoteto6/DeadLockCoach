import { getHeroImageUrl } from "../../api/deadlockApi";
import { ShieldIcon, SwordIcon, UsersIcon } from "../common/Icon";

export default function TeamBoard({
  model,
  onToggleLaneOpponent,
  onToggleLanePartner,
  onSelectCoachedHero,
}) {
  const { teamCompositions, playerTeam, laneOpponents, lanePartner } = model;

  return (
    <section className="team-board-panel">
      <div className="section-heading-row">
        <div>
          <UsersIcon />
          <h2>Equipos y linea</h2>
        </div>
        <span>Marca rivales de linea o tu duo</span>
      </div>

      <div className="team-board-grid">
        <TeamColumn
          title="Ambar"
          team="amber"
          players={teamCompositions.amber}
          isPlayerTeam={playerTeam === "amber"}
          laneOpponents={laneOpponents}
          lanePartner={lanePartner}
          onToggleLaneOpponent={onToggleLaneOpponent}
          onToggleLanePartner={onToggleLanePartner}
          onSelectCoachedHero={onSelectCoachedHero}
        />
        <TeamColumn
          title="Zafiro"
          team="sapphire"
          players={teamCompositions.sapphire}
          isPlayerTeam={playerTeam === "sapphire"}
          laneOpponents={laneOpponents}
          lanePartner={lanePartner}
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
  team,
  players,
  isPlayerTeam,
  laneOpponents,
  lanePartner,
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
          return (
            <article
              key={`${player.team}-${player.hero_id}-${player.account_id || player.player_slot || player.heroName}`}
              className={`team-board-player ${player.is_local ? "is-local" : ""} ${
                selectedOpponent ? "is-lane-opponent" : ""
              } ${selectedPartner ? "is-lane-partner" : ""}`}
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
                  <small>{player.heroRole}</small>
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
