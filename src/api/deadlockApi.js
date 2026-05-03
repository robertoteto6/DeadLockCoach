// ── Deadlock API Wrapper ──
// Community API: https://api.deadlock-api.com
// Assets API: https://assets.deadlock-api.com

const API_BASE = 'https://api.deadlock-api.com';
const ASSETS_BASE = 'https://assets.deadlock-api.com';
const CACHE_KEY_PREFIX = 'deadlockcoach_cache_';
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

function getCacheKey(url) {
  return CACHE_KEY_PREFIX + btoa(url);
}

function getCachedData(key) {
  try {
    const cached = localStorage.getItem(key);
    if (!cached) return null;
    
    const entry = JSON.parse(cached);
    if (Date.now() - entry.timestamp < CACHE_TTL) {
      return entry.data;
    }
    
    // Cache expired, remove it
    localStorage.removeItem(key);
    return null;
  } catch (e) {
    console.error('Failed to read from cache:', e);
    return null;
  }
}

function setCachedData(key, data) {
  try {
    const entry = { data, timestamp: Date.now() };
    localStorage.setItem(key, JSON.stringify(entry));
  } catch (e) {
    console.error('Failed to write to cache:', e);
    // If localStorage is full, try to clear old entries
    try {
      clearExpiredCache();
      localStorage.setItem(key, JSON.stringify({ data, timestamp: Date.now() }));
    } catch (e2) {
      console.error('Failed to write to cache after cleanup:', e2);
    }
  }
}

function clearExpiredCache() {
  try {
    const keys = Object.keys(localStorage);
    keys.forEach(key => {
      if (key.startsWith(CACHE_KEY_PREFIX)) {
        try {
          const cached = localStorage.getItem(key);
          if (cached) {
            const entry = JSON.parse(cached);
            if (Date.now() - entry.timestamp >= CACHE_TTL) {
              localStorage.removeItem(key);
            }
          }
        } catch (e) {
          // Invalid cache entry, remove it
          localStorage.removeItem(key);
        }
      }
    });
  } catch (e) {
    console.error('Failed to clear expired cache:', e);
  }
}

export function getCacheTimestamp(url) {
  try {
    const cached = localStorage.getItem(getCacheKey(url));
    if (!cached) return null;
    const entry = JSON.parse(cached);
    return entry?.timestamp || null;
  } catch (e) {
    return null;
  }
}

async function apiFetch(url, options = {}, retryCount = 0) {
  const MAX_RETRIES = 3;
  const RETRY_DELAY_BASE = 1000; // 1 second

  const cacheKey = getCacheKey(url);
  const cached = getCachedData(cacheKey);
  if (cached) return cached;

  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        'Accept': 'application/json',
        ...options.headers,
      },
    });

    if (!response.ok) {
      // Retry on server errors (500+) and rate limits (429)
      if ((response.status >= 500 || response.status === 429) && retryCount < MAX_RETRIES) {
        const delay = RETRY_DELAY_BASE * Math.pow(2, retryCount);
        console.warn(`Retry ${retryCount + 1}/${MAX_RETRIES} for ${url} after ${delay}ms`);
        await new Promise(resolve => setTimeout(resolve, delay));
        return apiFetch(url, options, retryCount + 1);
      }

      let errorMessage = 'Error al conectar con la API';
      
      if (response.status === 404) {
        errorMessage = 'Recurso no encontrado';
      } else if (response.status === 429) {
        errorMessage = 'Demasiadas solicitudes. Por favor, espera unos minutos.';
      } else if (response.status === 500) {
        errorMessage = 'Error del servidor. Inténtalo de nuevo más tarde.';
      } else if (response.status >= 400 && response.status < 500) {
        errorMessage = `Error de solicitud (${response.status})`;
      } else {
        errorMessage = `Error: ${response.status} ${response.statusText}`;
      }
      
      throw new Error(errorMessage);
    }

    const data = await response.json();
    setCachedData(cacheKey, data);
    return data;
  } catch (error) {
    // Don't retry if it was manually aborted
    if (error.name === 'AbortError') {
      throw error;
    }

    // Retry on network errors
    if (retryCount < MAX_RETRIES && (error.name === 'TypeError' || error.message === 'Failed to fetch')) {
      const delay = RETRY_DELAY_BASE * Math.pow(2, retryCount);
      console.warn(`Network retry ${retryCount + 1}/${MAX_RETRIES} for ${url} after ${delay}ms`);
      await new Promise(resolve => setTimeout(resolve, delay));
      return apiFetch(url, options, retryCount + 1);
    }

    console.error(`Failed to fetch ${url}:`, error);
    
    // Provide more specific error messages for network errors
    if (error.name === 'TypeError' && error.message === 'Failed to fetch') {
      // Try to return cached data even if expired when offline
      try {
        const fallbackCached = localStorage.getItem(cacheKey);
        if (fallbackCached) {
          const entry = JSON.parse(fallbackCached);
          console.log('Returning cached data in offline mode');
          return { ...entry.data, _offline: true, _cached: true };
        }
      } catch (e) {
        // Ignore cache read errors
      }
      throw new Error('No hay conexión a internet. Por favor, verifica tu conexión.');
    }
    
    throw error;
  }
}

