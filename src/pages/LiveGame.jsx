import { useState, useMemo } from "react";
import { useLiveGame } from "../hooks/useLiveGame";
import { useApi } from "../hooks/useApi";
import { getHeroes, getItems, getHeroImageUrl, getItemImageUrl } from "../api/deadlockApi";
import {
  getHeroRole,
  analyzeTeamComposition,
  analyzeBestAbilityOrder,
  getPhaseCounterTips,
} from "../utils/coachingEngine";
import { PageLoader } from "../components/common/LoadingSkeleton";
import {
  ActivityIcon,
  ClockIcon,
  UsersIcon,
  SwordIcon,
  ShieldIcon,
  ZapIcon,
  AlertTriangleIcon,
  TrendingUpIcon,
  BookOpenIcon,
  BarChartIcon,
  Minimize2Icon,
} from "../components/common/Icon";
import LiveGameOverlay from "../components/livegame/LiveGameOverlay";
import ToastNotifications from "../components/livegame/ToastNotifications";
import WinPrediction from "../components/livegame/WinPrediction";
import "./LiveGame.css";

// Icons
function SteamIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" width="20" height="20">
      <path d="M.329 10.333A8.01 8.01 0 0 0 7.99 16C12.414 16 16 12.418 16 8s-3.586-8-8.009-8A8.006 8.006 0 0 0 0 7.468l.003.006 4.304 1.769A2.2 2.2 0 0 1 5.62 8.88l1.96-2.844-.001-.04a3.046 3.046 0 0 1 3.042-3.043 3.046 3.046 0 0 1 3.042 3.043 3.047 3.047 0 0 1-3.111 3.044l-2.804 2a2.223 2.223 0 0 1-3.075 2.11 2.22 2.22 0 0 1-1.312-1.568L.33 10.333Z" />
      <path d="M4.868 12.683a1.715 1.715 0 0 0 1.318-3.165 1.7 1.7 0 0 0-1.263-.02l1.023.424a1.261 1.261 0 1 1-.97 2.33l-.99-.41a1.7 1.7 0 0 0 .882.84Zm3.726-6.687a2.03 2.03 0 0 0 2.027 2.029 2.03 2.03 0 0 0 2.027-2.029 2.03 2.03 0 0 0-2.027-2.027 2.03 2.03 0 0 0-2.027 2.027m2.03-1.527a1.524 1.524 0 1 1-.002 3.048 1.524 1.524 0 0 1 .002-3.048" />
    </svg>
  );
}

function RefreshIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      width="18"
      height="18"
      strokeWidth="2"
    >
      <path d="M23 4v6h-6M1 20v-6h6M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      width="18"
      height="18"
      strokeWidth="2"
    >
      <circle cx="11" cy="11" r="8" />
      <path d="M21 21l-4.35-4.35" />
    </svg>
  );
}

