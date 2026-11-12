import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useData } from "../context/DataContext";
import { useFavorites } from "../hooks/useFavorites";
import { useLiveGame } from "../hooks/useLiveGame";
import { PageLoader } from "../components/common/LoadingSkeleton";
import Breadcrumb from "../components/common/Breadcrumb";
import IdleLiveHub from "../components/livegame/IdleLiveHub";
import LiveGameHeader from "../components/livegame/LiveGameHeader";
import LiveGameOverlay from "../components/livegame/LiveGameOverlay";
import LiveMatchCoach from "../components/livegame/LiveMatchCoach";
import ToastNotifications from "../components/livegame/ToastNotifications";
import { buildLiveGameCoachModel, buildMatchRecap } from "../utils/liveGameCoach";
import { readStorageJSON, writeStorageJSON } from "../utils/shared";
import { useI18n } from "../i18n/I18nProvider";
import "./LiveGame.css";

const LIVE_COACH_SESSION_KEY = "deadlockcoach_live_coach_session";
const LAST_RECAP_KEY = "deadlockcoach_last_coach_recap";

const LIVE_SESSION_MAX_AGE_MS = 4 * 60 * 60 * 1000; // 4 hours

function readLiveCoachSession() {
  const raw = readStorageJSON(LIVE_COACH_SESSION_KEY, null);
  if (!raw || typeof raw !== "object") return null;
  if (
    Number.isFinite(raw.updatedAt) &&
    Date.now() - Number(raw.updatedAt) > LIVE_SESSION_MAX_AGE_MS
  ) {
    writeStorageJSON(LIVE_COACH_SESSION_KEY, null);
    return null;
  }
  return {
    matchId: raw.matchId ?? null,
    purchasedItemIds: Array.isArray(raw.purchasedItemIds) ? raw.purchasedItemIds : [],
    laneOpponentNames: Array.isArray(raw.laneOpponentNames) ? raw.laneOpponentNames : [],
    lanePartnerName: raw.lanePartnerName ?? null,
    itemCategory: typeof raw.itemCategory === "string" ? raw.itemCategory : "all",
    overlayMode: raw.overlayMode === true,
  };
}

