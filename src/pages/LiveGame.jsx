import { useEffect, useMemo, useState } from "react";
import { useData } from "../context/DataContext";
import { useFavorites } from "../hooks/useFavorites";
import { useLiveGame } from "../hooks/useLiveGame";
import { PageLoader } from "../components/common/LoadingSkeleton";
import IdleLiveHub from "../components/livegame/IdleLiveHub";
import LiveGameHeader from "../components/livegame/LiveGameHeader";
import LiveGameOverlay from "../components/livegame/LiveGameOverlay";
import LiveMatchCoach from "../components/livegame/LiveMatchCoach";
import ToastNotifications from "../components/livegame/ToastNotifications";
import { buildLiveGameCoachModel } from "../utils/liveGameCoach";
import "./LiveGame.css";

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
    spectatingMatchId,
    setSpectatingMatchId,
    setCoachedHeroId,
    activeMatches,
    loadingActiveMatches,
    fetchActiveMatches,
  } = useLiveGame();

  const { heroMap, heroStats, itemMap, heroesLoading, itemsLoading } = useData();
  const {
    playerProfiles,
    addPlayerProfile,
    removePlayerProfile,
    isPlayerFavorite,
  } = useFavorites();

  const [isEditing, setIsEditing] = useState(!steamId);
  const [isResolving, setIsResolving] = useState(false);
  const [overlayMode, setOverlayMode] = useState(false);
  const [itemCategory, setItemCategory] = useState("all");
  const [purchasedItemsState, setPurchasedItemsState] = useState({ matchId: null, itemIds: [] });
  const [laneOpponentsState, setLaneOpponentsState] = useState({ matchId: null, heroNames: [] });
  const [lanePartnerState, setLanePartnerState] = useState({ matchId: null, heroName: null });

  const currentMatchId = matchData?.matchId ?? null;
  const purchasedItems = useMemo(
    () => (purchasedItemsState.matchId === currentMatchId ? purchasedItemsState.itemIds : []),
    [currentMatchId, purchasedItemsState]
  );
  const laneOpponents = useMemo(
    () => (laneOpponentsState.matchId === currentMatchId ? laneOpponentsState.heroNames : []),
    [currentMatchId, laneOpponentsState]
  );
  const lanePartner = useMemo(
    () => (lanePartnerState.matchId === currentMatchId ? lanePartnerState.heroName : null),
    [currentMatchId, lanePartnerState]
  );

  const model = useMemo(
    () =>
      buildLiveGameCoachModel({
        matchData,
        heroMap,
        heroStats,
        itemMap,
        counterStats,
        abilityOrderStats,
        heroItemStats,
        purchasedItems,
        laneOpponents,
        lanePartner,
        itemCategory,
        phase: getGamePhase(),
      }),
    [
      matchData,
      heroMap,
      heroStats,
      itemMap,
      counterStats,
      abilityOrderStats,
      heroItemStats,
      purchasedItems,
      laneOpponents,
      lanePartner,
      itemCategory,
      getGamePhase,
    ]
  );

  useEffect(() => {
    const handleKeys = (event) => {
      const isTyping = ["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName);
      if (isTyping) return;

      if (event.key.toLowerCase() === "r") {
        event.preventDefault();
        refresh();
        if (!isInGame) fetchActiveMatches();
      }
      if (event.key.toLowerCase() === "m" && isInGame) {
        event.preventDefault();
        setOverlayMode((value) => !value);
      }
      if (event.key === "Escape" && spectatingMatchId) {
        event.preventDefault();
        setSpectatingMatchId(null);
        setCoachedHeroId(null);
      }
    };

    window.addEventListener("keydown", handleKeys);
    return () => window.removeEventListener("keydown", handleKeys);
  }, [
    fetchActiveMatches,
    isInGame,
    refresh,
    setCoachedHeroId,
    setSpectatingMatchId,
    spectatingMatchId,
  ]);

  const handleSubmitSteamId = async (value) => {
    setIsResolving(true);
    try {
      await saveSteamId(String(value || ""));
      setIsEditing(false);
    } finally {
      setIsResolving(false);
    }
  };

  const handleToggleFavoriteProfile = (event, player) => {
    event.stopPropagation();
    const accountId = String(player.account_id || player.steam_account_id);
    if (isPlayerFavorite(accountId)) {
      removePlayerProfile(accountId);
      return;
    }

    addPlayerProfile(
      accountId,
      player.personaname || player.name || player.persona_name || `Jugador #${accountId}`,
      player.avatarfull || player.avatar || player.avatar_url
    );
  };

  const handleTogglePurchased = (itemId) => {
    setPurchasedItemsState((previous) => {
      const itemIds = previous.matchId === currentMatchId ? previous.itemIds : [];
      return {
        matchId: currentMatchId,
        itemIds: itemIds.includes(itemId)
          ? itemIds.filter((id) => id !== itemId)
          : [...itemIds, itemId],
      };
    });
  };

  const handleToggleLaneOpponent = (player) => {
    if (!player.isEnemy) return;

    setLaneOpponentsState((previous) => {
      const heroNames = previous.matchId === currentMatchId ? previous.heroNames : [];
      if (heroNames.includes(player.heroName)) {
        return {
          matchId: currentMatchId,
          heroNames: heroNames.filter((name) => name !== player.heroName),
        };
      }
      return {
        matchId: currentMatchId,
        heroNames:
          heroNames.length >= 2 ? [heroNames[1], player.heroName] : [...heroNames, player.heroName],
      };
    });
  };

  const handleToggleLanePartner = (player) => {
    if (player.isEnemy || player.hero_id === matchData?.playerHeroId) return;

    setLanePartnerState((previous) => {
      const partner = previous.matchId === currentMatchId ? previous.heroName : null;
      return {
        matchId: currentMatchId,
        heroName: partner === player.heroName ? null : player.heroName,
      };
    });
  };

  const handleSelectCoachedHero = (player) => {
    setCoachedHeroId(player.hero_id);
    setLanePartnerState({ matchId: currentMatchId, heroName: null });
  };

  const handleSpectateMatch = (match) => {
    setSpectatingMatchId(match.match_id);
    const firstPlayer = Array.isArray(match.players) ? match.players[0] : null;
    if (firstPlayer?.hero_id) setCoachedHeroId(firstPlayer.hero_id);
  };

  const handleStopSpectating = () => {
    setSpectatingMatchId(null);
    setCoachedHeroId(null);
  };

  if (heroesLoading || itemsLoading) return <PageLoader />;

  return (
    <div className="live-game-page live-game-v2">
      <LiveGameHeader
        gameState={gameState}
        playerHero={model.playerHero}
        phase={model.phase}
        elapsedTime={getElapsedTime()}
        lastUpdated={lastUpdated}
        isInGame={isInGame}
        isSearching={isSearching}
        isSpectating={!!spectatingMatchId}
        audioEnabled={audioEnabled}
        onRefresh={() => {
          refresh();
          if (!isInGame) fetchActiveMatches();
        }}
        onToggleAudio={toggleAudio}
        onCompact={() => setOverlayMode(true)}
      />

      {error && <div className="live-error-banner">{error}</div>}

      {isInGame && matchData ? (
        <LiveMatchCoach
          model={model}
          matchData={matchData}
          itemCategory={itemCategory}
          onChangeItemCategory={setItemCategory}
          onTogglePurchased={handleTogglePurchased}
          onToggleLaneOpponent={handleToggleLaneOpponent}
          onToggleLanePartner={handleToggleLanePartner}
          onSelectCoachedHero={handleSelectCoachedHero}
          onStopSpectating={handleStopSpectating}
        />
      ) : (
        <IdleLiveHub
          steamId={steamId}
          isEditing={isEditing}
          isResolving={isResolving}
          playerProfiles={playerProfiles}
          activeMatches={activeMatches}
          loadingActiveMatches={loadingActiveMatches}
          heroMap={heroMap}
          onEdit={() => setIsEditing(true)}
          onCancel={() => setIsEditing(false)}
          onSubmitSteamId={handleSubmitSteamId}
          onSelectFavorite={handleSubmitSteamId}
          onToggleFavoriteProfile={handleToggleFavoriteProfile}
          isPlayerFavorite={isPlayerFavorite}
          onRefreshActiveMatches={fetchActiveMatches}
          onSpectateMatch={handleSpectateMatch}
        />
      )}

      <ToastNotifications notifications={notifications} onDismiss={dismissNotification} />

      {overlayMode && isInGame && matchData && (
        <LiveGameOverlay
          matchData={matchData}
          playerHero={model.playerHero}
          itemRecommendations={model.itemRecommendations}
          counterAnalysis={model.counterAnalysis}
          getElapsedTime={getElapsedTime}
          getGamePhase={() => model.phase}
          purchasedItems={model.purchasedItems}
          prediction={model.prediction}
          onExpand={() => setOverlayMode(false)}
          onClose={() => setOverlayMode(false)}
        />
      )}
    </div>
  );
}
