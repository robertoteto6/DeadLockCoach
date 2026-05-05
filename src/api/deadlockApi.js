// ── Deadlock API Wrapper ──
// Community API: https://api.deadlock-api.com
// Assets API: https://assets.deadlock-api.com

const API_BASE = 'https://api.deadlock-api.com';
const ASSETS_BASE = 'https://assets.deadlock-api.com';
const CACHE_KEY_PREFIX = 'deadlockcoach_cache_';
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

function simpleHash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(31, h) + str.charCodeAt(i);
    h = h | 0;
  }
  return (h >>> 0).toString(16);
}

export function getCacheKey(url) {
  return CACHE_KEY_PREFIX + simpleHash(url);
}

export function getCachedData(key) {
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
      } catch {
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
  } catch {
    return null;
  }
}

const pendingRequests = new Map();

async function apiFetch(url, options = {}, retryCount = 0) {
  const MAX_RETRIES = 3;
  const RETRY_DELAY_BASE = 1000; // 1 second

  const { skipCache, ...fetchOptions } = options;
  const cacheKey = getCacheKey(url);

  if (!skipCache) {
    const cached = getCachedData(cacheKey);
    if (cached) return cached;
  }

  // Deduplicate in-flight requests
  if (!skipCache && pendingRequests.has(url)) {
    return pendingRequests.get(url);
  }

  const requestPromise = (async () => {
    try {
      const response = await fetch(url, {
      ...fetchOptions,
      headers: {
        'Accept': 'application/json',
        ...fetchOptions.headers,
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
    if (!skipCache) {
      setCachedData(cacheKey, data);
    }
    return data;
  } catch (error) {
    // Don't retry if it was manually aborted
    if (error.name === 'AbortError') {
      throw error;
    }

    console.error(`Failed to fetch ${url}:`, error);

    // Provide more specific error messages for network errors
    if (error.name === 'TypeError' && (error.message === 'Failed to fetch' || !navigator.onLine)) {
      // Try to return cached data even if expired when offline
      if (!skipCache) {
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
      }
      throw new Error('No hay conexión a internet. Por favor, verifica tu conexión.', { cause: error });
    }

    throw error;
  }
})();

  if (!skipCache) {
    pendingRequests.set(url, requestPromise);
    requestPromise.finally(() => {
      pendingRequests.delete(url);
    }).catch(() => {});
  }

  return requestPromise;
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

export async function getHeroes(opts = {}) {
  return apiFetch(`${ASSETS_BASE}/v2/heroes?language=english`, opts);
}

export async function getItems(opts = {}) {
  return apiFetch(`${ASSETS_BASE}/v2/items?language=english`, opts);
}

export async function getRanks(opts = {}) {
  return apiFetch(`${ASSETS_BASE}/v2/ranks`, opts);
}

// Hero image URL helper (extracts from hero object since API v2 embeds full URLs)
export function getHeroImageUrl(hero) {
  return hero?.images?.icon_hero_card || hero?.images?.icon_hero_card_webp || null;
}

export function getHeroIconUrl(hero) {
  return hero?.images?.icon_image_small || hero?.images?.icon_image_small_webp || null;
}

// Item image URL helper (extracts from item object since API v2 embeds full URLs)
export function getItemImageUrl(item) {
  return item?.image || item?.image_webp || null;
}

// ── Hero History API ──

export async function getHeroWinRateHistory(heroId, opts = {}) {
  try {
    const response = await apiFetch(`${API_BASE}/v1/analytics/hero-stats/history?hero_id=${heroId}`, opts);
    if (Array.isArray(response)) return response;
    return [];
  } catch (e) {
    console.warn('Hero win rate history endpoint unavailable, returning empty:', e.message);
    return [];
  }
}

// ── Analytics API ──

export async function getHeroStats(params = {}, opts = {}) {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`${API_BASE}/v1/analytics/hero-stats${query ? '?' + query : ''}`, opts);
}

export async function getHeroCounterStats(params = {}, opts = {}) {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`${API_BASE}/v1/analytics/hero-counter-stats${query ? '?' + query : ''}`, opts);
}

export async function getHeroSynergyStats(params = {}, opts = {}) {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`${API_BASE}/v1/analytics/hero-synergy-stats${query ? '?' + query : ''}`, opts);
}

export async function getItemStats(params = {}, opts = {}) {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`${API_BASE}/v1/analytics/item-stats${query ? '?' + query : ''}`, opts);
}