// Check if currently online
export function isOnline() {
  return navigator.onLine;
}

// Get all cached data for offline mode
export function getAllCachedData() {
  try {
    const cachedData = {};
    const keys = Object.keys(localStorage);
    keys.forEach(key => {
      if (key.startsWith(CACHE_KEY_PREFIX)) {
        try {
          const cached = localStorage.getItem(key);
          if (cached) {
            const entry = JSON.parse(cached);
            cachedData[key] = entry.data;
          }
        } catch (e) {
          // Invalid entry, skip
        }
      }
    });
    return cachedData;
  } catch (e) {
    console.error('Failed to get all cached data:', e);
    return {};
  }
}

// ── Assets API ──

export async function getHeroes() {
  return apiFetch(`${ASSETS_BASE}/v2/heroes?language=english`);
}

export async function getItems() {
  return apiFetch(`${ASSETS_BASE}/v2/items?language=english`);
}

export async function getRanks() {
  return apiFetch(`${ASSETS_BASE}/v2/ranks`);
}

// Hero image URL helper
export function getHeroImageUrl(heroId) {
  return `${ASSETS_BASE}/v2/heroes/${heroId}/portrait`;
}

export function getHeroIconUrl(heroId) {
  return `${ASSETS_BASE}/v2/heroes/${heroId}/icon`;
}

export function getItemImageUrl(itemId) {
  return `${ASSETS_BASE}/v2/items/${itemId}/image`;
}

// ── Hero History API ──

export async function getHeroWinRateHistory(heroId) {
  // Production endpoint placeholder for hero win rate history over time
  // The deadlock-api.com does not currently expose per-hero historical win rate series.
  // When the endpoint becomes available, replace the fallback below with:
  // return apiFetch(`${API_BASE}/v1/analytics/hero-stats/history?hero_id=${heroId}`);
  try {
    const response = await apiFetch(`${API_BASE}/v1/analytics/hero-stats/history?hero_id=${heroId}`);
    if (Array.isArray(response)) return response;
    return [];
  } catch (e) {
    // Gracefully degrade: return empty history so the UI shows a "no data" placeholder
    // instead of crashing or showing fake random data.
    console.warn('Hero win rate history endpoint unavailable, returning empty:', e.message);
    return [];
  }
}

// ── Analytics API ──

export async function getHeroStats(params = {}) {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`${API_BASE}/v1/analytics/hero-stats${query ? '?' + query : ''}`);
}

export async function getHeroCounterStats(params = {}) {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`${API_BASE}/v1/analytics/hero-counter-stats${query ? '?' + query : ''}`);
}

