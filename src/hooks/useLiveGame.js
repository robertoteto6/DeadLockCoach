/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useEffect, useCallback, useRef } from 'react';
import {
  getHeroCounterStats,
  getAbilityOrderStats,
  getItemStats,
  getMatchMetadata,
  searchSteamPlayer,
  getActiveMatches,
} from '../api/deadlockApi';
import { t } from '../i18n';
import { useAudioAlerts } from '../utils/audioAlerts';
import {
  getGamePhaseFromElapsed,
  normalizeTeam,
  phaseLabel,
  readStorage,
  readStorageJSON,
  writeStorage,
  writeStorageJSON,
} from '../utils/shared';
import { enrichLivePlayer, mergeLivePlayers } from '../utils/liveGameCoach';

const POLLING_INTERVAL_FAST = 5000;
const POLLING_INTERVAL_SLOW = 15000;
const POLLING_INTERVAL_IDLE = 20000;
const POLLING_INTERVAL_HIDDEN = 60000;
const ACTIVE_MATCHES_INTERVAL = 30000;
const ACTIVE_MATCHES_INTERVAL_HIDDEN = 90000;
const EARLY_GAME_THRESHOLD = 120;
const METADATA_REFRESH_MS = 45000;
const EMPTY_POLLS_BEFORE_END = 2;

function isDocumentHidden() {
  return typeof document !== "undefined" && document.hidden === true;
}

function getMatchPollDelay({ result, matchData, gameState }) {
  if (result?.retryAfterMs) return result.retryAfterMs;
  if (isDocumentHidden()) return POLLING_INTERVAL_HIDDEN;

  const inGame = gameState === "in_game" || Boolean(matchData);
  if (!inGame) return POLLING_INTERVAL_IDLE;

  const startTime = Number(matchData?.startTime) || 0;
  const elapsed = startTime
    ? Math.max(0, Math.floor(Date.now() / 1000 - startTime))
    : Number(matchData?.duration) || 0;
  return elapsed < EARLY_GAME_THRESHOLD ? POLLING_INTERVAL_FAST : POLLING_INTERVAL_SLOW;
}
const STEAM_ID_KEY = 'deadlockcoach_steam_id';
const RESOLVED_STEAM_ID_KEY = 'deadlockcoach_resolved_steam_id';
const LAST_MATCH_KEY = 'deadlockcoach_last_match';

const isAbortError = (err) => err?.name === 'AbortError' || err?.kind === 'abort';

const normalizeMatchHistory = (value) => (
  Array.isArray(value)
    ? value
      .filter((entry) => entry && entry.matchId !== undefined)
      .map((entry) => ({
        matchId: entry.matchId,
        startTime: entry.startTime || null,
        duration: Number(entry.duration ?? entry.duration_s ?? entry.duration_seconds) || 0,
        heroId: entry.heroId,
        timestamp: Number.isFinite(entry.timestamp) ? entry.timestamp : Date.now(),
      }))
      .slice(0, 10)
    : []
);

const normalizeMatchId = (match) => match?.match_id ?? match?.matchId ?? null;
const normalizeStartTime = (match) => match?.start_time ?? match?.startTime ?? null;
const normalizeDuration = (match) =>
  Number(match?.duration_s ?? match?.duration_seconds ?? match?.duration) || 0;
const normalizeEndTime = (match) => match?.end_time ?? match?.endTime ?? null;
const normalizeOutcome = (match) => match?.match_outcome ?? match?.outcome ?? null;
const isNumericId = (value) => /^\d+$/.test(String(value || '').trim());
const normalizeNumericAccountId = (value) => {
  try {
    const numeric = BigInt(String(value).trim());
    if (numeric <= 0n) return null;
    const accountId = numeric > 0xffffffffn ? numeric & 0xffffffffn : numeric;
    return accountId > 0n && accountId <= 0xffffffffn ? accountId.toString() : null;
  } catch {
    return null;
  }
};
const unwrapMatchMetadata = (value) => value?.match_info ?? value?.matchInfo ?? value;
const asMatchArray = (value) =>
  Array.isArray(value) ? value : Array.isArray(value?.matches) ? value.matches : [];
