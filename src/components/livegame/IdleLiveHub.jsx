import { getHeroImageUrl } from "../../api/deadlockApi";
import { formatDuration, isAmberPlayer, isSapphirePlayer } from "../../utils/shared";
import { ActivityIcon, BookOpenIcon, TrophyIcon } from "../common/Icon";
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
  recentMatches = [],
  lastRecap = null,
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
            compras, objetivos y amenazas inmediatas.
          </p>
        </div>
      </section>

      {lastRecap?.takeaways?.length > 0 && (
        <section className="live-recap-panel" aria-label="Recap de la ultima partida">
          <div className="section-heading-row">
            <div>
              <BookOpenIcon />
              <h2>Ultimo recap del coach</h2>
            </div>
            {lastRecap.heroName && <span>{lastRecap.heroName}</span>}
          </div>
          {lastRecap.winCondition && <p className="live-recap-wincon">{lastRecap.winCondition}</p>}
          <ul>
            {lastRecap.takeaways.map((takeaway) => (
              <li key={takeaway}>{takeaway}</li>
            ))}
          </ul>
        </section>
      )}

      {recentMatches.length > 0 && (
        <section className="live-recent-panel" aria-label="Partidas recientes">
          <div className="section-heading-row">
            <div>
              <ActivityIcon />
              <h2>Tus partidas recientes</h2>
            </div>
          </div>
          <ul className="live-recent-list">
            {recentMatches.slice(0, 4).map((entry) => {
              const hero = heroMap?.[entry.heroId];
              return (
                <li key={entry.matchId} className="live-recent-item">
                  {hero ? (
                    <img
                      src={getHeroImageUrl(hero)}
                      alt={hero.name}
                      onError={(event) => {
                        event.currentTarget.style.display = "none";
                      }}
                    />
                  ) : (
                    <span className="spectator-hero-placeholder" />
                  )}
                  <span>
                    <strong>{hero?.name || `Heroe #${entry.heroId ?? "?"}`}</strong>
                    <small>
                      #{entry.matchId} · {formatDuration(entry.duration)}
                    </small>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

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
  const amber = players.filter(isAmberPlayer);
  const sapphire = players.filter(isSapphirePlayer);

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