export async function getHeroSynergyStats(params = {}) {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`${API_BASE}/v1/analytics/hero-synergy-stats${query ? '?' + query : ''}`);
}

export async function getItemStats(params = {}) {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`${API_BASE}/v1/analytics/item-stats${query ? '?' + query : ''}`);
}

export async function getAbilityOrderStats(heroId, params = {}) {
  const query = new URLSearchParams({ hero_id: heroId, ...params }).toString();
  return apiFetch(`${API_BASE}/v1/analytics/ability-order-stats?${query}`);
}

export async function getHeroBanStats(params = {}) {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`${API_BASE}/v1/analytics/hero-ban-stats${query ? '?' + query : ''}`);
}

export async function getBadgeDistribution(params = {}) {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`${API_BASE}/v1/analytics/badge-distribution${query ? '?' + query : ''}`);
}

export async function getGameStats(params = {}) {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`${API_BASE}/v1/analytics/game-stats${query ? '?' + query : ''}`);
}

// ── Builds API ──

export async function searchBuilds(params = {}) {
  const query = new URLSearchParams({
    sort_by: 'weekly_favorites',
    sort_direction: 'desc',
    only_latest: true,
    limit: 20,
    ...params,
  }).toString();
  return apiFetch(`${API_BASE}/v1/builds?${query}`);
}

// ── Player API ──

export async function getPlayerMatchHistory(accountId) {
  return apiFetch(`${API_BASE}/v1/players/${accountId}/match-history`);
}

export async function getPlayerHeroStats(accountIds, params = {}) {
  const query = new URLSearchParams({ account_ids: accountIds, ...params }).toString();
  return apiFetch(`${API_BASE}/v1/players/hero-stats?${query}`);
}

export async function getPlayerMMRHistory(accountId) {
  return apiFetch(`${API_BASE}/v1/players/${accountId}/mmr-history`);
}

export async function searchSteamPlayer(query) {
  return apiFetch(`${API_BASE}/v1/players/steam-search?search_query=${encodeURIComponent(query)}`);
}

export async function getSteamProfiles(accountIds) {
  const query = new URLSearchParams({ account_ids: accountIds }).toString();
  return apiFetch(`${API_BASE}/v1/players/steam?${query}`);
}

// ── Match API ──

export async function getMatchMetadata(matchId) {
  return apiFetch(`${API_BASE}/v1/matches/${matchId}/metadata`);
}

// ── Patches ──

export async function getPatches() {
  return apiFetch(`${API_BASE}/v1/patches`);
}

// ── Leaderboard ──

export async function getLeaderboard(region = 'Europe') {
  return apiFetch(`${API_BASE}/v1/leaderboard/${region}`);
}

export async function getLeaderboardRaw(region = 'Europe') {
  return apiFetch(`${API_BASE}/v1/leaderboard/${region}/raw`);
}

export async function getLeaderboardByHero(region = 'Europe', heroId) {
  return apiFetch(`${API_BASE}/v1/leaderboard/${region}/${heroId}`);
}

export async function getLeaderboardByHeroRaw(region = 'Europe', heroId) {
  return apiFetch(`${API_BASE}/v1/leaderboard/${region}/${heroId}/raw`);
}

// ── Analytics Extended ──

export async function getBuildItemStats(params = {}) {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`${API_BASE}/v1/analytics/build-item-stats${query ? '?' + query : ''}`);
}

export async function getHeroBuildStats(heroId, params = {}) {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`${API_BASE}/v1/analytics/hero-build-stats/${heroId}${query ? '?' + query : ''}`);
}

export async function getHeroCombStats(params = {}) {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`${API_BASE}/v1/analytics/hero-comb-stats${query ? '?' + query : ''}`);
}

export async function getItemPermutationStats(params = {}) {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`${API_BASE}/v1/analytics/item-permutation-stats${query ? '?' + query : ''}`);
}

