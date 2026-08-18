import { Link } from "react-router-dom";
import { getHeroImageUrl } from "../../api/deadlockApi";
import { formatDuration, isAmberPlayer, isSapphirePlayer } from "../../utils/shared";
import { ActivityIcon, BookOpenIcon, TrophyIcon } from "../common/Icon";
import PlayerSetupPanel from "./PlayerSetupPanel";
import { useI18n } from "../../i18n/I18nProvider";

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
  const { t } = useI18n();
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
          <h2>{steamId ? t("live.waitMatch") : t("live.setupAccount")}</h2>
          <p>
            {t("live.waitBody")}
          </p>
        </div>
      </section>

      {lastRecap?.takeaways?.length > 0 && (
        <section className="live-recap-panel" aria-label={t("live.recap")}>
          <div className="section-heading-row">
            <div>
              <BookOpenIcon />
              <h2>{t("live.lastRecap")}</h2>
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
        <section className="live-recent-panel" aria-label={t("live.recentMatches")}>
          <div className="section-heading-row">
            <div>
              <ActivityIcon />
              <h2>{t("live.recentMatches")}</h2>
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
                    <strong>{hero?.name || t("common.unknownHero", { id: entry.heroId ?? "?" })}</strong>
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
            <h2>{t("live.proAlt")}</h2>
          </div>
          <div className="live-idle-heading-actions">
            <Link to="/active-matches" className="live-secondary-button">
              {t("live.seeAll")}
            </Link>
            <button type="button" className="live-secondary-button" onClick={onRefreshActiveMatches} disabled={loadingActiveMatches}>
              {loadingActiveMatches ? t("live.updating") : t("common.refresh")}
            </button>
          </div>
        </div>

        {loadingActiveMatches && activeMatches.length === 0 ? (
          <div className="live-empty-state">{t("live.loadingActive")}</div>
        ) : activeMatches.length > 0 ? (
          <div className="spectator-match-grid">
            {activeMatches.slice(0, 6).map((match) => (
              <SpectatorMatchCard
                key={match.match_id}
                match={match}
                heroMap={heroMap}
                onSpectate={() => onSpectateMatch(match)}
              />
            ))}
          </div>
        ) : (
          <div className="live-empty-state">{t("live.noPro")}</div>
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