export default function LiveGame() {
  const {
    steamId,
    saveSteamId,
    gameState,
    matchData,
    error,
    lastUpdated,
    refresh,
    getElapsedTime,
    getGamePhase,
    isInGame,
    isSearching,
    counterStats,
    abilityOrderStats,
    heroItemStats,
    notifications,
    dismissNotification,
    audioEnabled,
    toggleAudio,
  } = useLiveGame();

  const [inputSteamId, setInputSteamId] = useState(steamId);
  const [isEditing, setIsEditing] = useState(!steamId);
  const [isResolving, setIsResolving] = useState(false);
  const [overlayMode, setOverlayMode] = useState(false);

  // Fetch heroes and items data
  const { data: heroes, loading: heroesLoading } = useApi((opts) => getHeroes(opts));
  const { data: items, loading: itemsLoading } = useApi((opts) => getItems(opts));

  // Create hero/item maps for lookups
  const heroMap = useMemo(() => {
    if (!heroes) return {};
    const map = {};
    Object.values(heroes).forEach((h) => {
      if (h.id) map[h.id] = h;
    });
    return map;
  }, [heroes]);

  const itemMap = useMemo(() => {
    if (!items) return {};
    const map = {};
    Object.values(items).forEach((i) => {
      if (i.id) map[i.id] = i;
    });
    return map;
  }, [items]);

  // Get player's hero
  const playerHero = useMemo(() => {
    if (!matchData?.playerHeroId || !heroMap) return null;
    return heroMap[matchData.playerHeroId];
  }, [matchData, heroMap]);

  // Get team compositions
  const teamCompositions = useMemo(() => {
    if (!matchData?.players) return { amber: [], sapphire: [] };

    const amber = [];
    const sapphire = [];

    matchData.players.forEach((player) => {
      const hero = heroMap[player.hero_id];
      const playerData = {
        ...player,
        heroName: hero?.name || "Unknown",
        heroRole: hero ? getHeroRole(hero.name) : "unknown",
      };

      if (player.team === "amber" || player.team === 2) {
        amber.push(playerData);
      } else {
        sapphire.push(playerData);
      }
    });

    return { amber, sapphire };
  }, [matchData, heroMap]);

  // Team composition analysis
  const teamCompAnalysis = useMemo(() => {
    if (!matchData?.players || !heroMap) return null;
    return analyzeTeamComposition(matchData.players, heroMap, matchData.playerTeam);
  }, [matchData, heroMap]);

  // Counter analysis vs enemy heroes
  const counterAnalysis = useMemo(() => {
    if (!counterStats || !playerHero || !matchData?.players || !heroMap) return null;

    const enemyTeam = matchData.playerTeam === "amber" ? "sapphire" : "amber";
    const enemyPlayers = matchData.players.filter(
      (p) => (p.team === "amber" || p.team === 2 ? "amber" : "sapphire") === enemyTeam
    );

    const analysis = enemyPlayers.map((enemy) => {
      const enemyName = heroMap[enemy.hero_id]?.name || "Unknown";
      const counterEntry = counterStats.find(
        (c) => c.enemy_hero_id === enemy.hero_id || c.hero_id === enemy.hero_id
      );
      const winRate =
        counterEntry && counterEntry.matches > 0
          ? (counterEntry.wins / counterEntry.matches) * 100
          : 50;

      let threat = "neutral";
      if (winRate < 45) threat = "danger";
      else if (winRate > 55) threat = "advantage";

      return { enemyName, winRate: winRate.toFixed(1), threat };
    });

    return analysis;
  }, [counterStats, playerHero, matchData, heroMap]);

  // Phase-based counter tips
  const phaseCounterTips = useMemo(() => {
    if (!playerHero || !matchData?.players) return [];
    const enemyTeam = matchData.playerTeam === "amber" ? "sapphire" : "amber";
    const enemyHeroNames = teamCompositions[enemyTeam]?.map((p) => p.heroName) || [];
    return getPhaseCounterTips(playerHero.name, enemyHeroNames, getGamePhase());
  }, [playerHero, matchData, teamCompositions, getGamePhase]);

  // Best ability order
  const bestAbilityOrder = useMemo(() => {
    if (!abilityOrderStats) return null;
    return analyzeBestAbilityOrder(abilityOrderStats);
  }, [abilityOrderStats]);

  // Phase-based item recommendations using heroItemStats from hook
  const itemRecommendations = useMemo(() => {
    if (!playerHero || !heroItemStats || !items) return [];

    const gamePhase = getGamePhase();
    const sortedItems = [...heroItemStats]
      .filter((i) => i.matches >= 50)
      .sort((a, b) => {
        const wrA = a.matches > 0 ? a.wins / a.matches : 0;
        const wrB = b.matches > 0 ? b.wins / b.matches : 0;
        return wrB - wrA;
      });

    const phaseKeywords = {
      early: ["sprint", "charge", "regen", "boots"],
      mid: ["damage", "power", "armor", "points"],
      late: ["upgrade", "ultimate", "health", "resist"],
    };
    const keywords = phaseKeywords[gamePhase] || [];

    const recommendations = sortedItems
      .slice(0, 12)
      .map((itemStat) => {
        const item = itemMap[itemStat.item_id];
        if (!item) return null;

        const winRate =
          itemStat.matches > 0 ? ((itemStat.wins / itemStat.matches) * 100).toFixed(1) : "0.0";
        const matchesPhase = keywords.some(
          (kw) =>
            item.name?.toLowerCase().includes(kw) || item.description?.toLowerCase().includes(kw)
        );

        return {
          item,
          winRate,
          priority: parseFloat(winRate) + (matchesPhase ? 5 : 0),
          matchesPhase,
        };
      })
      .filter(Boolean);

    recommendations.sort((a, b) => b.priority - a.priority);
    return recommendations.slice(0, 6);
  }, [playerHero, heroItemStats, items, itemMap, getGamePhase]);

  // Handle Steam ID submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsResolving(true);
    await saveSteamId(inputSteamId);
    setIsResolving(false);
    setIsEditing(false);
  };

  // Render loading state
  if (heroesLoading || itemsLoading) {
    return <PageLoader />;
  }

  return (
    <div className="live-game-page">
      <header className="live-game-header">
        <div className="header-title">
          <ActivityIcon className="pulse-icon" />
          <h1>Juego en Directo</h1>
        </div>

        <div className="steam-id-section">
          {isEditing ? (
            <form onSubmit={handleSubmit} className="steam-id-form">
              <div className="input-wrapper">
                <SteamIcon />
                <input
                  type="text"
                  value={inputSteamId}
                  onChange={(e) => setInputSteamId(e.target.value)}
                  placeholder="Steam ID numérico o nombre de usuario"
                  className="steam-id-input"
                />
              </div>
              <button type="submit" className="btn-save" disabled={isResolving}>
                <SearchIcon />
                {isResolving ? "Buscando..." : "Buscar"}
              </button>
            </form>
          ) : (
            <div className="steam-id-display">
              <SteamIcon />
              <span className="steam-id-text">{steamId}</span>
              <button onClick={() => setIsEditing(true)} className="btn-edit">
                Cambiar
              </button>
              <button onClick={refresh} className="btn-refresh" disabled={isSearching}>
                <RefreshIcon />
                {isSearching ? "Buscando..." : "Actualizar"}
              </button>
              <button
                onClick={toggleAudio}
                className={`btn-audio ${audioEnabled ? "enabled" : "disabled"}`}
                title={audioEnabled ? "Sonido activado" : "Sonido desactivado"}
              >
                {audioEnabled ? "🔊" : "🔇"}
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Status Messages */}
      {gameState === "idle" && steamId && (
        <div className="status-card idle">
          <ClockIcon />
          <div>
            <h3>No se detectó partida activa</h3>
            <p>Inicia una partida de Deadlock para ver información en tiempo real</p>
          </div>
        </div>
      )}

      {gameState === "searching" && (
        <div className="status-card searching">
          <div className="spinner" />
          <div>
            <h3>Buscando partida activa...</h3>
            <p>Consultando la API de Deadlock</p>
          </div>
        </div>
      )}

      {error && (
        <div className="status-card error">
          <ShieldIcon />
          <div>
            <h3>Error al consultar partida</h3>
            <p>{error}</p>
          </div>
        </div>
      )}

      {/* Live Game Content */}
      {isInGame && matchData && (
        <div className="live-game-content">
          {/* Match Header */}
          <div className="match-header">
            <div className="match-timer">
              <ClockIcon />
              <span className="timer-text">{getElapsedTime()}</span>
              <span className="phase-badge" data-phase={getGamePhase()}>
                {getGamePhase() === "early"
                  ? "Early Game"
                  : getGamePhase() === "mid"
                    ? "Mid Game"
                    : "Late Game"}
              </span>
            </div>
            <div className="match-id">Partida #{matchData.matchId}</div>
            {lastUpdated && (
              <div className="last-updated">Actualizado: {lastUpdated.toLocaleTimeString()}</div>
            )}
          </div>

          <div className="game-layout">
            {/* Left Column - Your Hero */}
            <div className="hero-section">
              <h2>
                <SwordIcon /> Tu Héroe
              </h2>
              {playerHero ? (
                <div className="hero-card-large">
                  <img
                    src={getHeroImageUrl(playerHero)}
                    alt={playerHero.name}
                    className="hero-image-large"
                    onError={(e) => {
                      e.target.style.display = "none";
                    }}
                  />
                  <div className="hero-info">
                    <h3>{playerHero.name}</h3>
                    <span className={`role-badge ${getHeroRole(playerHero.name)}`}>
                      {getHeroRole(playerHero.name)}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="hero-card-large placeholder">
                  <span>Héroe no identificado</span>
                </div>
              )}
            </div>

            {/* Center - Team Compositions */}
            <div className="teams-section">
              <h2>
                <UsersIcon /> Equipos
              </h2>
              <div className="teams-grid">
                {/* Amber Team */}
                <div
                  className={`team-column ${matchData.playerTeam === "amber" ? "player-team" : "enemy-team"}`}
                >
                  <h3 className="team-name amber">Ámbar</h3>
                  <div className="team-players">
                    {teamCompositions.amber.map((player, idx) => (
                      <div key={idx} className="team-player">
                        <img
                          src={getHeroImageUrl(heroMap[player.hero_id])}
                          alt={player.heroName}
                          className="team-player-avatar"
                          onError={(e) => {
                            e.target.style.display = "none";
                          }}
                        />
                        <span className="player-hero-name">{player.heroName}</span>
                        <span className={`role-tag ${player.heroRole}`}>{player.heroRole}</span>
                        {player.is_local && <span className="you-badge">Tú</span>}
                      </div>
                    ))}
                  </div>
                </div>

                {/* VS Divider */}
                <div className="vs-divider">VS</div>

                {/* Sapphire Team */}
                <div
                  className={`team-column ${matchData.playerTeam === "sapphire" ? "player-team" : "enemy-team"}`}
                >
                  <h3 className="team-name sapphire">Zafiro</h3>
                  <div className="team-players">
                    {teamCompositions.sapphire.map((player, idx) => (
                      <div key={idx} className="team-player">
                        <img
                          src={getHeroImageUrl(heroMap[player.hero_id])}
                          alt={player.heroName}
                          className="team-player-avatar"
                          onError={(e) => {
                            e.target.style.display = "none";
                          }}
                        />
                        <span className="player-hero-name">{player.heroName}</span>
                        <span className={`role-tag ${player.heroRole}`}>{player.heroRole}</span>
                        {player.is_local && <span className="you-badge">Tú</span>}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Team Composition Analysis */}
              {teamCompAnalysis && teamCompAnalysis.insights.length > 0 && (
                <div className="team-analysis">
                  <h3>
                    <BarChartIcon /> Análisis de Composición
                  </h3>
                  <div className="team-insights">
                    {teamCompAnalysis.insights.map((insight, idx) => (
                      <div key={idx} className={`insight-badge ${insight.type}`}>
                        {insight.type === "danger" && <AlertTriangleIcon />}
                        {insight.type === "warning" && <ShieldIcon />}
                        {insight.type === "info" && <TrendingUpIcon />}
                        <span>{insight.text}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Right Column - Analysis & Recommendations */}
            <div className="recommendations-section">
              {/* Win Prediction */}
              {matchData?.players && heroMap && (
                <WinPrediction
                  matchData={matchData}
                  heroMap={heroMap}
                  counterStats={counterStats}
                  playerTeam={matchData.playerTeam}
                />
              )}

              {/* Counter Analysis */}
              {counterAnalysis && counterAnalysis.length > 0 && (
                <div className="counter-analysis">
                  <h2>
                    <AlertTriangleIcon /> Análisis de Counters
                  </h2>
                  <div className="counter-list">
                    {counterAnalysis.map((counter, idx) => (
                      <div key={idx} className={`counter-item ${counter.threat}`}>
                        <span className="counter-hero">{counter.enemyName}</span>
                        <span className={`counter-winrate ${counter.threat}`}>
                          {counter.winRate}% WR
                        </span>
                        <span className="counter-badge">
                          {counter.threat === "danger" && "⚠️ Peligro"}
                          {counter.threat === "advantage" && "✅ Ventaja"}
                          {counter.threat === "neutral" && "➖ Neutral"}
                        </span>
                      </div>
                    ))}
                  </div>
                  {phaseCounterTips.length > 0 && (
                    <div className="phase-counters">
                      {phaseCounterTips.map((tip, idx) => (
                        <div key={idx} className={`phase-tip ${tip.type}`}>
                          {tip.type === "danger" ? "⚠️" : "✅"} {tip.text}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Ability Order */}
              {bestAbilityOrder && (
                <div className="ability-order-section">
                  <h2>
                    <BookOpenIcon /> Orden de Habilidades
                  </h2>
                  <div className="ability-order-card">
                    <div className="ability-sequence">
                      {bestAbilityOrder.order?.split?.("")?.map((ability, idx) => (
                        <span key={idx} className="ability-slot">
                          {ability}
                        </span>
                      ))}
                    </div>
                    <div className="ability-stats">
                      <span className="ability-winrate">{bestAbilityOrder.winRate}% WR</span>
                      <span className="ability-matches">({bestAbilityOrder.matches} partidas)</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Item Recommendations */}
              <h2>
                <ZapIcon /> Recomendaciones de Items
              </h2>

              {itemRecommendations.length > 0 ? (
                <div className="items-recommendations">
                  {itemRecommendations.map((rec, idx) => (
                    <div
                      key={idx}
                      className={`item-recommendation ${rec.matchesPhase ? "phase-match" : ""}`}
                    >
                      <div className="item-image-wrapper">
                        <img
                          src={getItemImageUrl(rec.item)}
                          alt={rec.item.name}
                          className="item-image"
                          onError={(e) => {
                            e.target.style.display = "none";
                          }}
                        />
                        <span className="win-rate-badge">{rec.winRate}% WR</span>
                      </div>
                      <div className="item-details">
                        <span className="item-name">{rec.item.name}</span>
                        {rec.matchesPhase && (
                          <span className="phase-tag">Recomendado para esta fase</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="no-recommendations">
                  <p>No hay datos suficientes para recomendaciones específicas.</p>
                </div>
              )}

              {/* Game Phase Tips */}
              <div className="phase-tips">
                <h4>
                  <ClockIcon /> Consejos de{" "}
                  {getGamePhase() === "early" ? "Early" : getGamePhase() === "mid" ? "Mid" : "Late"}{" "}
                  Game
                </h4>
                <ul>
                  {getGamePhase() === "early" && (
                    <>
                      <li>Prioriza ítems de movilidad y sustain</li>
                      <li>No te arriesgues en peleas 1v1 desfavorables</li>
                      <li>Farmea eficientemente las primeras 5 oleadas</li>
                    </>
                  )}
                  {getGamePhase() === "mid" && (
                    <>
                      <li>Comienza a agruparte con tu equipo</li>
                      <li>Controla objetivos importantes</li>
                      <li>Adapta tus ítems al equipo enemigo</li>
                    </>
                  )}
                  {getGamePhase() === "late" && (
                    <>
                      <li>Las teamfights deciden el juego</li>
                      <li>Completa tu build con ítems defensivos si es necesario</li>
                      <li>No te separes de tu equipo</li>
                    </>
                  )}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Overlay Mode Toggle */}
      {isInGame && !overlayMode && (
        <button className="btn-overlay-toggle" onClick={() => setOverlayMode(true)}>
          <Minimize2Icon size={16} />
          Modo Compacto
        </button>
      )}

      {/* Empty State - No Steam ID */}
      {!steamId && !isEditing && (
        <div className="empty-state">
          <ActivityIcon className="empty-icon" />
          <h2>Configura tu perfil de Steam</h2>
          <p>
            Introduce tu Steam ID numérico o tu nombre de usuario de Steam para detectar
            automáticamente tus partidas en vivo.
          </p>
          <button onClick={() => setIsEditing(true)} className="btn-primary">
            Configurar Steam ID
          </button>
        </div>
      )}

      {/* Toast Notifications */}
      <ToastNotifications notifications={notifications} onDismiss={dismissNotification} />

      {/* Live Game Overlay */}
      {overlayMode && isInGame && matchData && (
        <LiveGameOverlay
          matchData={matchData}
          playerHero={playerHero}
          itemRecommendations={itemRecommendations}
          counterAnalysis={counterAnalysis}
          getElapsedTime={getElapsedTime}
          getGamePhase={getGamePhase}
          onExpand={() => setOverlayMode(false)}
          onClose={() => setOverlayMode(false)}
        />
      )}
    </div>
  );
}