export async function getKillDeathStats(params = {}) {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`${API_BASE}/v1/analytics/kill-death-stats${query ? '?' + query : ''}`);
}

export async function getPlayerPerformanceCurve(params = {}) {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`${API_BASE}/v1/analytics/player-performance-curve${query ? '?' + query : ''}`);
}

export async function getPlayerStatsMetrics(params = {}) {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`${API_BASE}/v1/analytics/player-stats/metrics${query ? '?' + query : ''}`);
}

export async function getScoreboardHeroes(params = {}) {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`${API_BASE}/v1/analytics/scoreboards/heroes${query ? '?' + query : ''}`);
}

export async function getScoreboardPlayers(params = {}) {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`${API_BASE}/v1/analytics/scoreboards/players${query ? '?' + query : ''}`);
}

// ── Matches Extended ──

export async function getActiveMatches() {
  return apiFetch(`${API_BASE}/v1/matches/active`);
}

export async function getActiveMatchesRaw() {
  return apiFetch(`${API_BASE}/v1/matches/active/raw`);
}

export async function getRecentlyFetchedMatches() {
  return apiFetch(`${API_BASE}/v1/matches/recently-fetched`);
}

export async function getMatchMetadataRaw(matchId) {
  return apiFetch(`${API_BASE}/v1/matches/${matchId}/metadata/raw`);
}

export async function getMatchSalts(matchId) {
  return apiFetch(`${API_BASE}/v1/matches/${matchId}/salts`);
}

export async function getMatchLiveUrl(matchId) {
  return apiFetch(`${API_BASE}/v1/matches/${matchId}/live/url`);
}

// ── Players Extended ──

export async function getPlayerMMR(accountId) {
  return apiFetch(`${API_BASE}/v1/players/${accountId}/mmr`);
}

export async function getPlayerMMRByHero(accountId, heroId) {
  return apiFetch(`${API_BASE}/v1/players/${accountId}/mmr/${heroId}`);
}

export async function getMMRDistribution() {
  return apiFetch(`${API_BASE}/v1/players/mmr/distribution`);
}

export async function getMMRDistributionByHero(heroId) {
  return apiFetch(`${API_BASE}/v1/players/mmr/distribution/${heroId}`);
}

export async function getPlayerAccountStats(accountId) {
  return apiFetch(`${API_BASE}/v1/players/${accountId}/account-stats`);
}

export async function getPlayerCard(accountId) {
  return apiFetch(`${API_BASE}/v1/players/${accountId}/card`);
}

export async function getPlayerEnemyStats(accountId) {
  return apiFetch(`${API_BASE}/v1/players/${accountId}/enemy-stats`);
}

export async function getPlayerMateStats(accountId) {
  return apiFetch(`${API_BASE}/v1/players/${accountId}/mate-stats`);
}

export async function getPlayerMMRHistoryByHero(accountId, heroId) {
  return apiFetch(`${API_BASE}/v1/players/${accountId}/mmr-history/${heroId}`);
}

// ── Info & System ──

export async function getApiInfo() {
  return apiFetch(`${API_BASE}/v1/info`);
}

export async function getApiHealth() {
  return apiFetch(`${API_BASE}/v1/info/health`);
}

export async function getPatchBigDays() {
  return apiFetch(`${API_BASE}/v1/patches/big-days`);
}

// ── Commands ──

export async function resolveCommand(text) {
  return apiFetch(`${API_BASE}/v1/commands/resolve?command=${encodeURIComponent(text)}`);
}

export async function getAvailableVariables() {
  return apiFetch(`${API_BASE}/v1/commands/variables/available`);
}

export async function resolveVariable(text) {
  return apiFetch(`${API_BASE}/v1/commands/variables/resolve?text=${encodeURIComponent(text)}`);
}

export async function getWidgetVersions() {
  return apiFetch(`${API_BASE}/v1/commands/widgets/versions`);
}
