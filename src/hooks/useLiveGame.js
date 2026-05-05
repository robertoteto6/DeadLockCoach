import { useState, useEffect, useCallback, useRef } from 'react';
import { getHeroCounterStats, getAbilityOrderStats, getItemStats, getPlayerMatchHistory, getMatchMetadata, searchSteamPlayer } from '../api/deadlockApi';
import { useAudioAlerts } from '../utils/audioAlerts';

const POLLING_INTERVAL_FAST = 5000; // 5 seconds during first 2 minutes
const POLLING_INTERVAL_SLOW = 15000; // 15 seconds after
const EARLY_GAME_THRESHOLD = 120; // 2 minutes in seconds
const STEAM_ID_KEY = 'deadlockcoach_steam_id';
const RESOLVED_STEAM_ID_KEY = 'deadlockcoach_resolved_steam_id';
const LAST_MATCH_KEY = 'deadlockcoach_last_match';

/**
 * Hook para detectar y monitorear partidas en vivo de Deadlock
 * Usa Steam ID para consultar partidas activas periódicamente
 */
export function useLiveGame() {
  const [steamId, setSteamId] = useState(() => localStorage.getItem(STEAM_ID_KEY) || '');
  const [resolvedSteamId, setResolvedSteamId] = useState(() => localStorage.getItem(RESOLVED_STEAM_ID_KEY) || '');
  const [gameState, setGameState] = useState('idle'); // 'idle', 'searching', 'in_game', 'game_ended', 'error'
  const [matchData, setMatchData] = useState(null);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [counterStats, setCounterStats] = useState(null);
  const [abilityOrderStats, setAbilityOrderStats] = useState(null);
  const [heroItemStats, setHeroItemStats] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const abortRef = useRef(null);
  const notificationTimersRef = useRef([]);
  const previousPhaseRef = useRef(null);
  const previousGameStateRef = useRef('idle');
  const matchDataRef = useRef(matchData);
  const gameStateRef = useRef(gameState);
  const lastAnalyzedHeroRef = useRef(null);
  const gameEndTimeoutRef = useRef(null);

  useEffect(() => { matchDataRef.current = matchData; }, [matchData]);
  useEffect(() => { gameStateRef.current = gameState; }, [gameState]);

  const audio = useAudioAlerts();

  // Resolve Steam username to numeric account ID via API
  const resolveSteamId = useCallback(async (input) => {
    const cleaned = input.trim();
    if (!cleaned) return null;

    // If already numeric, use directly
    if (/^\d+$/.test(cleaned)) {
      return cleaned;
    }

    // Otherwise search by username
    try {
      const result = await searchSteamPlayer(cleaned, { skipCache: true });
      // Response can be an object or an array of players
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
    if (steamId && !resolvedSteamId) {
      resolveSteamId(steamId).then(resolved => {
        if (resolved) {
          localStorage.setItem(RESOLVED_STEAM_ID_KEY, resolved);
          setResolvedSteamId(resolved);
        }
      }).catch(err => {
        setError(err.message);
        setGameState('error');
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Save Steam ID to localStorage
  const saveSteamId = useCallback(async (id) => {
    const cleanedId = id.trim();
    if (cleanedId) {
      localStorage.setItem(STEAM_ID_KEY, cleanedId);
      setSteamId(cleanedId);

      try {
        const resolved = await resolveSteamId(cleanedId);
        if (resolved) {
          localStorage.setItem(RESOLVED_STEAM_ID_KEY, resolved);
          setResolvedSteamId(resolved);
          setError(null);
          setGameState('idle');
        }
      } catch (err) {
        setError(err.message);
        setGameState('error');
        setResolvedSteamId('');
      }
    } else {
      localStorage.removeItem(STEAM_ID_KEY);
      localStorage.removeItem(RESOLVED_STEAM_ID_KEY);
      localStorage.removeItem(LAST_MATCH_KEY);
      setSteamId('');
      setResolvedSteamId('');
      setError(null);
      setGameState('idle');
    }
  }, [resolveSteamId]);

  // Add notification helper
  const addNotification = useCallback((notification) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    setNotifications(prev => [...prev.slice(-4), { ...notification, id }]);
    // Auto remove after 5 seconds
    const timerId = setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== id));
      notificationTimersRef.current = notificationTimersRef.current.filter(t => t !== timerId);
    }, 5000);
    notificationTimersRef.current.push(timerId);
  }, []);

  // Dismiss notification
  const dismissNotification = useCallback((id) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  }, []);

  // Check for active match
  const checkActiveMatch = useCallback(async () => {
    if (!resolvedSteamId) {
      setGameState('idle');
      setMatchData(null);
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
      // Note: deadlock-api doesn't have a direct "active match" endpoint
      // We use match history and check for recent unfinished matches
      // or check if there's a current match via player status
      const matches = await getPlayerMatchHistory(resolvedSteamId, {
        signal: abortRef.current.signal,
        skipCache: true,
        params: { limit: 1 }
      });
      
      if (!matches || matches.length === 0) {
        // If we were in game and now no matches, game likely ended
        const currentMatch = matchDataRef.current;
        const currentState = gameStateRef.current;
        if (currentMatch && currentState === 'in_game') {
          setGameState('game_ended');
          addNotification({
            type: 'info',
            title: 'Partida finalizada',
            message: `Partida #${currentMatch.matchId} ha terminado`
          });
          // Save match to history
          try {
            const history = JSON.parse(localStorage.getItem(LAST_MATCH_KEY) || '[]');
            history.unshift({
              matchId: currentMatch.matchId,
              startTime: currentMatch.startTime,
              duration: currentMatch.duration,
              heroId: currentMatch.playerHeroId,
              timestamp: Date.now(),
            });
            localStorage.setItem(LAST_MATCH_KEY, JSON.stringify(history.slice(0, 10)));
          } catch (e) { /* ignore */ }
          // Reset analytics for next match and delay transition so 'game_ended' is visible
          lastAnalyzedHeroRef.current = null;
          if (gameEndTimeoutRef.current) clearTimeout(gameEndTimeoutRef.current);
          gameEndTimeoutRef.current = setTimeout(() => {
            setGameState('idle');
            setMatchData(null);
            setCounterStats(null);
            setAbilityOrderStats(null);
            setHeroItemStats(null);
          }, 3000);
          return;
        }
        setGameState('idle');
        setMatchData(null);
        lastAnalyzedHeroRef.current = null;
        return;
      }

      const latestMatch = matches[0];
      
      // Check if match is recent (within last 2 hours) and not finished
      // or if it's currently in progress (no end time or duration is 0)
      const matchStartTime = new Date(latestMatch.start_time * 1000);
      const now = new Date();
      const hoursSinceMatch = (now - matchStartTime) / (1000 * 60 * 60);
      
      // A match is considered "live" if:
      // 1. Started within last 2 hours
      // 2. Has no end_time OR duration is 0 OR match_status indicates ongoing
      const isLive = hoursSinceMatch < 2 && (
        !latestMatch.end_time || 
        latestMatch.duration_seconds === 0 ||
        latestMatch.match_outcome === 'UNKNOWN' ||
        latestMatch.match_outcome === 'ONGOING'
      );

      // Check if this is a new match (use ref to avoid stale closure)
      const isNewMatch = matchDataRef.current?.matchId !== latestMatch.match_id;

      if (isLive) {
        // Cancel any pending game-end cleanup before starting a new match
        if (gameEndTimeoutRef.current) {
          clearTimeout(gameEndTimeoutRef.current);
          gameEndTimeoutRef.current = null;
        }
        // Fetch full match details
        const matchDetails = await getMatchMetadata(latestMatch.match_id, {
          signal: abortRef.current.signal,
          skipCache: true,
        });

          // Find player in match
          const playerTeam = matchDetails.players?.find(
            p => String(p.account_id) === String(resolvedSteamId) || String(p.steam_id) === String(resolvedSteamId)
          );

          const playerHeroId = playerTeam?.hero_id;

          const playersWithLocal = (matchDetails.players || []).map(p => ({
            ...p,
            is_local: String(p.account_id) === String(resolvedSteamId) || String(p.steam_id) === String(resolvedSteamId)
          }));
          const newMatchData = {
            matchId: latestMatch.match_id,
            startTime: latestMatch.start_time,
            duration: latestMatch.duration_seconds,
            teams: matchDetails.teams || [],
            players: playersWithLocal,
            playerTeam: playerTeam?.team || 'amber',
            playerHeroId,
            playerSlot: playerTeam?.player_slot,
            isLive: true,
          };

          setMatchData(newMatchData);
          setGameState('in_game');

          // Notify on new match detection (avoid duplicate notifications for same match)
          if (isNewMatch && gameStateRef.current !== 'in_game') {
            addNotification({
              type: 'success',
              title: '¡Partida detectada!',
              message: `Partida #${latestMatch.match_id} iniciada`
            });
          }

          // Fetch extra analytics when hero is identified and has changed
          if (playerHeroId && playerHeroId !== lastAnalyzedHeroRef.current) {
            lastAnalyzedHeroRef.current = playerHeroId;
            try {
              const analyticsSignal = abortRef.current?.signal;
              const [counters, abilities, items] = await Promise.allSettled([
                getHeroCounterStats({ hero_id: playerHeroId }, { signal: analyticsSignal }),
                getAbilityOrderStats(playerHeroId, {}, { signal: analyticsSignal }),
                getItemStats({ hero_id: playerHeroId }, { signal: analyticsSignal }),
              ]);
              if (counters.status === 'fulfilled') setCounterStats(counters.value);
              if (abilities.status === 'fulfilled') setAbilityOrderStats(abilities.value);
              if (items.status === 'fulfilled') setHeroItemStats(items.value);
            } catch (analyticsErr) {
              // Silently fail analytics — core game detection still works
              console.warn('Analytics fetch failed:', analyticsErr);
            }
          }
      } else {
        setGameState('idle');
        setMatchData(null);
      }
      
      setLastUpdated(new Date());
    } catch (err) {
      if (err.name === 'AbortError') return;
      console.error('Error checking active match:', err);
      setError(err.message || 'Error desconocido');
      setGameState('error');
    }
  }, [resolvedSteamId]);

  // Start/stop polling with dynamic interval (recursive setTimeout)
  useEffect(() => {
    if (resolvedSteamId) {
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
        if (abortRef.current) {
          abortRef.current.abort();
        }
      };
    } else {
      setGameState('idle');
      setMatchData(null);
    }
  }, [resolvedSteamId, checkActiveMatch]);

  // Manual refresh
  const refresh = useCallback(() => {
    checkActiveMatch();
  }, [checkActiveMatch]);

  // Get elapsed time since match started
  const getElapsedTime = useCallback(() => {
    if (!matchData?.startTime || isNaN(matchData.startTime)) return null;
    
    const startTime = new Date(matchData.startTime * 1000);
    const now = new Date();
    const elapsed = Math.max(0, Math.floor((now - startTime) / 1000)); // seconds
    
    const minutes = Math.floor(elapsed / 60);
    const seconds = elapsed % 60;
    
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  }, [matchData]);

  // Get game phase based on elapsed time (real-time during match)
  const getGamePhase = useCallback(() => {
    if (!matchData?.startTime || isNaN(matchData.startTime)) return 'early';
    const elapsed = Math.floor((Date.now() - matchData.startTime * 1000) / 1000);
    if (elapsed < 300) return 'early'; // First 5 minutes
    if (elapsed < 900) return 'mid'; // 5-15 minutes
    return 'late'; // After 15 minutes
  }, [matchData]);

  // Detect phase changes and game state changes for audio
  useEffect(() => {
    // Game state change sounds
    if (previousGameStateRef.current !== gameState) {
      if (gameState === 'in_game') {
        audio.playMatchStart();
      } else if (gameState === 'game_ended') {
        audio.playGameEnd();
      }
      previousGameStateRef.current = gameState;
    }

    // Phase change sounds
    if (gameState === 'in_game' && matchData) {
      const currentPhase = getGamePhase();
      if (previousPhaseRef.current && previousPhaseRef.current !== currentPhase) {
        const phaseNames = { early: 'Early Game', mid: 'Mid Game', late: 'Late Game' };
        addNotification({
          type: 'info',
          title: 'Nueva fase del juego',
          message: `Has entrado en ${phaseNames[currentPhase]}`
        });
        audio.playPhaseChange();
      }
      previousPhaseRef.current = currentPhase;
    }
  }, [gameState, matchData, getGamePhase, addNotification, audio]);

  // Cleanup notification timers on unmount
  useEffect(() => {
    return () => {
      notificationTimersRef.current.forEach(clearTimeout);
      notificationTimersRef.current = [];
    };
  }, []);

  // Get recent match history
  const getRecentMatches = useCallback(() => {
    try {
      return JSON.parse(localStorage.getItem(LAST_MATCH_KEY) || '[]');
    } catch (e) {
      return [];
    }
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
  };
}