const getLocalPlayer = (players, resolvedId) => players?.find((player) => String(player.account_id) === String(resolvedId) || String(player.steam_id) === String(resolvedId)) || null;

/**
 * Hook para detectar y monitorear partidas en vivo de Deadlock
 * Usa Steam ID para consultar partidas activas periódicamente o permite espectar partidas pro activas
 */
export function useLiveGame() {
  const [steamId, setSteamId] = useState(() => readStorage(STEAM_ID_KEY));
  const [resolvedSteamId, setResolvedSteamId] = useState(() => readStorage(RESOLVED_STEAM_ID_KEY));
  const [gameState, setGameState] = useState('idle'); // 'idle', 'searching', 'in_game', 'game_ended', 'error'
  const [matchData, setMatchData] = useState(null);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [counterStats, setCounterStats] = useState(null);
  const [abilityOrderStats, setAbilityOrderStats] = useState(null);
  const [heroItemStats, setHeroItemStats] = useState(null);
  const [notifications, setNotifications] = useState([]);

  // Nuevos estados para modo espectador e interactividad pro
  const [spectatingMatchId, setSpectatingMatchId] = useState(null);
  const [coachedHeroId, setCoachedHeroId] = useState(null);
  const [activeMatches, setActiveMatches] = useState([]);
  const [loadingActiveMatches, setLoadingActiveMatches] = useState(false);

  const abortRef = useRef(null);
  const activeMatchesAbortRef = useRef(null);
  const steamResolutionAbortRef = useRef(null);
  const steamResolutionIdRef = useRef(0);
  const notificationTimersRef = useRef([]);
  const previousPhaseRef = useRef(null);
  const previousGameStateRef = useRef('idle');
  const activeMatchesRef = useRef(activeMatches);
  const activeMatchesLoadedRef = useRef(false);
  const matchDataRef = useRef(matchData);
  const gameStateRef = useRef(gameState);
  const resolvedSteamIdRef = useRef(resolvedSteamId);
  const lastAnalyzedHeroRef = useRef(null);
  const lastMetadataFetchRef = useRef(0);
  const gameEndTimeoutRef = useRef(null);
  const emptyPollsRef = useRef(0);
  const metadataWarningRef = useRef(null);

  useEffect(() => { matchDataRef.current = matchData; }, [matchData]);
  useEffect(() => { gameStateRef.current = gameState; }, [gameState]);
  useEffect(() => { resolvedSteamIdRef.current = resolvedSteamId; }, [resolvedSteamId]);

  const audio = useAudioAlerts();
  const audioRef = useRef(audio);
  useEffect(() => {
    audioRef.current = audio;
  }, [audio]);

  const clearMatchAnalytics = useCallback(() => {
    setCounterStats(null);
    setAbilityOrderStats(null);
    setHeroItemStats(null);
    lastAnalyzedHeroRef.current = null;
  }, []);

  // Carga de partidas activas del servidor (High-MMR)
  const fetchActiveMatches = useCallback(async () => {
    activeMatchesAbortRef.current?.abort();
    const controller = new AbortController();
    activeMatchesAbortRef.current = controller;
    setLoadingActiveMatches(true);
    try {
      const data = await getActiveMatches(
        {},
        { signal: controller.signal, skipCache: true, retries: 0 }
      );
      if (activeMatchesAbortRef.current !== controller || controller.signal.aborted) return [];
      const matches = asMatchArray(data);
      activeMatchesLoadedRef.current = true;
      activeMatchesRef.current = matches;
      setActiveMatches(matches);
      return matches;
    } catch (err) {
      if (isAbortError(err)) return [];
      console.error("Error al cargar partidas activas:", err);
      if (!activeMatchesLoadedRef.current) {
        activeMatchesRef.current = [];
        setActiveMatches([]);
      }
      return [];
    } finally {
      if (activeMatchesAbortRef.current === controller) {
        activeMatchesAbortRef.current = null;
        setLoadingActiveMatches(false);
      }
    }
  }, []);

  // Cargar partidas activas al montar; más lento si la pestaña está oculta
  useEffect(() => {
    let timerId = null;
    let cancelled = false;

    const scheduleNext = () => {
      if (cancelled) return;
      const delay = isDocumentHidden() ? ACTIVE_MATCHES_INTERVAL_HIDDEN : ACTIVE_MATCHES_INTERVAL;
      timerId = setTimeout(async () => {
        if (cancelled) return;
        if (!isDocumentHidden()) {
          await fetchActiveMatches();
        }
        scheduleNext();
      }, delay);
    };

    fetchActiveMatches();
    scheduleNext();

    const onVisibility = () => {
      if (!document.hidden) {
        // Refresco inmediato al volver a la pestaña
        fetchActiveMatches();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      if (timerId) clearTimeout(timerId);
      document.removeEventListener("visibilitychange", onVisibility);
      activeMatchesAbortRef.current?.abort();
    };
  }, [fetchActiveMatches]);

  // Limpiar analíticas cuando cambia el héroe entrenado o la partida espectada
  useEffect(() => {
    clearMatchAnalytics();
  }, [spectatingMatchId, coachedHeroId, clearMatchAnalytics]);

  // Resolve Steam username to numeric account ID via API
  const resolveSteamId = useCallback(async (input, signal) => {
    const cleaned = String(input ?? '').trim();
    if (!cleaned) return null;

    if (isNumericId(cleaned)) {
      const accountId = normalizeNumericAccountId(cleaned);
      if (!accountId) throw new Error(t("live.invalidSteam", { id: cleaned }));
      return accountId;
    }

    try {
      const result = await searchSteamPlayer(cleaned, { skipCache: true, signal });
      const player = Array.isArray(result) ? result[0] : result;
      const accountId = player?.account_id || player?.steam_account_id;
      if (accountId) {
        return String(accountId);
      }
      throw new Error(t("live.playerNotFound", { id: cleaned }));
    } catch (err) {
      if (isAbortError(err)) throw err;
      throw new Error(t("live.searchFailed", { query: cleaned, error: err?.message || t("live.unknownError") }), {
        cause: err,
      });
    }
  }, []);

  // Auto-resolve saved non-numeric steamId on mount (e.g. from previous sessions)
  useEffect(() => {
    if (steamId && !resolvedSteamId) {
      const controller = new AbortController();
      steamResolutionAbortRef.current = controller;
      resolveSteamId(steamId, controller.signal)
        .then((resolved) => {
          if (!controller.signal.aborted && resolved) {
            writeStorage(RESOLVED_STEAM_ID_KEY, resolved);
            setResolvedSteamId(resolved);
          }
        })
        .catch((err) => {
          if (!controller.signal.aborted && !isAbortError(err)) {
            setError(err.message);
            setGameState('error');
          }
        });
      return () => controller.abort();
    }
    return undefined;
  }, [steamId, resolvedSteamId, resolveSteamId]);

  // Save Steam ID to localStorage
  const saveSteamId = useCallback(async (id) => {
    const cleanedId = String(id ?? '').trim();
    if (cleanedId) {
      steamResolutionAbortRef.current?.abort();
      const controller = new AbortController();
      steamResolutionAbortRef.current = controller;
      const requestId = steamResolutionIdRef.current + 1;
      steamResolutionIdRef.current = requestId;

      try {
        const resolved = await resolveSteamId(cleanedId, controller.signal);
        if (!resolved || controller.signal.aborted || steamResolutionIdRef.current !== requestId) {
          return false;
        }

        writeStorage(STEAM_ID_KEY, cleanedId);
        writeStorage(RESOLVED_STEAM_ID_KEY, resolved);
        setSteamId(cleanedId);
        setResolvedSteamId(resolved);
        setError(null);
        setGameState('idle');
        setSpectatingMatchId(null); // Quitar modo espectador si introduce su Steam ID
        return true;
      } catch (err) {
        if (controller.signal.aborted || isAbortError(err)) return false;
        setError(err?.message || t("live.resolveSteamFail"));
        setGameState('error');
        clearMatchAnalytics();
        return false;
      } finally {
        if (steamResolutionAbortRef.current === controller) {
          steamResolutionAbortRef.current = null;
        }
      }
    } else {
      steamResolutionAbortRef.current?.abort();
      steamResolutionIdRef.current += 1;
      writeStorage(STEAM_ID_KEY, null);
      writeStorage(RESOLVED_STEAM_ID_KEY, null);
      writeStorage(LAST_MATCH_KEY, null);
      setSteamId('');
      setResolvedSteamId('');
      setError(null);
      setGameState('idle');
      setMatchData(null);
      setSpectatingMatchId(null);
      setCoachedHeroId(null);
      clearMatchAnalytics();
      setNotifications([]);
      return true;
    }
  }, [resolveSteamId, clearMatchAnalytics]);

  // Add notification helper
  const addNotification = useCallback((notification) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    setNotifications((prev) => [...prev.slice(-4), { ...notification, id }]);

    const timerId = setTimeout(() => {
      setNotifications((prev) => prev.filter((entry) => entry.id !== id));
      notificationTimersRef.current = notificationTimersRef.current.filter((timer) => timer !== timerId);
    }, 5000);

    notificationTimersRef.current.push(timerId);
  }, []);

  // Dismiss notification
  const dismissNotification = useCallback((id) => {
    setNotifications((prev) => prev.filter((entry) => entry.id !== id));
  }, []);

  // Check for active match
  const checkActiveMatch = useCallback(async () => {
    const currentResolvedId = resolvedSteamIdRef.current;
    if (!currentResolvedId && !spectatingMatchId) {
      setGameState('idle');
      setMatchData(null);
      clearMatchAnalytics();
      setLastUpdated(null);
      return null;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const isCurrent = () => abortRef.current === controller && !controller.signal.aborted;

    const finishCurrentMatch = () => {
      lastMetadataFetchRef.current = 0;
      const currentMatch = matchDataRef.current;
      if (!currentMatch || gameStateRef.current !== 'in_game') {
        setGameState('idle');
        setMatchData(null);
        clearMatchAnalytics();
        return;
      }

      setGameState('game_ended');
      addNotification({
        type: 'info',
        title: t("live.matchEnded"),
        message: t("live.matchEndedBody", { id: currentMatch.matchId }),
      });
      const history = normalizeMatchHistory(readStorageJSON(LAST_MATCH_KEY, []));
      const withoutDuplicate = history.filter(
        (entry) => String(entry.matchId) !== String(currentMatch.matchId)
      );
      writeStorageJSON(LAST_MATCH_KEY, [
        {
          matchId: currentMatch.matchId,
          startTime: currentMatch.startTime,
          duration: currentMatch.duration,
          heroId: currentMatch.playerHeroId,
          timestamp: Date.now(),
        },
        ...withoutDuplicate,
      ].slice(0, 10));
      clearMatchAnalytics();
      if (gameEndTimeoutRef.current) clearTimeout(gameEndTimeoutRef.current);
      gameEndTimeoutRef.current = setTimeout(() => {
        setGameState('idle');
        setMatchData(null);
      }, 3000);
    };

    setGameState((prev) => (prev === 'idle' || prev === 'error' ? 'searching' : prev));
    setError(null);

    try {
      let activeMatch = null;
      if (spectatingMatchId) {
        activeMatch = activeMatchesRef.current.find(
          (match) => String(normalizeMatchId(match)) === String(spectatingMatchId)
        );
        if (!activeMatch && !activeMatchesLoadedRef.current) {
          activeMatch = { match_id: spectatingMatchId };
        }
      } else {
        const response = await getActiveMatches(
          { account_id: Number(currentResolvedId) },
          { signal: controller.signal, skipCache: true, retries: 0 }
        );
        if (!isCurrent()) return null;
        activeMatch = asMatchArray(response)[0] || null;
      }

      const latestMatchId = normalizeMatchId(activeMatch);
      if (!latestMatchId) {
        if (gameStateRef.current === "in_game" && matchDataRef.current) {
          emptyPollsRef.current += 1;
          if (emptyPollsRef.current < EMPTY_POLLS_BEFORE_END) {
            setLastUpdated(new Date());
            return matchDataRef.current;
          }
        }
        emptyPollsRef.current = 0;
        finishCurrentMatch();
        setLastUpdated(new Date());
        return null;
      }

      emptyPollsRef.current = 0;

      if (gameEndTimeoutRef.current) {
        clearTimeout(gameEndTimeoutRef.current);
        gameEndTimeoutRef.current = null;
      }

      const previousMatch =
        String(matchDataRef.current?.matchId) === String(latestMatchId)
          ? matchDataRef.current
          : null;
      if (!previousMatch) lastMetadataFetchRef.current = 0;

      let matchDetails = activeMatch || {};
      const shouldRefreshMetadata =
        !previousMatch || Date.now() - lastMetadataFetchRef.current >= METADATA_REFRESH_MS;
      if (shouldRefreshMetadata) {
        try {
          const metadataResponse = await getMatchMetadata(latestMatchId, {
            signal: controller.signal,
            skipCache: true,
            retries: 0,
          });
          if (!isCurrent()) return null;
          lastMetadataFetchRef.current = Date.now();
          matchDetails = unwrapMatchMetadata(metadataResponse) || activeMatch || {};
        } catch (metadataError) {
          if (isAbortError(metadataError) || !isCurrent()) return null;
          lastMetadataFetchRef.current = Date.now();
          const status = metadataError?.status;
          const keepBasicRoster =
            status === 429 ||
            status === 404 ||
            (typeof status === "number" && status >= 500) ||
            metadataError?.kind === "timeout" ||
            metadataError?.kind === "network";
          if (!keepBasicRoster) throw metadataError;
          matchDetails = activeMatch || {};
          if (metadataWarningRef.current !== latestMatchId) {
            metadataWarningRef.current = latestMatchId;
            addNotification({
              type: "info",
              title: status === 429 ? t("live.limitedTitle") : t("live.incompleteTitle"),
              message: status === 429 ? t("live.limitedBody") : t("live.incompleteBody"),
            });
          }
        }
      }
      const outcome = normalizeOutcome(matchDetails);
      if (normalizeEndTime(matchDetails) || (outcome && !['UNKNOWN', 'ONGOING', '0'].includes(String(outcome)))) {
        finishCurrentMatch();
        setLastUpdated(new Date());
        return null;
      }

      const players = mergeLivePlayers(
        matchDetails.players,
        previousMatch?.players,
        activeMatch?.players
      );
      let localPlayer = null;
      if (spectatingMatchId) {
        if (coachedHeroId !== null && coachedHeroId !== undefined) {
          localPlayer =
            players.find((player) => String(player.hero_id) === String(coachedHeroId)) || null;
        }
        localPlayer ??= players[0] || null;
      } else {
        localPlayer = getLocalPlayer(players, currentResolvedId);
      }

      const resolvedCoachedHeroId = coachedHeroId ?? localPlayer?.hero_id ?? null;
      const playerTeam = normalizeTeam(localPlayer?.team);
      const playersWithLocal = players.map((player) =>
        enrichLivePlayer({
          ...player,
          is_local: spectatingMatchId
            ? String(player.hero_id) === String(resolvedCoachedHeroId)
            : String(player.account_id) === String(currentResolvedId) ||
              String(player.steam_id) === String(currentResolvedId),
        })
      );
      const duration =
        normalizeDuration(matchDetails) ||
        normalizeDuration(activeMatch) ||
        normalizeDuration(previousMatch);
      const startTime =
        normalizeStartTime(matchDetails) ||
        normalizeStartTime(activeMatch) ||
        Math.floor(Date.now() / 1000) - duration;
      const isNewMatch = !previousMatch;
      const nextMatchData = {
        matchId: latestMatchId,
        startTime,
        duration,
        teams: Array.isArray(matchDetails.teams) ? matchDetails.teams : [],
        players: playersWithLocal,
        playerTeam,
        playerHeroId: resolvedCoachedHeroId,
        playerSlot: localPlayer?.player_slot,
        isLive: true,
        isSpectating: Boolean(spectatingMatchId),
      };

      setMatchData(nextMatchData);
      matchDataRef.current = nextMatchData;
      setGameState('in_game');
      gameStateRef.current = 'in_game';
      setLastUpdated(new Date());

      if (isNewMatch) {
        addNotification({
          type: 'success',
          title: spectatingMatchId ? t("live.spectatingTitle") : t("live.detectedTitle"),
          message: t("live.analyzing", { id: latestMatchId }),
        });
      }

      const targetHeroId = resolvedCoachedHeroId;
      if (
        targetHeroId !== null &&
        targetHeroId !== undefined &&
        String(targetHeroId) !== String(lastAnalyzedHeroRef.current)
      ) {
        const [counters, abilities, items] = await Promise.allSettled([
          getHeroCounterStats({ hero_id: targetHeroId }, { signal: controller.signal }),
          getAbilityOrderStats(targetHeroId, {}, { signal: controller.signal }),
          getItemStats({ hero_id: targetHeroId }, { signal: controller.signal }),
        ]);
        if (!isCurrent()) return nextMatchData;
        if (counters.status === 'fulfilled') setCounterStats(counters.value);
        if (abilities.status === 'fulfilled') setAbilityOrderStats(abilities.value);
        if (items.status === 'fulfilled') setHeroItemStats(items.value);
        if ([counters, abilities, items].every((result) => result.status === "fulfilled")) {
          lastAnalyzedHeroRef.current = targetHeroId;
        }
      }

      return nextMatchData;
    } catch (err) {
      if (isAbortError(err) || !isCurrent()) return null;
      setError(err?.message || t("live.unknownErrorShort"));
      setGameState('error');
      return {
        retryAfterMs:
          err?.status === 429
            ? String(err?.url || '').includes('/metadata')
              ? 15 * 60 * 1000
              : 60 * 1000
            : 30 * 1000,
      };
    }
  }, [addNotification, clearMatchAnalytics, coachedHeroId, spectatingMatchId]);

  // Start/stop polling with dynamic interval (slower when idle/hidden)
  useEffect(() => {
    if (resolvedSteamId || spectatingMatchId) {
      let timeoutId = null;
      let cancelled = false;

      const runLoop = async () => {
        if (cancelled) return;

        // Skip network work while the tab is hidden; just reschedule
        if (isDocumentHidden()) {
          timeoutId = setTimeout(runLoop, POLLING_INTERVAL_HIDDEN);
          return;
        }

        const result = await checkActiveMatch();
        if (cancelled) return;
        const nextDelay = getMatchPollDelay({
          result,
          matchData: matchDataRef.current,
          gameState: gameStateRef.current,
        });
        timeoutId = setTimeout(runLoop, nextDelay);
      };

      const onVisibility = () => {
        if (cancelled || document.hidden) return;
        // Wake up immediately when the user returns to the tab
        if (timeoutId) clearTimeout(timeoutId);
        timeoutId = setTimeout(runLoop, 0);
      };

      document.addEventListener("visibilitychange", onVisibility);
      runLoop();

      return () => {
        cancelled = true;
        document.removeEventListener("visibilitychange", onVisibility);
        if (timeoutId) clearTimeout(timeoutId);
        if (gameEndTimeoutRef.current) clearTimeout(gameEndTimeoutRef.current);
        if (abortRef.current) abortRef.current.abort();
      };
    }

    setGameState('idle');
    setMatchData(null);
    clearMatchAnalytics();
    setLastUpdated(null);
    if (gameEndTimeoutRef.current) clearTimeout(gameEndTimeoutRef.current);

  }, [resolvedSteamId, spectatingMatchId, checkActiveMatch, clearMatchAnalytics]);

  // Manual refresh
  const refresh = useCallback(() => {
    if (gameStateRef.current === 'searching') return;
    checkActiveMatch();
  }, [checkActiveMatch]);

  // Get elapsed time since match started
  const getElapsedTime = useCallback(() => {
    const startTime = Number(matchData?.startTime);
    if (!Number.isFinite(startTime) || startTime <= 0) return null;

    const elapsed = Math.max(0, Math.floor((Date.now() - startTime * 1000) / 1000));
    const minutes = Math.floor(elapsed / 60);
    const seconds = elapsed % 60;

    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  }, [matchData]);

  // Get game phase based on elapsed time (real-time during match)
  const getGamePhase = useCallback(() => {
    const startTime = Number(matchData?.startTime);
    if (!Number.isFinite(startTime) || startTime <= 0) return 'early';
    const elapsed = Math.floor((Date.now() - startTime * 1000) / 1000);
    return getGamePhaseFromElapsed(elapsed);
  }, [matchData]);

  // Detect phase changes and game state changes for audio
  useEffect(() => {
    const audioAlertsApi = audioRef.current;
    if (previousGameStateRef.current !== gameState) {
      if (gameState === 'in_game') {
        audioAlertsApi.playMatchStart();
      } else if (gameState === 'game_ended') {
        audioAlertsApi.playGameEnd();
      }
      previousGameStateRef.current = gameState;
    }

    if (gameState === 'in_game' && matchData) {
      const currentPhase = getGamePhase();
      if (previousPhaseRef.current && previousPhaseRef.current !== currentPhase) {
        addNotification({
          type: 'info',
          title: t("live.newPhase"),
          message: t("live.newPhaseBody", { phase: phaseLabel(currentPhase) }),
        });
        audioAlertsApi.playPhaseChange();
      }
      previousPhaseRef.current = currentPhase;
    } else {
      previousPhaseRef.current = null;
    }
  }, [gameState, matchData, getGamePhase, addNotification]);

  // Cleanup notification timers on unmount
  useEffect(() => {
    return () => {
      notificationTimersRef.current.forEach(clearTimeout);
      notificationTimersRef.current = [];
      if (gameEndTimeoutRef.current) clearTimeout(gameEndTimeoutRef.current);
      if (abortRef.current) abortRef.current.abort();
      activeMatchesAbortRef.current?.abort();
      steamResolutionAbortRef.current?.abort();
    };
  }, []);

  const getRecentMatches = useCallback(() => {
    return normalizeMatchHistory(readStorageJSON(LAST_MATCH_KEY, []));
  }, []);

  return {
    steamId,
    saveSteamId,
    resolvedSteamId,
    gameState,
    matchData,
    error,
    lastUpdated,
    refresh,
    getElapsedTime,
    getGamePhase,
    mode: spectatingMatchId ? 'spectator' : resolvedSteamId ? 'player' : 'setup',
    isInGame: gameState === 'in_game',
    isSearching: gameState === 'searching',
    isGameEnded: gameState === 'game_ended',
    counterStats,
    abilityOrderStats,
    heroItemStats,
    notifications,
    addNotification,
    dismissNotification,
    getRecentMatches,
    audioEnabled: audio.enabled,
    toggleAudio: audio.toggle,
    clearMatchAnalytics,
    // Nuevas variables expuestas
    spectatingMatchId,
    setSpectatingMatchId,
    coachedHeroId,
    setCoachedHeroId,
    activeMatches,
    loadingActiveMatches,
    fetchActiveMatches
  };
}
