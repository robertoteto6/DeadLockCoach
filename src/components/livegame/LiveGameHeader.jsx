import {
  ActivityIcon,
  ClockIcon,
  Minimize2Icon,
} from "../common/Icon";

function phaseLabel(phase) {
  if (phase === "mid") return "Mid game";
  if (phase === "late") return "Late game";
  return "Early game";
}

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
  const statusText = isInGame
    ? isSpectating
      ? "Espectando"
      : "En partida"
    : isSearching
      ? "Buscando partida"
      : "Listo";

  return (
    <header className="live-game-v2-header">
      <div className="live-game-v2-title">
        <ActivityIcon className="live-game-v2-title-icon" />
        <div>
          <h1>Juego en Directo</h1>
          <p>{playerHero ? `Coach activo para ${playerHero.name}` : "Coach V2 para tu partida"}</p>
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
            Actualizado {lastUpdated.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </span>
        )}
        <button className="live-icon-button" onClick={onRefresh} disabled={isSearching} title="Actualizar" aria-label="Actualizar datos">
          <ActivityIcon />
        </button>
        <button className="live-text-button" onClick={onToggleAudio} aria-label={audioEnabled ? "Desactivar audio" : "Activar audio"}>
          Audio {audioEnabled ? "on" : "off"}
        </button>
        {isInGame && (
          <button className="live-text-button compact" onClick={onCompact} aria-label="Vista compacta">
            <Minimize2Icon size={16} />
            Compacto
          </button>
        )}
      </div>
    </header>
  );
}