export async function getAbilityOrderStats(heroId, params = {}, opts = {}) {
  const query = new URLSearchParams({ hero_id: heroId, ...params }).toString();
  return apiFetch(`${API_BASE}/v1/analytics/ability-order-stats?${query}`, opts);
}

export async function getHeroBanStats(params = {}, opts = {}) {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`${API_BASE}/v1/analytics/hero-ban-stats${query ? '?' + query : ''}`, opts);
}

export async function getBadgeDistribution(params = {}, opts = {}) {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`${API_BASE}/v1/analytics/badge-distribution${query ? '?' + query : ''}`, opts);
}

export async function getGameStats(params = {}, opts = {}) {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`${API_BASE}/v1/analytics/game-stats${query ? '?' + query : ''}`, opts);
}

// ── Builds API ──

export async function searchBuilds(params = {}, opts = {}) {
  const query = new URLSearchParams({
    sort_by: 'weekly_favorites',
    sort_direction: 'desc',
    only_latest: true,
    limit: 20,
    ...params,
  }).toString();
  return apiFetch(`${API_BASE}/v1/builds?${query}`, opts);
}

// ── Player API ──

export async function getPlayerMatchHistory(accountId, opts = {}) {
  const { params, ...fetchOpts } = opts;
  const query = params ? '?' + new URLSearchParams(params).toString() : '';
  return apiFetch(`${API_BASE}/v1/players/${accountId}/match-history${query}`, fetchOpts);
}

export async function getPlayerHeroStats(accountIds, params = {}, opts = {}) {
  const query = new URLSearchParams({ account_ids: accountIds, ...params }).toString();
  return apiFetch(`${API_BASE}/v1/players/hero-stats?${query}`, opts);
}

export async function getPlayerMMRHistory(accountId, opts = {}) {
  return apiFetch(`${API_BASE}/v1/players/${accountId}/mmr-history`, opts);
}

export async function searchSteamPlayer(query, opts = {}) {
  return apiFetch(`${API_BASE}/v1/players/steam-search?search_query=${encodeURIComponent(query)}`, opts);
}

export async function getSteamProfiles(accountIds, opts = {}) {
  const query = new URLSearchParams({ account_ids: accountIds }).toString();
  return apiFetch(`${API_BASE}/v1/players/steam?${query}`, opts);
}

export async function getMatchMetadata(matchId, opts = {}) {
  return apiFetch(`${API_BASE}/v1/matches/${matchId}/metadata`, opts);
}

export async function getPatches(opts = {}) {
  return apiFetch(`${API_BASE}/v1/patches`, opts);
}

// ── Leaderboard ──

export async function getLeaderboard(region = 'Europe', opts = {}) {
  return apiFetch(`${API_BASE}/v1/leaderboard/${region}`, opts);
}

export async function getLeaderboardRaw(region = 'Europe', opts = {}) {
  return apiFetch(`${API_BASE}/v1/leaderboard/${region}/raw`, opts);
}

export async function getLeaderboardByHero(region = 'Europe', heroId, opts = {}) {
  return apiFetch(`${API_BASE}/v1/leaderboard/${region}/${heroId}`, opts);
}

export async function getLeaderboardByHeroRaw(region = 'Europe', heroId, opts = {}) {
  return apiFetch(`${API_BASE}/v1/leaderboard/${region}/${heroId}/raw`, opts);
}

// ── Analytics Extended ──

export async function getBuildItemStats(params = {}, opts = {}) {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`${API_BASE}/v1/analytics/build-item-stats${query ? '?' + query : ''}`, opts);
}

export async function getHeroBuildStats(heroId, params = {}, opts = {}) {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`${API_BASE}/v1/analytics/hero-build-stats/${heroId}${query ? '?' + query : ''}`, opts);
}

export async function getHeroCombStats(params = {}, opts = {}) {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`${API_BASE}/v1/analytics/hero-comb-stats${query ? '?' + query : ''}`, opts);
}

export async function getItemPermutationStats(params = {}, opts = {}) {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`${API_BASE}/v1/analytics/item-permutation-stats${query ? '?' + query : ''}`, opts);
}

export async function getKillDeathStats(params = {}, opts = {}) {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`${API_BASE}/v1/analytics/kill-death-stats${query ? '?' + query : ''}`, opts);
}

