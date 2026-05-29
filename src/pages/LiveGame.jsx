import { useState, useMemo, useEffect } from "react";
import { useLiveGame } from "../hooks/useLiveGame";
import { useData } from "../context/DataContext";
import { getHeroImageUrl, getItemImageUrl, searchSteamPlayer } from "../api/deadlockApi";
import {
  getHeroRole,
  analyzeTeamComposition,
  analyzeBestAbilityOrder,
  getPhaseCounterTips,
  getLaneMatchupTips,
  getDuoSynergyTips,
} from "../utils/coachingEngine";
import { useFavorites } from "../hooks/useFavorites";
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
import { predictWinChance } from "../utils/predictWinChance";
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
    getRecentMatches,
    // Spectator properties
    spectatingMatchId,
    setSpectatingMatchId,
    setCoachedHeroId,
    activeMatches,
    loadingActiveMatches,
    fetchActiveMatches,
  } = useLiveGame();

  const [inputSteamId, setInputSteamId] = useState(steamId);
  const [isEditing, setIsEditing] = useState(!steamId);
  const [isResolving, setIsResolving] = useState(false);
  const [overlayMode, setOverlayMode] = useState(false);
  const { heroMap, heroStats, items, itemMap, heroesLoading, itemsLoading } = useData();

  const prediction = useMemo(() => {
    if (!matchData?.players || !heroMap) return null;
    return predictWinChance(matchData, heroMap, counterStats, heroStats);
  }, [matchData, heroMap, counterStats, heroStats]);

  // Autocomplete and selection states
  const [suggestedPlayers, setSuggestedPlayers] = useState([]);
  const [isSearchingAutocomplete, setIsSearchingAutocomplete] = useState(false);
  
  const [purchasedItemsState, setPurchasedItemsState] = useState({
    matchId: null,
    itemIds: [],
  });
  const [laneOpponentsState, setLaneOpponentsState] = useState({
    matchId: null,
    heroNames: [],
  });
  const [lanePartnerState, setLanePartnerState] = useState({
    matchId: null,
    heroName: null,
  });
  const [itemCategory, setItemCategory] = useState("all"); // "all", "weapon", "vitality", "spirit"

  const { playerProfiles, addPlayerProfile, removePlayerProfile, isPlayerFavorite } =
    useFavorites();

  const currentMatchId = matchData?.matchId ?? null;
  
  const purchasedItems = useMemo(() => (
    purchasedItemsState.matchId === currentMatchId ? purchasedItemsState.itemIds : []
  ), [purchasedItemsState, currentMatchId]);

  const laneOpponents = useMemo(() => (
    laneOpponentsState.matchId === currentMatchId ? laneOpponentsState.heroNames : []
  ), [laneOpponentsState, currentMatchId]);

  const lanePartner = useMemo(() => (
    lanePartnerState.matchId === currentMatchId ? lanePartnerState.heroName : null
  ), [lanePartnerState, currentMatchId]);

  // Keyboard Shortcuts integration
  useEffect(() => {
    const handleKeys = (e) => {
      const isTyping = ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName);
      if (isTyping) return;

      if (e.key.toLowerCase() === "r") {
        e.preventDefault();
        refresh();
        if (!isInGame) {
          fetchActiveMatches();
        }
      }
      if (e.key.toLowerCase() === "m" && isInGame) {
        e.preventDefault();
        setOverlayMode((prev) => !prev);
      }
      if (e.key === "Escape" && spectatingMatchId) {
        e.preventDefault();
        setSpectatingMatchId(null);
        setCoachedHeroId(null);
      }
    };
    window.addEventListener("keydown", handleKeys);
    return () => window.removeEventListener("keydown", handleKeys);
  }, [isInGame, refresh, fetchActiveMatches, spectatingMatchId, setSpectatingMatchId, setCoachedHeroId]);

  // Autocomplete search effect
  useEffect(() => {
    if (!inputSteamId || inputSteamId.trim().length < 2 || /^\d+$/.test(inputSteamId.trim())) {
      return;
    }

    let active = true;
    const query = inputSteamId.trim();

    const timer = setTimeout(async () => {
      setIsSearchingAutocomplete(true);
      try {
        const results = await searchSteamPlayer(query);
        if (!active) return;
        if (Array.isArray(results)) {
          setSuggestedPlayers(results.slice(0, 5));
        } else if (results) {
          setSuggestedPlayers([results]);
        } else {
          setSuggestedPlayers([]);
        }
      } catch (err) {
        console.error("Autocomplete search failed:", err);
      } finally {
        if (active) {
          setIsSearchingAutocomplete(false);
        }
      }
    }, 400);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [inputSteamId]);

  const handleSelectPlayer = async (accountId) => {
    setIsResolving(true);
    setSuggestedPlayers([]);
    try {
      await saveSteamId(String(accountId));
      setIsEditing(false);
    } finally {
      setIsResolving(false);
    }
  };

  const handleShortcutClick = async (accountId) => {
    setIsResolving(true);
    try {
      await saveSteamId(String(accountId));
      setIsEditing(false);
    } finally {
      setIsResolving(false);
    }
  };

  const handleToggleFavoriteProfile = (e, player) => {
    e.stopPropagation();
    const accountId = String(player.account_id || player.steam_account_id);
    if (isPlayerFavorite(accountId)) {
      removePlayerProfile(accountId);
    } else {
      addPlayerProfile(
        accountId,
        player.personaname || player.name || player.persona_name || `Jugador #${accountId}`,
        player.avatarfull || player.avatar || player.avatar_url
      );
    }
  };

  const handleToggleItemPurchased = (itemId) => {
    setPurchasedItemsState((prev) => {
      const itemIds = prev.matchId === currentMatchId ? prev.itemIds : [];
      return {
        matchId: currentMatchId,
        itemIds: itemIds.includes(itemId)
          ? itemIds.filter((id) => id !== itemId)
          : [...itemIds, itemId],
      };
    });
  };

  const handleToggleLaneOpponent = (player) => {
    // Only allow selecting enemy team players as lane opponents
    const isEnemy =
      (player.team === "amber" || player.team === 2 ? "amber" : "sapphire") !==
      matchData?.playerTeam;
    if (!isEnemy) return;

    setLaneOpponentsState((prev) => {
      const heroNames = prev.matchId === currentMatchId ? prev.heroNames : [];
      const heroName = player.heroName;
      if (heroNames.includes(heroName)) {
        return {
          matchId: currentMatchId,
          heroNames: heroNames.filter((name) => name !== heroName),
        };
      }
      return {
        matchId: currentMatchId,
        heroNames: heroNames.length >= 2 ? [heroNames[1], heroName] : [...heroNames, heroName],
      };
    });
  };

  const handleToggleLanePartner = (player) => {
    // Cannot make the coached hero their own lane partner
    if (player.hero_id === matchData?.playerHeroId) return;

    setLanePartnerState((prev) => {
      const partnerHero = prev.matchId === currentMatchId ? prev.heroName : null;
      const nextHero = player.heroName;
      if (partnerHero === nextHero) {
        return {
          matchId: currentMatchId,
          heroName: null,
        };
      }
      return {
        matchId: currentMatchId,
        heroName: nextHero,
      };
    });
  };

  const handleSelectCoachedHero = (player) => {
    setCoachedHeroId(player.hero_id);
    // Clear lane partner when changing target focus
    setLanePartnerState({
      matchId: currentMatchId,
      heroName: null,
    });
  };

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

    const playerHeroId = matchData.playerHeroId;
    const analysis = enemyPlayers.map((enemy) => {
      const enemyName = heroMap[enemy.hero_id]?.name || "Unknown";
      const counterEntry = counterStats.find(
        (c) => (c.hero_id === playerHeroId && c.enemy_hero_id === enemy.hero_id) ||
               (c.hero_id === enemy.hero_id && c.enemy_hero_id === playerHeroId)
      );
      let winRate = 50;
      if (counterEntry && counterEntry.matches > 0) {
        const rawWinRate = (counterEntry.wins / counterEntry.matches) * 100;
        winRate = counterEntry.hero_id === playerHeroId ? rawWinRate : 100 - rawWinRate;
      }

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

  // Phase-based item recommendations with categorized tabs and reactive counter tags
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
      early: ["sprint", "charge", "regen", "boots", "heal", "health", "extra"],
      mid: ["damage", "power", "armor", "points", "bullet", "spirit", "shield"],
      late: ["upgrade", "ultimate", "health", "resist", "leech", "unbreakable"],
    };
    const keywords = phaseKeywords[gamePhase] || [];

    const recommendations = sortedItems
      .slice(0, 24) // Search through more items to find reactive counters
      .map((itemStat) => {
        const item = itemMap[itemStat.item_id];
        if (!item) return null;

        const winRate =
          itemStat.matches > 0 ? ((itemStat.wins / itemStat.matches) * 100).toFixed(1) : "0.0";
        const matchesPhase = keywords.some(
          (kw) =>
            item.name?.toLowerCase().includes(kw) || item.description?.toLowerCase().includes(kw)
        );

        // Reactive tags and boost logic
        let reactiveTag = null;
        let priorityBoost = 0;

        const opponentNames = laneOpponents.map((name) => name.toLowerCase());
        const hasHealThreat = opponentNames.some(
          (name) =>
            name.includes("abrams") ||
            name.includes("kelvin") ||
            name.includes("ivy") ||
            name.includes("geist")
        );
        const hasSpiritThreat = opponentNames.some(
          (name) =>
            name.includes("seven") ||
            name.includes("bebop") ||
            name.includes("geist") ||
            name.includes("infernus")
        );
        const hasMobilityThreat = opponentNames.some(
          (name) =>
            name.includes("haze") ||
            name.includes("wraith") ||
            name.includes("pocket") ||
            name.includes("lash")
        );

        const itemNameLower = item.name?.toLowerCase() || "";
        const itemDescLower = item.description?.toLowerCase() || "";

        if (
          hasHealThreat &&
          (itemNameLower.includes("healbane") ||
            itemDescLower.includes("healing reduction") ||
            itemDescLower.includes("anti-heal"))
        ) {
          reactiveTag = "⚠️ Anti-Curación (vs Abrams/Kelvin)";
          priorityBoost = 15;
        } else if (
          hasSpiritThreat &&
          (itemNameLower.includes("spirit armor") ||
            itemNameLower.includes("spirit resist") ||
            itemNameLower.includes("silencer"))
        ) {
          reactiveTag = "⚠️ Resistencia Espíritu (vs Seven/Bebop)";
          priorityBoost = 12;
        } else if (
          hasMobilityThreat &&
          (itemNameLower.includes("slowing hex") ||
            itemNameLower.includes("knockdown") ||
            itemDescLower.includes("slow"))
        ) {
          reactiveTag = "⚠️ Control de Movilidad (vs Haze/Wraith)";
          priorityBoost = 10;
        }

        return {
          item,
          winRate,
          priority: parseFloat(winRate) + (matchesPhase ? 5 : 0) + priorityBoost,
          matchesPhase,
          reactiveTag,
          category:
            item.class ||
            (itemNameLower.includes("armor") || itemNameLower.includes("health")
              ? "vitality"
              : itemNameLower.includes("spirit") || itemNameLower.includes("magic")
                ? "spirit"
                : "weapon"),
        };
      })
      .filter(Boolean);

    recommendations.sort((a, b) => b.priority - a.priority);

    // Apply category filtering
    let filteredRecs = recommendations;
    if (itemCategory !== "all") {
      filteredRecs = recommendations.filter((rec) => {
        const cl = String(rec.item.class || rec.category).toLowerCase();
        if (itemCategory === "weapon")
          return cl.includes("weapon") || cl.includes("orange") || cl.includes("damage");
        if (itemCategory === "vitality")
          return (
            cl.includes("vitality") ||
            cl.includes("green") ||
            cl.includes("armor") ||
            cl.includes("health")
          );
        if (itemCategory === "spirit")
          return (
            cl.includes("spirit") ||
            cl.includes("purple") ||
            cl.includes("magic") ||
            cl.includes("ability")
          );
        return true;
      });
    }

    return filteredRecs.slice(0, 6);
  }, [playerHero, heroItemStats, items, itemMap, getGamePhase, laneOpponents, itemCategory]);

  // Handle Steam ID submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsResolving(true);
    try {
      await saveSteamId(inputSteamId);
      setIsEditing(false);
    } finally {
      setIsResolving(false);
    }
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
            <div className="autocomplete-container">
              <form onSubmit={handleSubmit} className="steam-id-form">
                <div className="input-wrapper">
                  <SteamIcon />
                  <input
                    type="text"
                    value={inputSteamId}
                    onChange={(e) => {
                      const nextValue = e.target.value;
                      setInputSteamId(nextValue);
                      if (
                        !nextValue ||
                        nextValue.trim().length < 2 ||
                        /^\d+$/.test(nextValue.trim())
                      ) {
                        setSuggestedPlayers([]);
                      }
                    }}
                    placeholder="Steam ID o nombre de usuario"
                    className="steam-id-input"
                  />
                </div>
                <button type="submit" className="btn-save" disabled={isResolving}>
                  <SearchIcon />
                  {isResolving ? "Buscando..." : "Buscar"}
                </button>
              </form>

              {/* Autocomplete Dropdown */}
              {(isSearchingAutocomplete || suggestedPlayers.length > 0) && (
                <div className="autocomplete-dropdown">
                  {isSearchingAutocomplete && (
                    <div className="autocomplete-searching">Buscando jugadores...</div>
                  )}
                  {suggestedPlayers.map((player, idx) => {
                    const accountId = String(player.account_id || player.steam_account_id);
                    const playerName =
                      player.personaname ||
                      player.name ||
                      player.persona_name ||
                      `Jugador #${accountId}`;
                    const avatarUrl = player.avatarfull || player.avatar || player.avatar_url;
                    const isFav = isPlayerFavorite(accountId);

                    return (
                      <div
                        key={idx}
                        className="autocomplete-item"
                        onClick={() => handleSelectPlayer(accountId)}
                      >
                        {avatarUrl && (
                          <img src={avatarUrl} alt="" className="autocomplete-avatar" />
                        )}
                        <span className="autocomplete-name">{playerName}</span>
                        <span className="autocomplete-id">ID: {accountId}</span>
                        <button
                          type="button"
                          className={`autocomplete-star-btn ${isFav ? "is-favorite" : ""}`}
                          onClick={(e) => handleToggleFavoriteProfile(e, player)}
                          title={isFav ? "Eliminar de favoritos" : "Añadir a favoritos"}
                        >
                          {isFav ? "★" : "☆"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="steam-id-display">
              <SteamIcon />
              <span className="steam-id-text">{steamId || "Espectando Partida Pro"}</span>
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

      {/* Shortcuts */}
      {playerProfiles && playerProfiles.length > 0 && (
        <div className="favorite-shortcuts">
          <span className="shortcuts-label">Accesos rápidos:</span>
          <div className="shortcuts-list">
            {playerProfiles.map((profile) => (
              <div
                key={profile.accountId}
                className="shortcut-chip"
                onClick={() => handleShortcutClick(profile.accountId)}
              >
                {profile.avatarUrl && (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.playerName}
                    className="shortcut-avatar"
                  />
                )}
                <span className="shortcut-name">{profile.playerName}</span>
                <button
                  className="shortcut-delete-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    removePlayerProfile(profile.accountId);
                  }}
                  title="Eliminar de favoritos"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Status Messages */}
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
          {/* Spectator Warning Banner */}
          {matchData.isSpectating && (
            <div className="spectator-warning-banner">
              <span>👁️ Estás analizando la partida pro en vivo #{matchData.matchId}.</span>
              <button
                onClick={() => {
                  setSpectatingMatchId(null);
                  setCoachedHeroId(null);
                }}
                className="btn-stop-spectating"
              >
                Salir de Partida Pro
              </button>
            </div>
          )}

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
            {/* Left Column - Your Hero / Coached Hero */}
            <div className="hero-section">
              <h2>
                <SwordIcon /> Héroe Entrenado
              </h2>
              {playerHero ? (
                <div className="hero-card-large">
                  <img
                    src={getHeroImageUrl(playerHero)}
                    alt={playerHero.name}
                    className="hero-image-large animate-glow"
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
                    {teamCompositions.amber.map((player, idx) => {
                      const isEnemy = matchData.playerTeam !== "amber";
                      const isSelectedOpponent = laneOpponents.includes(player.heroName);
                      const isCurrentCoached = player.hero_id === matchData.playerHeroId;
                      const isLanePartner = lanePartner === player.heroName;

                      return (
                        <div
                          key={idx}
                          className={`team-player ${isCurrentCoached ? "is-coached-active" : ""} ${isEnemy ? "enemy-lane-target" : "ally-lane-partner"} ${isSelectedOpponent ? "is-lane-opponent" : ""} ${isLanePartner ? "is-lane-partner" : ""}`}
                          onClick={
                            isEnemy
                              ? () => handleToggleLaneOpponent(player)
                              : () => handleToggleLanePartner(player)
                          }
                          title={
                            isEnemy
                              ? "Haz clic para marcar como rival de línea"
                              : "Haz clic para marcar/desmarcar como compañero de línea"
                          }
                        >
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

                          {isCurrentCoached && (
                            <span className="coached-crown-badge" title="Héroe Entrenado Activo">
                              👑 Entrenando
                            </span>
                          )}
                          {isLanePartner && (
                            <span className="partner-badge-handshake" title="Compañero de Línea 🤝">
                              🤝 Dúo
                            </span>
                          )}

                          {/* Coach this player trigger */}
                          {!isCurrentCoached && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSelectCoachedHero(player);
                              }}
                              className="btn-coach-this-hero"
                              title="Hacer clic para entrenar a este héroe"
                            >
                              👑
                            </button>
                          )}

                          {isEnemy && isSelectedOpponent && <span className="rival-badge">⚔️ Rival</span>}
                        </div>
                      );
                    })}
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
                    {teamCompositions.sapphire.map((player, idx) => {
                      const isEnemy = matchData.playerTeam !== "sapphire";
                      const isSelectedOpponent = laneOpponents.includes(player.heroName);
                      const isCurrentCoached = player.hero_id === matchData.playerHeroId;
                      const isLanePartner = lanePartner === player.heroName;

                      return (
                        <div
                          key={idx}
                          className={`team-player ${isCurrentCoached ? "is-coached-active" : ""} ${isEnemy ? "enemy-lane-target" : "ally-lane-partner"} ${isSelectedOpponent ? "is-lane-opponent" : ""} ${isLanePartner ? "is-lane-partner" : ""}`}
                          onClick={
                            isEnemy
                              ? () => handleToggleLaneOpponent(player)
                              : () => handleToggleLanePartner(player)
                          }
                          title={
                            isEnemy
                              ? "Haz clic para marcar como rival de línea"
                              : "Haz clic para marcar/desmarcar como compañero de línea"
                          }
                        >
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

                          {isCurrentCoached && (
                            <span className="coached-crown-badge" title="Héroe Entrenado Activo">
                              👑 Entrenando
                            </span>
                          )}
                          {isLanePartner && (
                            <span className="partner-badge-handshake" title="Compañero de Línea 🤝">
                              🤝 Dúo
                            </span>
                          )}

                          {/* Coach this player trigger */}
                          {!isCurrentCoached && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSelectCoachedHero(player);
                              }}
                              className="btn-coach-this-hero"
                              title="Hacer clic para entrenar a este héroe"
                            >
                              👑
                            </button>
                          )}

                          {isEnemy && isSelectedOpponent && <span className="rival-badge">⚔️ Rival</span>}
                        </div>
                      );
                    })}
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

              {/* Lane Coach Panel */}
              <div className="lane-coach-section">
                <h3>
                  <SwordIcon /> Entrenador de Línea
                </h3>

                {/* Duo partner synergy advice */}
                {lanePartner && (
                  <div className="lane-partner-duo-tip-card">
                    <div className="lane-tip-header">
                      <span className="lane-tip-vs">
                        🤝 Sinergia Dúo: {playerHero?.name} + {lanePartner}
                      </span>
                    </div>
                    <p className="lane-tip-text">{getDuoSynergyTips(playerHero?.name, lanePartner)}</p>
                  </div>
                )}

                {laneOpponents.length > 0 ? (
                  <div className="lane-opponents-tips">
                    {laneOpponents.map((opponentName) => {
                      const tip = getLaneMatchupTips(playerHero?.name, opponentName);
                      return (
                        <div key={opponentName} className="lane-tip-card">
                          <div className="lane-tip-header">
                            <span className="lane-tip-vs">
                              {lanePartner
                                ? `${playerHero?.name} & ${lanePartner}`
                                : `Tú (${playerHero?.name})`}{" "}
                              vs {opponentName}
                            </span>
                          </div>
                          <p className="lane-tip-text">{tip}</p>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  !lanePartner && (
                    <div className="lane-coach-placeholder">
                      <p>
                        💡 ¿Quién es tu rival en línea? Haz clic en los retratos de los héroes enemigos
                        arriba para seleccionarlos y recibir consejos tácticos en español.
                      </p>
                      <p className="sub-placeholder-tip">
                        🤝 ¿Haces línea con un compañero? Haz clic en su retrato aliado arriba para
                        analizar vuestra sinergia dúo.
                      </p>
                    </div>
                  )
                )}
              </div>
            </div>

            {/* Right Column - Analysis & Recommendations */}
            <div className="recommendations-section">
              {/* Win Prediction */}
              {matchData?.players && heroMap && prediction && (
                <WinPrediction
                  prediction={prediction}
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
                      {bestAbilityOrder.order?.map((ability, idx) => (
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

              {/* Item category filter tabs */}
              <div className="item-recommendations-filter-tabs">
                {[
                  { id: "all", label: "Todos" },
                  { id: "weapon", label: "Arma ⚔️" },
                  { id: "vitality", label: "Vitalidad 🛡️" },
                  { id: "spirit", label: "Espíritu ⚡" },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setItemCategory(tab.id)}
                    className={`item-filter-tab ${itemCategory === tab.id ? "active" : ""}`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {itemRecommendations.length > 0 ? (
                <div className="items-recommendations">
                  {itemRecommendations.map((rec, idx) => {
                    const isPurchased = purchasedItems.includes(rec.item.id);
                    return (
                      <div
                        key={idx}
                        className={`item-recommendation ${rec.matchesPhase ? "phase-match" : ""} ${isPurchased ? "is-purchased" : ""}`}
                        onClick={() => handleToggleItemPurchased(rec.item.id)}
                        title="Haz clic para marcar como comprado / no comprado"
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
                          {!isPurchased && <span className="win-rate-badge">{rec.winRate}% WR</span>}
                          {isPurchased && <div className="purchased-check-overlay">✓</div>}
                        </div>
                        <div className="item-details">
                          <span className={`item-name ${isPurchased ? "line-through" : ""}`}>
                            {rec.item.name}
                          </span>
                          {rec.reactiveTag && !isPurchased && (
                            <span className="reactive-counter-tag">{rec.reactiveTag}</span>
                          )}
                          {rec.matchesPhase && !rec.reactiveTag && !isPurchased && (
                            <span className="phase-tag">Recomendado para esta fase</span>
                          )}
                          {isPurchased && <span className="purchased-tag">Comprado</span>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="no-recommendations">
                  <p>No hay datos suficientes para recomendaciones específicas en esta categoría.</p>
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
                      <li>Comienza a agruparse con tu equipo</li>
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

      {/* Onboarding, Configuration and Recent Matches when not in-game */}
      {!isInGame && (
        <div className="idle-container">
          {/* Status or Config Prompt */}
          {!steamId ? (
            !isEditing && (
              <div className="empty-state">
                <ActivityIcon className="empty-icon" />
                <h2>Configura tu perfil de Steam</h2>
                <p>
                  Introduce tu Steam ID o tu nombre de usuario de Steam para detectar
                  automáticamente tus partidas en vivo.
                </p>
                <button onClick={() => setIsEditing(true)} className="btn-primary">
                  Configurar Steam ID
                </button>
              </div>
            )
          ) : (
            gameState === "idle" && (
              <div className="status-card idle">
                <ClockIcon />
                <div>
                  <h3>No se detectó tu partida activa</h3>
                  <p>Inicia una partida de Deadlock o selecciona una partida activa de pro a continuación para analizarla en vivo.</p>
                </div>
              </div>
            )
          )}

          {/* Active Pro Matches Section */}
          <div className="active-pro-matches-section glass-card">
            <div className="section-header-row">
              <h3>🏆 Partidas Pro en Vivo Activas en Servidor</h3>
              <button
                onClick={fetchActiveMatches}
                className="btn-refresh-active"
                disabled={loadingActiveMatches}
              >
                {loadingActiveMatches ? "Cargando..." : "🔄 Actualizar Lista"}
              </button>
            </div>
            
            {loadingActiveMatches && activeMatches.length === 0 ? (
              <div className="loading-active-matches">
                <div className="spinner" />
                <p>Cargando partidas activas de alto nivel...</p>
              </div>
            ) : activeMatches.length > 0 ? (
              <div className="active-matches-list">
                {activeMatches.slice(0, 4).map((match, idx) => {
                  const players = Array.isArray(match.players) ? match.players : [];
                  const avgMmr = match.average_mmr || match.mmr || "Pro";
                  
                  const teamAmber = players.filter((p) => p.team === 2 || p.team === "amber" || p.team_id === 2);
                  const teamSapphire = players.filter((p) => p.team === 3 || p.team === "sapphire" || p.team_id === 3);

                  return (
                    <div key={idx} className="active-match-card-modern">
                      <div className="card-header">
                        <span className="match-id-badge">ID: #{match.match_id}</span>
                        <span className="mmr-badge">🏆 MMR Promedio: {avgMmr}</span>
                      </div>
                      
                      <div className="card-teams-grid">
                        <div className="team-preview-col amber">
                          <span className="team-label">Ámbar</span>
                          <div className="avatars-row">
                            {teamAmber.slice(0, 6).map((p, pIdx) => {
                              const hero = heroMap?.[p.hero_id];
                              return hero ? (
                                <img 
                                  key={pIdx} 
                                  src={getHeroImageUrl(hero)} 
                                  alt={hero.name} 
                                  title={`${p.player_name || 'Jugador'} (${hero.name})`}
                                  className="mini-hero-avatar"
                                  onError={(e) => { e.target.style.display = 'none'; }}
                                />
                              ) : null;
                            })}
                          </div>
                        </div>
                        
                        <div className="vs-label">VS</div>
                        
                        <div className="team-preview-col sapphire">
                          <span className="team-label">Zafiro</span>
                          <div className="avatars-row">
                            {teamSapphire.slice(0, 6).map((p, pIdx) => {
                              const hero = heroMap?.[p.hero_id];
                              return hero ? (
                                <img 
                                  key={pIdx} 
                                  src={getHeroImageUrl(hero)} 
                                  alt={hero.name} 
                                  title={`${p.player_name || 'Jugador'} (${hero.name})`}
                                  className="mini-hero-avatar"
                                  onError={(e) => { e.target.style.display = 'none'; }}
                                />
                              ) : null;
                            })}
                          </div>
                        </div>
                      </div>

                      <div className="card-actions">
                        <button 
                          onClick={() => {
                            setSpectatingMatchId(match.match_id);
                            if (players[0]) {
                              setCoachedHeroId(players[0].hero_id);
                            }
                          }}
                          className="btn-spectate-action animate-pulse"
                        >
                          👁️ Espectar & Analizar en Vivo
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="no-active">No se encontraron partidas pro en vivo actualmente. ¡Actualiza para buscar de nuevo!</p>
            )}
          </div>

          {/* Onboarding Guide */}
          <div className="onboarding-guide-card">
            <div className="onboarding-header">
              <h2>🚀 Guía de Inicio Rápido: Juego en Directo</h2>
              <p>Aprende a exprimir al máximo tu asistente de Deadlock en tiempo real.</p>
            </div>
            <div className="onboarding-steps">
              <div className="onboarding-step">
                <div className="step-number">1</div>
                <div className="step-content">
                  <h4>Configura tu cuenta o Especta</h4>
                  <p>Introduce tu Steam ID para tu partida propia, o simplemente haz clic en "Espectar" en cualquier partida pro activa arriba para analizarla.</p>
                </div>
              </div>
              <div className="onboarding-step">
                <div className="step-number">2</div>
                <div className="step-content">
                  <h4>Entrena a cualquier Héroe</h4>
                  <p>Haz clic en el botón de la corona 👑 en el retrato de cualquier jugador para redirigir los consejos y la tienda a ese héroe.</p>
                </div>
              </div>
              <div className="onboarding-step">
                <div className="step-number">3</div>
                <div className="step-content">
                  <h4>Compañeros de Línea y Counters</h4>
                  <p>Marca un compañero de equipo como dúo para sinergias 🤝, o un rival de línea para recibir etiquetas reactivas de counter en la tienda de ítems.</p>
                </div>
              </div>
              <div className="onboarding-step">
                <div className="step-number">4</div>
                <div className="step-content">
                  <h4>Checklist e items categorizados</h4>
                  <p>Filtra por categorías ⚔️ 🛡️ ⚡ e interactúa con los ítems comprados. Usa `R` para actualizar y `M` para el overlay compacto.</p>
                </div>
              </div>
            </div>
          </div>

          {/* Recent Matches */}
          <div className="recent-matches">
            <h3>Historial de Partidas Coachadas</h3>
            {getRecentMatches().length > 0 ? (
              <div className="recent-matches-list">
                {getRecentMatches().map((match, idx) => {
                  const hero = heroMap?.[match.heroId];
                  return (
                    <div key={idx} className="recent-match-card">
                      <div className="recent-match-left">
                        {hero && (
                          <img
                            src={getHeroImageUrl(hero)}
                            alt={hero.name}
                            className="recent-match-hero-avatar"
                            onError={(e) => {
                              e.target.style.display = "none";
                            }}
                          />
                        )}
                        <div>
                          <span className="recent-match-hero">
                            {hero ? hero.name : "Héroe Desconocido"}
                          </span>
                          <span className="recent-match-id">Partida #{match.matchId}</span>
                        </div>
                      </div>
                      <div className="recent-match-right">
                        <span className="recent-match-time">
                          {new Date(match.timestamp).toLocaleDateString()}
                        </span>
                        <span className="recent-match-duration">
                          {match.duration ? `${Math.floor(match.duration / 60)} min` : "En curso"}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="no-recent">Aún no tienes partidas registradas.</p>
            )}
          </div>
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
          purchasedItems={purchasedItems}
          prediction={prediction}
          onExpand={() => setOverlayMode(false)}
          onClose={() => setOverlayMode(false)}
        />
      )}
    </div>
  );
}