export default function LiveGame() {
  const { t } = useI18n();
  const [searchParams] = useSearchParams();
  const matchFromUrl = searchParams.get("match");
  const {
    steamId,
    saveSteamId,
    gameState,
    matchData,
    error,
    lastUpdated,
    refresh,
    getElapsedTime,
    isInGame,
    isSearching,
    counterStats,
    abilityOrderStats,
    heroItemStats,
    notifications,
    addNotification,
    dismissNotification,
    getRecentMatches,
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

  useEffect(() => {
    if (matchFromUrl && /^\d+$/.test(matchFromUrl)) {
      setSpectatingMatchId(matchFromUrl);
    }
  }, [matchFromUrl, setSpectatingMatchId]);

  const savedSession = useMemo(() => readLiveCoachSession(), []);

  const [isEditing, setIsEditing] = useState(!steamId);
  const [isResolving, setIsResolving] = useState(false);
  const [overlayMode, setOverlayMode] = useState(() => savedSession?.overlayMode === true);
  const [itemCategory, setItemCategory] = useState(() => savedSession?.itemCategory || "all");
  const [purchasedItemsState, setPurchasedItemsState] = useState(() => ({
    matchId: savedSession?.matchId ?? null,
    itemIds: savedSession?.purchasedItemIds ?? [],
  }));
  const [laneOpponentsState, setLaneOpponentsState] = useState(() => ({
    matchId: savedSession?.matchId ?? null,
    heroNames: savedSession?.laneOpponentNames ?? [],
  }));
  const [lanePartnerState, setLanePartnerState] = useState(() => ({
    matchId: savedSession?.matchId ?? null,
    heroName: savedSession?.lanePartnerName ?? null,
  }));
  const [laneTouchedState, setLaneTouchedState] = useState(() => ({
    matchId: savedSession?.matchId ?? null,
    touched:
      Boolean(savedSession?.lanePartnerName) || (savedSession?.laneOpponentNames?.length ?? 0) > 0,
  }));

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
  const laneTouched =
    laneTouchedState.matchId === currentMatchId ? laneTouchedState.touched : false;
  const lastPriorityRef = useRef(null);

  // Persist coach checklist / lane marks for the current match across reloads
  useEffect(() => {
    if (!currentMatchId) return;
    writeStorageJSON(LIVE_COACH_SESSION_KEY, {
      matchId: currentMatchId,
      purchasedItemIds: purchasedItems,
      laneOpponentNames: laneOpponents,
      lanePartnerName: lanePartner,
      itemCategory,
      overlayMode,
      updatedAt: Date.now(),
    });
  }, [currentMatchId, purchasedItems, laneOpponents, lanePartner, itemCategory, overlayMode]);

  // Drop persisted coach session when the match ends (no React state writes here)
  useEffect(() => {
    if (gameState === "game_ended") {
      writeStorageJSON(LIVE_COACH_SESSION_KEY, null);
    }
  }, [gameState]);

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
        preferInferredLane: !laneTouched,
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
      laneTouched,
    ]
  );

  useEffect(() => {
    if (!isInGame || !model.hasMatch) {
      lastPriorityRef.current = null;
      return;
    }
    const title = model.priorityAction?.title;
    if (!title) return;
    if (lastPriorityRef.current === null) {
      lastPriorityRef.current = title;
      return;
    }
    if (lastPriorityRef.current === title) return;
    lastPriorityRef.current = title;
    addNotification({
      type:
        model.priorityAction.tone === "danger"
          ? "warning"
          : model.priorityAction.tone === "advantage"
            ? "success"
            : "info",
      title: t("live.newAdvice"),
      message: title,
    });
  }, [addNotification, isInGame, model.hasMatch, model.priorityAction, t]);

  useEffect(() => {
    if (!model.hasMatch || !matchData?.matchId) return;
    writeStorageJSON(LAST_RECAP_KEY, buildMatchRecap(model, matchData));
  }, [matchData, model]);

  useEffect(() => {
    const handleKeys = (event) => {
      const isTyping = ["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName);
      if (isTyping) return;
      // Never swallow browser/system shortcuts (Cmd+R, Ctrl+R, Cmd+M, etc.)
      if (event.metaKey || event.ctrlKey || event.altKey) return;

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
      const saved = await saveSteamId(String(value || ""));
      if (saved) setIsEditing(false);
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
    setLaneTouchedState({ matchId: currentMatchId, touched: true });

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
    setLaneTouchedState({ matchId: currentMatchId, touched: true });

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
    setLaneTouchedState({ matchId: currentMatchId, touched: false });
    setLanePartnerState({ matchId: currentMatchId, heroName: null });
    setLaneOpponentsState({ matchId: currentMatchId, heroNames: [] });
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

  // Soft loading: only block when core roster data is still empty
  const hasCoreData =
    (heroMap && Object.keys(heroMap).length > 0) || (itemMap && Object.keys(itemMap).length > 0);
  if ((heroesLoading || itemsLoading) && !hasCoreData) return <PageLoader />;

  return (
    <div className="live-game-page live-game-v2">
      <Breadcrumb items={[{ label: t("nav.liveGame") }]} />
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
        <div hidden={overlayMode} aria-hidden={overlayMode || undefined}>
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
        </div>
      ) : (
        <IdleLiveHub
          steamId={steamId}
          isEditing={isEditing}
          isResolving={isResolving}
          playerProfiles={playerProfiles}
          activeMatches={activeMatches}
          loadingActiveMatches={loadingActiveMatches}
          heroMap={heroMap}
          recentMatches={getRecentMatches()}
          lastRecap={
            model.hasMatch && matchData
              ? buildMatchRecap(model, matchData)
              : readStorageJSON(LAST_RECAP_KEY, null)
          }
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
          priorityAction={model.priorityAction}
          nextObjective={model.nextObjective}
          focusTargets={model.focusTargets}
          onExpand={() => setOverlayMode(false)}
          onClose={() => setOverlayMode(false)}
        />
      )}
    </div>
  );
}
