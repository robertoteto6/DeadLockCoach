import { getHeroImageUrl } from "../../api/deadlockApi";
import { ActivityIcon, TrophyIcon } from "../common/Icon";
import PlayerSetupPanel from "./PlayerSetupPanel";

export default function IdleLiveHub({
  steamId,
  isEditing,
  isResolving,
  playerProfiles,
  activeMatches,
  loadingActiveMatches,
  heroMap,
  onEdit,
  onCancel,
  onSubmitSteamId,
  onSelectFavorite,
  onToggleFavoriteProfile,
  isPlayerFavorite,
  onRefreshActiveMatches,
  onSpectateMatch,
}) {
  return (
    <div className="live-idle-hub">
      <PlayerSetupPanel
        steamId={steamId}
        isEditing={isEditing}
        isResolving={isResolving}
        playerProfiles={playerProfiles}
        onEdit={onEdit}
        onCancel={onCancel}
        onSubmit={onSubmitSteamId}
        onSelectFavorite={onSelectFavorite}
        onToggleFavoriteProfile={onToggleFavoriteProfile}
        isPlayerFavorite={isPlayerFavorite}
      />

      <section className="live-idle-primary">
        <ActivityIcon />
        <div>
          <h2>{steamId ? "Esperando tu partida activa" : "Configura tu cuenta para empezar"}</h2>
          <p>
            El coach se activará cuando detecte una partida en vivo y priorizará tu héroe, línea,
            compras y amenazas inmediatas.
          </p>
        </div>
      </section>

      <section className="spectator-secondary-panel">
        <div className="section-heading-row">
          <div>
            <TrophyIcon />
            <h2>Partidas pro como alternativa</h2>
          </div>
          <button className="live-secondary-button" onClick={onRefreshActiveMatches} disabled={loadingActiveMatches}>
            {loadingActiveMatches ? "Actualizando..." : "Actualizar"}
          </button>
        </div>

        {loadingActiveMatches && activeMatches.length === 0 ? (
          <div className="live-empty-state">Cargando partidas activas...</div>
        ) : activeMatches.length > 0 ? (
          <div className="spectator-match-grid">
            {activeMatches.slice(0, 4).map((match) => (
              <SpectatorMatchCard
                key={match.match_id}
                match={match}
                heroMap={heroMap}
                onSpectate={() => onSpectateMatch(match)}
              />
            ))}
          </div>
        ) : (
          <div className="live-empty-state">No hay partidas pro activas disponibles ahora mismo.</div>
        )}
      </section>
    </div>
  );
}

function SpectatorMatchCard({ match, heroMap, onSpectate }) {
  const players = Array.isArray(match.players) ? match.players : [];
  const amber = players.filter(
    (player) =>
      player.team === 0 ||
      player.team === "0" ||
      player.team === 2 ||
      player.team === "amber" ||
      player.team === "Team0" ||
      player.team_parsed === "Team0" ||
      player.team_id === 0 ||
      player.team_id === 2
  );
  const sapphire = players.filter(
    (player) =>
      player.team === 1 ||
      player.team === "1" ||
      player.team === 3 ||
      player.team === "sapphire" ||
      player.team === "Team1" ||
      player.team_parsed === "Team1" ||
      player.team_id === 1 ||
      player.team_id === 3
  );

  return (
    <article className="spectator-match-card">
      <div className="spectator-match-meta">
        <span>Partida #{match.match_id}</span>
        <strong>
          {match.average_mmr || match.mmr
            ? `MMR ${match.average_mmr || match.mmr}`
            : match.match_mode_parsed || "Partida profesional"}
        </strong>
      </div>
      <div className="spectator-teams">
        <HeroStrip players={amber} heroMap={heroMap} />
        <span className="spectator-vs">VS</span>
        <HeroStrip players={sapphire} heroMap={heroMap} />
      </div>
      <button className="live-primary-button" onClick={onSpectate}>
        Espectar y analizar
      </button>
    </article>
  );
}

function HeroStrip({ players, heroMap }) {
  return (
    <div className="spectator-hero-strip">
      {players.slice(0, 6).map((player, index) => {
        const hero = heroMap?.[player.hero_id];
        return hero ? (
          <img
            key={`${player.hero_id}-${index}`}
            src={getHeroImageUrl(hero)}
            alt={hero.name}
            title={hero.name}
            onError={(event) => {
              event.currentTarget.style.display = "none";
            }}
          />
        ) : (
          <span key={`${player.hero_id}-${index}`} className="spectator-hero-placeholder" />
        );
      })}
    </div>
  );
}
