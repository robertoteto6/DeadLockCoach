import { useEffect, useState } from "react";
import { searchSteamPlayer } from "../../api/deadlockApi";
import { TargetIcon, UserIcon } from "../common/Icon";
import { useI18n } from "../../i18n/I18nProvider";

export default function PlayerSetupPanel({
  steamId,
  playerProfiles = [],
  isEditing,
  isResolving,
  onEdit,
  onCancel,
  onSubmit,
  onSelectFavorite,
  onToggleFavoriteProfile,
  isPlayerFavorite,
}) {
  const { t } = useI18n();
  const [inputValue, setInputValue] = useState(steamId || "");
  const [suggestedPlayers, setSuggestedPlayers] = useState([]);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    const query = inputValue.trim();
    if (!query || query.length < 2 || /^\d+$/.test(query)) {
      return undefined;
    }

    let active = true;
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const result = await searchSteamPlayer(query);
        if (!active) return;
        setSuggestedPlayers(Array.isArray(result) ? result.slice(0, 5) : result ? [result] : []);
      } catch {
        if (active) setSuggestedPlayers([]);
      } finally {
        if (active) setIsSearching(false);
      }
    }, 400);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [inputValue]);

  const submit = (event) => {
    event.preventDefault();
    onSubmit(inputValue);
    setSuggestedPlayers([]);
  };

  return (
    <section className="player-setup-panel">
      <div className="player-setup-copy">
        <UserIcon />
        <div>
          <h2>{t("live.steamTitle")}</h2>
          <p>{t("live.steamBody")}</p>
        </div>
      </div>

      {isEditing ? (
        <div className="player-setup-form-wrap">
          <form className="player-setup-form" onSubmit={submit}>
            <div className="live-input-shell">
              <TargetIcon />
              <input
                value={inputValue}
                onChange={(event) => {
                  const nextValue = event.target.value;
                  setInputValue(nextValue);
                  if (!nextValue.trim() || nextValue.trim().length < 2 || /^\d+$/.test(nextValue.trim())) {
                    setSuggestedPlayers([]);
                    setIsSearching(false);
                  }
                }}
                placeholder={t("live.steamPlaceholder")}
                aria-label={t("live.steamPlaceholder")}
              />
            </div>
            <button className="live-primary-button" type="submit" disabled={isResolving || !inputValue.trim()}>
              {isResolving ? t("live.searchingShort") : t("common.save")}
            </button>
            {steamId && (
              <button className="live-secondary-button" type="button" onClick={onCancel}>
                {t("common.cancel")}
              </button>
            )}
          </form>

          {(isSearching || suggestedPlayers.length > 0) && (
            <div className="player-suggestions">
              {isSearching && <div className="player-suggestion muted">{t("live.searchingPlayers")}</div>}
              {suggestedPlayers.map((player) => {
                const accountId = String(player.account_id || player.steam_account_id);
                const name = player.personaname || player.name || player.persona_name || `Jugador #${accountId}`;
                if (!accountId || accountId === "undefined") return null;
                return (
                  <div key={accountId} className="player-suggestion-row">
                    <button
                      className="player-suggestion"
                      type="button"
                      onClick={() => {
                        setInputValue(accountId);
                        onSubmit(accountId);
                        setSuggestedPlayers([]);
                      }}
                    >
                      {player.avatar || player.avatarfull || player.avatar_url ? (
                        <img src={player.avatar || player.avatarfull || player.avatar_url} alt="" loading="lazy" width="32" height="32" />
                      ) : (
                        <span className="player-suggestion-avatar" />
                      )}
                      <span>{name}</span>
                      <small>#{accountId}</small>
                    </button>
                    <button
                      className="favorite-toggle"
                      type="button"
                      onClick={(event) => onToggleFavoriteProfile(event, player)}
                      aria-label={`${isPlayerFavorite(accountId) ? "Quitar" : "Guardar"} a ${name} en perfiles favoritos`}
                    >
                      {isPlayerFavorite(accountId) ? "Guardado" : "Guardar"}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="player-setup-current">
          <span>{steamId ? t("live.steamIdLabel", { id: steamId }) : t("live.noAccount")}</span>
          <button className="live-secondary-button" onClick={onEdit}>
            {steamId ? "Cambiar" : "Configurar"}
          </button>
        </div>
      )}

      {playerProfiles.length > 0 && (
        <div className="favorite-profiles">
          {playerProfiles.slice(0, 5).map((profile) => (
            <button
              key={profile.accountId}
              className="favorite-profile-chip"
              type="button"
              onClick={() => onSelectFavorite(profile.accountId)}
            >
              {profile.avatarUrl && <img src={profile.avatarUrl} alt="" loading="lazy" width="24" height="24" />}
              <span>{profile.playerName}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