export async function getPlayerPerformanceCurve(params = {}, opts = {}) {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`${API_BASE}/v1/analytics/player-performance-curve${query ? '?' + query : ''}`, opts);
}

export async function getPlayerStatsMetrics(params = {}, opts = {}) {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`${API_BASE}/v1/analytics/player-stats/metrics${query ? '?' + query : ''}`, opts);
}

export async function getScoreboardHeroes(params = {}, opts = {}) {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`${API_BASE}/v1/analytics/scoreboards/heroes${query ? '?' + query : ''}`, opts);
}

export async function getScoreboardPlayers(params = {}, opts = {}) {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`${API_BASE}/v1/analytics/scoreboards/players${query ? '?' + query : ''}`, opts);
}

// ── Matches Extended ──

export async function getActiveMatches(opts = {}) {
  return apiFetch(`${API_BASE}/v1/matches/active`, opts);
}

export async function getActiveMatchesRaw(opts = {}) {
  return apiFetch(`${API_BASE}/v1/matches/active/raw`, opts);
}

export async function getRecentlyFetchedMatches(opts = {}) {
  return apiFetch(`${API_BASE}/v1/matches/recently-fetched`, opts);
}

export async function getMatchMetadataRaw(matchId, opts = {}) {
  return apiFetch(`${API_BASE}/v1/matches/${matchId}/metadata/raw`, opts);
}

export async function getMatchSalts(matchId, opts = {}) {
  return apiFetch(`${API_BASE}/v1/matches/${matchId}/salts`, opts);
}

export async function getMatchLiveUrl(matchId, opts = {}) {
  return apiFetch(`${API_BASE}/v1/matches/${matchId}/live/url`, opts);
}

// ── Players Extended ──

export async function getPlayerMMR(accountId, opts = {}) {
  return apiFetch(`${API_BASE}/v1/players/${accountId}/mmr`, opts);
}

export async function getPlayerMMRByHero(accountId, heroId, opts = {}) {
  return apiFetch(`${API_BASE}/v1/players/${accountId}/mmr/${heroId}`, opts);
}

export async function getMMRDistribution(opts = {}) {
  return apiFetch(`${API_BASE}/v1/players/mmr/distribution`, opts);
}

export async function getMMRDistributionByHero(heroId, opts = {}) {
  return apiFetch(`${API_BASE}/v1/players/mmr/distribution/${heroId}`, opts);
}

export async function getPlayerAccountStats(accountId, opts = {}) {
  return apiFetch(`${API_BASE}/v1/players/${accountId}/account-stats`, opts);
}

export async function getPlayerCard(accountId, opts = {}) {
  return apiFetch(`${API_BASE}/v1/players/${accountId}/card`, opts);
}

export async function getPlayerEnemyStats(accountId, opts = {}) {
  return apiFetch(`${API_BASE}/v1/players/${accountId}/enemy-stats`, opts);
}

export async function getPlayerMateStats(accountId, opts = {}) {
  return apiFetch(`${API_BASE}/v1/players/${accountId}/mate-stats`, opts);
}

export async function getPlayerMMRHistoryByHero(accountId, heroId, opts = {}) {
  return apiFetch(`${API_BASE}/v1/players/${accountId}/mmr-history/${heroId}`, opts);
}

// ── Info & System ──

export async function getApiInfo(opts = {}) {
  return apiFetch(`${API_BASE}/v1/info`, opts);
}

export async function getApiHealth(opts = {}) {
  return apiFetch(`${API_BASE}/v1/info/health`, opts);
}

export async function getPatchBigDays(opts = {}) {
  return apiFetch(`${API_BASE}/v1/patches/big-days`, opts);
}

// ── Commands ──

export async function resolveCommand(text, opts = {}) {
  return apiFetch(`${API_BASE}/v1/commands/resolve?command=${encodeURIComponent(text)}`, opts);
}

export async function getAvailableVariables(opts = {}) {
  return apiFetch(`${API_BASE}/v1/commands/variables/available`, opts);
}

export async function resolveVariable(text, opts = {}) {
  return apiFetch(`${API_BASE}/v1/commands/variables/resolve?text=${encodeURIComponent(text)}`, opts);
}

export async function getWidgetVersions(opts = {}) {
  return apiFetch(`${API_BASE}/v1/commands/widgets/versions`, opts);
}
