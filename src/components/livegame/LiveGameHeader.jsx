import {
  ActivityIcon,
  ClockIcon,
  Minimize2Icon,
} from "../common/Icon";
import { phaseLabel } from "../../utils/shared";
import { useI18n } from "../../i18n/I18nProvider";
import { formatTime } from "../../i18n";

export default function LiveGameHeader({
  gameState,
  playerHero,
  phase,
  elapsedTime,
  lastUpdated,
  isInGame,
  isSearching,
  isSpectating,
  audioEnabled,
  onRefresh,
  onToggleAudio,
  onCompact,
}) {
  const { t } = useI18n();
  const statusText = isInGame
    ? isSpectating
      ? t("live.spectating")
      : t("live.inGame")
    : isSearching
      ? t("live.searching")
      : t("live.ready");

  return (
    <header className="live-game-v2-header">
      <div className="live-game-v2-title">
        <ActivityIcon className="live-game-v2-title-icon" />
        <div>
          <h1>{t("live.title")}</h1>
          <p>{playerHero ? t("live.coachFor", { name: playerHero.name }) : t("live.coachGeneric")}</p>
        </div>
      </div>

      <div className="live-game-v2-statusbar">
        <span className={`live-status-pill ${gameState}`}>
          <span className="live-status-dot" />
          {statusText}
        </span>
        {isInGame && (
          <>
            <span className="live-meta-pill">
              <ClockIcon />
              {elapsedTime || "--:--"}
            </span>
            <span className={`live-meta-pill phase-${phase}`}>{phaseLabel(phase)}</span>
          </>
        )}
        {lastUpdated && (
          <span className="live-meta-pill subtle">
            {t("live.updated", { time: formatTime(lastUpdated, { hour: "2-digit", minute: "2-digit" }) })}
          </span>
        )}
        <button className="live-icon-button" onClick={onRefresh} disabled={isSearching} title={t("live.refresh")} aria-label={t("live.refreshData")}>
          <ActivityIcon />
        </button>
        <button className="live-text-button" onClick={onToggleAudio} aria-label={audioEnabled ? t("live.disableAudio") : t("live.enableAudio")}>
          {audioEnabled ? t("live.audioOn") : t("live.audioOff")}
        </button>
        {isInGame && (
          <button className="live-text-button compact" onClick={onCompact} aria-label={t("live.compactAria")}>
            <Minimize2Icon size={16} />
            {t("live.compact")}
          </button>
        )}
      </div>
    </header>
  );
}
