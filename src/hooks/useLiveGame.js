/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useEffect, useCallback, useRef } from 'react';
import {
  getHeroCounterStats,
  getAbilityOrderStats,
  getItemStats,
  getPlayerMatchHistory,
  getMatchMetadata,
  searchSteamPlayer,
  getActiveMatches,
} from '../api/deadlockApi';
import { useAudioAlerts } from '../utils/audioAlerts';
import { readStorage, readStorageJSON, writeStorage, writeStorageJSON } from '../utils/shared';

const POLLING_INTERVAL_FAST = 5000;
const POLLING_INTERVAL_SLOW = 15000;
const EARLY_GAME_THRESHOLD = 120;
const STEAM_ID_KEY = 'deadlockcoach_steam_id';
const RESOLVED_STEAM_ID_KEY = 'deadlockcoach_resolved_steam_id';
const LAST_MATCH_KEY = 'deadlockcoach_last_match';

const isAbortError = (err) => err?.name === 'AbortError';

const normalizeMatchHistory = (value) => (
  Array.isArray(value)
    ? value
      .filter((entry) => entry && entry.matchId !== undefined)
      .map((entry) => ({
        matchId: entry.matchId,
        startTime: entry.startTime || null,
        duration: Number(entry.duration) || 0,
        heroId: entry.heroId,
        timestamp: Number.isFinite(entry.timestamp) ? entry.timestamp : Date.now(),
      }))
      .slice(0, 10)
    : []
);

