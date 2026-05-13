// ── Deadlock API Wrapper ──
// Community API: https://api.deadlock-api.com
// Assets API: https://assets.deadlock-api.com
//
// All fetch infrastructure (caching, dedup, retry, offline) lives in ./apiCore.js.

import { API_BASE, ASSETS_BASE, apiFetch, isOnline, getCacheKey, getCachedData, getCacheTimestamp, getAllCachedData, invalidateCache, clearAllCache, getApiVersion } from './apiCore';

// Re-export cache utilities
export { getCacheKey, getCachedData, getCacheTimestamp, getAllCachedData, invalidateCache, clearAllCache, getApiVersion };
export { isOnline };

// ── Assets API ──

export async function getHeroes(opts = {}) {
  return apiFetch(`${ASSETS_BASE}/v2/heroes?language=english`, opts);
}

export async function getItems(opts = {}) {
  return apiFetch(`${ASSETS_BASE}/v2/items?language=english`, opts);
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
  return apiFetch(`${API_BASE}/v1/analytics/hero-stats/history?hero_id=${heroId}`, opts);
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

export async function getKillDeathStats(params = {}, opts = {}) {
  const query = new URLSearchParams(params).toString();
  return apiFetch(`${API_BASE}/v1/analytics/kill-death-stats${query ? '?' + query : ''}`, opts);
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

export async function getMMRDistribution(opts = {}) {
  return apiFetch(`${API_BASE}/v1/players/mmr/distribution`, opts);
}

export async function getPlayerEnemyStats(accountId, opts = {}) {
  return apiFetch(`${API_BASE}/v1/players/${accountId}/enemy-stats`, opts);
}

export async function getPlayerMateStats(accountId, opts = {}) {
  return apiFetch(`${API_BASE}/v1/players/${accountId}/mate-stats`, opts);
}

// ── Leaderboard ──

export async function getLeaderboard(region = 'Europe', opts = {}) {
  return apiFetch(`${API_BASE}/v1/leaderboard/${region}`, opts);
}

export async function getLeaderboardByHero(region = 'Europe', heroId, opts = {}) {
  return apiFetch(`${API_BASE}/v1/leaderboard/${region}/${heroId}`, opts);
}

// ── Matches ──

export async function getActiveMatches(opts = {}) {
  return apiFetch(`${API_BASE}/v1/matches/active`, opts);
}

export async function getMatchLiveUrl(matchId, opts = {}) {
  return apiFetch(`${API_BASE}/v1/matches/${matchId}/live/url`, opts);
}