const normalizeMatchId = (match) => match?.match_id ?? match?.matchId ?? null;
const normalizeStartTime = (match) => match?.start_time ?? match?.startTime ?? null;
const normalizeDuration = (match) => match?.duration_seconds ?? match?.duration ?? 0;
const normalizeEndTime = (match) => match?.end_time ?? match?.endTime ?? null;
const normalizeOutcome = (match) => match?.match_outcome ?? match?.outcome ?? null;
const normalizeTeam = (team) => (team === 'amber' || team === 2 || team === '2' ? 'amber' : 'sapphire');
const isNumericId = (value) => /^\d+$/.test(String(value || '').trim());
const getLocalPlayer = (players, resolvedId) => players?.find((player) => String(player.account_id) === String(resolvedId) || String(player.steam_id) === String(resolvedId)) || null;
const isLiveMatch = (match) => {
  const startTime = normalizeStartTime(match);
  if (!startTime) return false;

  const hoursSinceMatch = (Date.now() - startTime * 1000) / (1000 * 60 * 60);
  return hoursSinceMatch < 2 && (
    !normalizeEndTime(match) ||
    normalizeDuration(match) === 0 ||
    normalizeOutcome(match) === 'UNKNOWN' ||
    normalizeOutcome(match) === 'ONGOING'
  );
};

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
  const notificationTimersRef = useRef([]);
  const previousPhaseRef = useRef(null);
  const previousGameStateRef = useRef('idle');
  const matchDataRef = useRef(matchData);
  const gameStateRef = useRef(gameState);
  const resolvedSteamIdRef = useRef(resolvedSteamId);
  const lastAnalyzedHeroRef = useRef(null);
  const gameEndTimeoutRef = useRef(null);

  useEffect(() => { matchDataRef.current = matchData; }, [matchData]);
  useEffect(() => { gameStateRef.current = gameState; }, [gameState]);
  useEffect(() => { resolvedSteamIdRef.current = resolvedSteamId; }, [resolvedSteamId]);

  const audio = useAudioAlerts();

  const clearMatchAnalytics = useCallback(() => {
    setCounterStats(null);
    setAbilityOrderStats(null);
    setHeroItemStats(null);
    lastAnalyzedHeroRef.current = null;
  }, []);

  // Carga de partidas activas del servidor (High-MMR)
  const fetchActiveMatches = useCallback(async () => {
    setLoadingActiveMatches(true);
    try {
      const data = await getActiveMatches();
      if (Array.isArray(data)) {
        setActiveMatches(data);
      } else {
        setActiveMatches([]);
      }
    } catch (err) {
      console.error("Error al cargar partidas activas:", err);
      setActiveMatches([]);
    } finally {
      setLoadingActiveMatches(false);
    }
  }, []);

  // Cargar partidas activas al montar e intervalo
  useEffect(() => {
    fetchActiveMatches();
    const timer = setInterval(fetchActiveMatches, 30000);
    return () => clearInterval(timer);
  }, [fetchActiveMatches]);

  // Limpiar analíticas cuando cambia el héroe entrenado o la partida espectada
  useEffect(() => {
    clearMatchAnalytics();
  }, [spectatingMatchId, coachedHeroId, clearMatchAnalytics]);

  // Resolve Steam username to numeric account ID via API
  const resolveSteamId = useCallback(async (input) => {
    const cleaned = input.trim();
    if (!cleaned) return null;

    if (isNumericId(cleaned)) {
      return cleaned;
    }

    try {
      const result = await searchSteamPlayer(cleaned, { skipCache: true });
      const player = Array.isArray(result) ? result[0] : result;
      const accountId = player?.account_id || player?.steam_account_id;
      if (accountId) {
        return String(accountId);
      }
      throw new Error(`No se encontró el jugador "${cleaned}"`);
    } catch (err) {
      throw new Error(`Error al buscar "${cleaned}": ${err.message}`, { cause: err });
    }
  }, []);

  // Auto-resolve saved non-numeric steamId on mount (e.g. from previous sessions)
  useEffect(() => {
    let cancelled = false;
    if (steamId && !resolvedSteamId) {
      resolveSteamId(steamId)
        .then((resolved) => {
          if (!cancelled && resolved) {
            writeStorage(RESOLVED_STEAM_ID_KEY, resolved);
            setResolvedSteamId(resolved);
          }
        })
        .catch((err) => {
          if (!cancelled) {
            setError(err.message);
            setGameState('error');
          }
        });
    }
    return () => { cancelled = true; };
  }, [steamId, resolvedSteamId, resolveSteamId]);

  // Save Steam ID to localStorage
  const saveSteamId = useCallback(async (id) => {
    const cleanedId = id.trim();
    if (cleanedId) {
      writeStorage(STEAM_ID_KEY, cleanedId);
      setSteamId(cleanedId);

      try {
        const resolved = await resolveSteamId(cleanedId);
        if (resolved) {
          writeStorage(RESOLVED_STEAM_ID_KEY, resolved);
          setResolvedSteamId(resolved);
          setError(null);
          setGameState('idle');
          setSpectatingMatchId(null); // Quitar modo espectador si introduce su Steam ID
        }
      } catch (err) {
        setError(err.message);
        setGameState('error');
        setResolvedSteamId('');
        clearMatchAnalytics();
      }
    } else {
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
    
    // Si no hay cuenta vinculada ni se está espectando, no buscar
    if (!currentResolvedId && !spectatingMatchId) {
      setGameState('idle');
      setMatchData(null);
      clearMatchAnalytics();
      setLastUpdated(null);
      return;
    }

    // Cancel previous request if still pending
    if (abortRef.current) {
      abortRef.current.abort();
    }
    abortRef.current = new AbortController();

    setGameState(prev => (prev === 'idle' || prev === 'error') ? 'searching' : prev);
    setError(null);

    try {
      let latestMatchId = null;
      let latestStartTime = null;
      let latestDuration = 0;
      let isLive = false;
      let latestMatch = null;

      if (spectatingMatchId) {
        latestMatchId = spectatingMatchId;
        isLive = true;
      } else {
        const matches = await getPlayerMatchHistory(currentResolvedId, {
          signal: abortRef.current.signal,
          skipCache: true,
          params: { limit: 3 },
        });

        if (!Array.isArray(matches) || matches.length === 0) {
          const currentMatch = matchDataRef.current;
          const currentState = gameStateRef.current;
          if (currentMatch && currentState === 'in_game') {
            setGameState('game_ended');
            addNotification({
              type: 'info',
              title: 'Partida finalizada',
              message: `Partida #${currentMatch.matchId} ha terminado`,
            });

            try {
              const history = normalizeMatchHistory(readStorageJSON(LAST_MATCH_KEY, []));
              history.unshift({
                matchId: currentMatch.matchId,
                startTime: currentMatch.startTime,
                duration: currentMatch.duration,
                heroId: currentMatch.playerHeroId,
                timestamp: Date.now(),
              });
              writeStorageJSON(LAST_MATCH_KEY, history.slice(0, 10));
            } catch {
              // Ignore history persistence issues.
            }

            clearMatchAnalytics();
            if (gameEndTimeoutRef.current) clearTimeout(gameEndTimeoutRef.current);
            gameEndTimeoutRef.current = setTimeout(() => {
              setGameState('idle');
              setMatchData(null);
            }, 3000);
            return;
          }

          setGameState('idle');
          setMatchData(null);
          clearMatchAnalytics();
          return;
        }

        latestMatch = matches.find((match) => normalizeMatchId(match)) || null;
        latestMatchId = normalizeMatchId(latestMatch);
        latestStartTime = normalizeStartTime(latestMatch);
        if (!latestMatchId || !latestStartTime) {
          setGameState('idle');
          setMatchData(null);
          clearMatchAnalytics();
          return;
        }

        isLive = isLiveMatch(latestMatch);
        latestDuration = normalizeDuration(latestMatch);
      }

      const isNewMatch = matchDataRef.current?.matchId !== latestMatchId;

      if (isLive) {
        if (gameEndTimeoutRef.current) {
          clearTimeout(gameEndTimeoutRef.current);
          gameEndTimeoutRef.current = null;
        }

        const matchDetails = await getMatchMetadata(latestMatchId, {
          signal: abortRef.current.signal,
          skipCache: true,
        });

        const players = Array.isArray(matchDetails?.players) ? matchDetails.players : [];
        
        let localPlayer = null;
        if (spectatingMatchId) {
          // Si espectamos y hay un coachedHeroId, enfocar ahí. Si no, elegir al primer jugador.
          if (coachedHeroId) {
            localPlayer = players.find(p => p.hero_id === coachedHeroId) || null;
          }
          if (!localPlayer) {
            localPlayer = players[0] || null;
          }
        } else {
          localPlayer = getLocalPlayer(players, currentResolvedId);
        }

        const playerHeroId = localPlayer?.hero_id ?? null;
        const playerSlot = localPlayer?.player_slot;
        const playerTeam = normalizeTeam(localPlayer?.team);

        // Si se está espectando, el coachedHeroId por defecto es el del héroe analizado si no se ha configurado uno manual
        const resolvedCoachedHeroId = coachedHeroId || playerHeroId;

        const playersWithLocal = players.map((player) => ({
          ...player,
          is_local: spectatingMatchId
            ? player.hero_id === resolvedCoachedHeroId
            : String(player.account_id) === String(currentResolvedId) || String(player.steam_id) === String(currentResolvedId),
        }));

        setMatchData({
          matchId: latestMatchId,
          startTime: latestStartTime || matchDetails?.start_time || Math.floor(Date.now() / 1000) - (matchDetails?.duration_seconds || 0),
          duration: latestDuration || matchDetails?.duration_seconds || 0,
          teams: Array.isArray(matchDetails?.teams) ? matchDetails.teams : [],
          players: playersWithLocal,
          playerTeam,
          playerHeroId: resolvedCoachedHeroId,
          playerSlot,
          isLive: true,
          isSpectating: !!spectatingMatchId,
        });
        setGameState('in_game');

        if (isNewMatch && gameStateRef.current !== 'in_game') {
          addNotification({
            type: 'success',
            title: spectatingMatchId ? '¡Espectando Partida!' : '¡Partida detectada!',
            message: `Analizando partida #${latestMatchId}`,
          });
        }

        const targetHeroId = resolvedCoachedHeroId;
        if (targetHeroId && targetHeroId !== lastAnalyzedHeroRef.current) {
          lastAnalyzedHeroRef.current = targetHeroId;
          try {
            const analyticsSignal = abortRef.current?.signal;
            const [counters, abilities, items] = await Promise.allSettled([
              getHeroCounterStats({ hero_id: targetHeroId }, { signal: analyticsSignal }),
              getAbilityOrderStats(targetHeroId, {}, { signal: analyticsSignal }),
              getItemStats({ hero_id: targetHeroId }, { signal: analyticsSignal }),
            ]);
            if (counters.status === 'fulfilled') setCounterStats(counters.value);
            if (abilities.status === 'fulfilled') setAbilityOrderStats(abilities.value);
            if (items.status === 'fulfilled') setHeroItemStats(items.value);
          } catch {
            // Analytics is optional.
          }
        }
      } else {
        setGameState('idle');
        setMatchData(null);
        clearMatchAnalytics();
      }

      setLastUpdated(new Date());
    } catch (err) {
      if (isAbortError(err)) return;
      setError(err?.message || 'Error desconocido');
      setGameState('error');
    }
  }, [clearMatchAnalytics, addNotification, spectatingMatchId, coachedHeroId]);

  // Start/stop polling with dynamic interval (recursive setTimeout)
  useEffect(() => {
    if (resolvedSteamId || spectatingMatchId) {
      let timeoutId = null;
      let cancelled = false;

      const runLoop = async () => {
        if (cancelled) return;
        await checkActiveMatch();
        if (cancelled) return;
        const duration = matchDataRef.current?.duration || 0;
        const nextDelay = duration < EARLY_GAME_THRESHOLD ? POLLING_INTERVAL_FAST : POLLING_INTERVAL_SLOW;
        timeoutId = setTimeout(runLoop, nextDelay);
      };

      runLoop();

      return () => {
        cancelled = true;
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
    if (!matchData?.startTime || Number.isNaN(matchData.startTime)) return null;

    const elapsed = Math.max(0, Math.floor((Date.now() - matchData.startTime * 1000) / 1000));
    const minutes = Math.floor(elapsed / 60);
    const seconds = elapsed % 60;

    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  }, [matchData]);

  // Get game phase based on elapsed time (real-time during match)
  const getGamePhase = useCallback(() => {
    if (!matchData?.startTime || Number.isNaN(matchData.startTime)) return 'early';
    const elapsed = Math.floor((Date.now() - matchData.startTime * 1000) / 1000);
    if (elapsed < 300) return 'early';
    if (elapsed < 900) return 'mid';
    return 'late';
  }, [matchData]);

  // Detect phase changes and game state changes for audio
  useEffect(() => {
    if (previousGameStateRef.current !== gameState) {
      if (gameState === 'in_game') {
        audio.playMatchStart();
      } else if (gameState === 'game_ended') {
        audio.playGameEnd();
      }
      previousGameStateRef.current = gameState;
    }

    if (gameState === 'in_game' && matchData) {
      const currentPhase = getGamePhase();
      if (previousPhaseRef.current && previousPhaseRef.current !== currentPhase) {
        const phaseNames = { early: 'Early Game', mid: 'Mid Game', late: 'Late Game' };
        addNotification({
          type: 'info',
          title: 'Nueva fase del juego',
          message: `Has entrado en ${phaseNames[currentPhase]}`,
        });
        audio.playPhaseChange();
      }
      previousPhaseRef.current = currentPhase;
    } else {
      previousPhaseRef.current = null;
    }
  }, [gameState, matchData, getGamePhase, addNotification, audio]);

  // Cleanup notification timers on unmount
  useEffect(() => {
    return () => {
      notificationTimersRef.current.forEach(clearTimeout);
      notificationTimersRef.current = [];
      if (gameEndTimeoutRef.current) clearTimeout(gameEndTimeoutRef.current);
      if (abortRef.current) abortRef.current.abort();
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
