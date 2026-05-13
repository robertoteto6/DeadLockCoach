import { API_BASE, ASSETS_BASE, API_DEFAULTS } from "./config";
import {
  buildUrl,
  getApiVersion,
  isOnline,
  pathParam,
  requestJson,
  type ApiRequestOptions,
} from "./client";
import {
  clearAllCache,
  getAllCachedData,
  getCachedData,
  getCacheKey,
  getCacheTimestamp,
  invalidateCache,
} from "./cache";

type QueryParams = Record<string, unknown>;
type RequestOpts = ApiRequestOptions & { params?: QueryParams };

export {
  API_BASE,
  ASSETS_BASE,
  clearAllCache,
  getAllCachedData,
  getApiVersion,
  getCachedData,
  getCacheKey,
  getCacheTimestamp,
  invalidateCache,
  isOnline,
};

function endpoint<T>(
  base: string,
  endpointKey: string,
  path: string,
  params?: QueryParams,
  opts: RequestOpts = {}
) {
  const { params: optionParams, ...requestOptions } = opts;
  const url = buildUrl(base, path, { ...params, ...optionParams });
  return requestJson<T>(url, {
    cacheTtlMs: API_DEFAULTS.cacheTtlMs,
    cacheTags: [endpointKey.split(".")[0], endpointKey],
    endpointKey,
    ...requestOptions,
  });
}

export async function getHeroes(opts: RequestOpts = {}) {
  return endpoint(ASSETS_BASE, "assets.heroes", "/v2/heroes", { language: "english" }, opts);
}

export async function getItems(opts: RequestOpts = {}) {
  return endpoint(ASSETS_BASE, "assets.items", "/v2/items", { language: "english" }, opts);
}

export function getHeroImageUrl(hero: any) {
  return hero?.images?.icon_hero_card || hero?.images?.icon_hero_card_webp || null;
}

export function getHeroIconUrl(hero: any) {
  return hero?.images?.icon_image_small || hero?.images?.icon_image_small_webp || null;
}

export function getItemImageUrl(item: any) {
  return item?.image || item?.image_webp || null;
}

export async function getHeroWinRateHistory(heroId: string | number, opts: RequestOpts = {}) {
  return endpoint(API_BASE, "analytics.heroStatsHistory", "/v1/analytics/hero-stats/history", {
    hero_id: heroId,
  }, opts);
}

export async function getHeroStats(params: QueryParams = {}, opts: RequestOpts = {}) {
  return endpoint(API_BASE, "analytics.heroStats", "/v1/analytics/hero-stats", params, opts);
}

export async function getHeroCounterStats(params: QueryParams = {}, opts: RequestOpts = {}) {
  return endpoint(
    API_BASE,
    "analytics.heroCounterStats",
    "/v1/analytics/hero-counter-stats",
    params,
    opts
  );
}

export async function getHeroSynergyStats(params: QueryParams = {}, opts: RequestOpts = {}) {
  return endpoint(
    API_BASE,
    "analytics.heroSynergyStats",
    "/v1/analytics/hero-synergy-stats",
    params,
    opts
  );
}

export async function getItemStats(params: QueryParams = {}, opts: RequestOpts = {}) {
  return endpoint(API_BASE, "analytics.itemStats", "/v1/analytics/item-stats", params, opts);
}

export async function getAbilityOrderStats(
  heroId: string | number,
  params: QueryParams = {},
  opts: RequestOpts = {}
) {
  return endpoint(
    API_BASE,
    "analytics.abilityOrderStats",
    "/v1/analytics/ability-order-stats",
    { hero_id: heroId, ...params },
    opts
  );
}

export async function getKillDeathStats(params: QueryParams = {}, opts: RequestOpts = {}) {
  return endpoint(
    API_BASE,
    "analytics.killDeathStats",
    "/v1/analytics/kill-death-stats",
    params,
    opts
  );
}

export async function searchBuilds(params: QueryParams = {}, opts: RequestOpts = {}) {
  return endpoint(
    API_BASE,
    "builds.search",
    "/v1/builds",
    {
      sort_by: "weekly_favorites",
      sort_direction: "desc",
      only_latest: true,
      limit: 20,
      ...params,
    },
    opts
  );
}

export async function getPlayerMatchHistory(accountId: string | number, opts: RequestOpts = {}) {
  return endpoint(
    API_BASE,
    "players.matchHistory",
    `/v1/players/${pathParam(accountId)}/match-history`,
    undefined,
    opts
  );
}

export async function getPlayerHeroStats(
  accountIds: string | number | Array<string | number>,
  params: QueryParams = {},
  opts: RequestOpts = {}
) {
  return endpoint(
    API_BASE,
    "players.heroStats",
    "/v1/players/hero-stats",
    { account_ids: accountIds, ...params },
    opts
  );
}

export async function getPlayerMMRHistory(accountId: string | number, opts: RequestOpts = {}) {
  return endpoint(
    API_BASE,
    "players.mmrHistory",
    `/v1/players/${pathParam(accountId)}/mmr-history`,
    undefined,
    opts
  );
}

export async function searchSteamPlayer(query: string, opts: RequestOpts = {}) {
  return endpoint(
    API_BASE,
    "players.steamSearch",
    "/v1/players/steam-search",
    { search_query: query },
    opts
  );
}

export async function getSteamProfiles(
  accountIds: string | number | Array<string | number>,
  opts: RequestOpts = {}
) {
  return endpoint(API_BASE, "players.steamProfiles", "/v1/players/steam", {
    account_ids: accountIds,
  }, opts);
}

export async function getMatchMetadata(matchId: string | number, opts: RequestOpts = {}) {
  return endpoint(
    API_BASE,
    "matches.metadata",
    `/v1/matches/${pathParam(matchId)}/metadata`,
    undefined,
    opts
  );
}

export async function getPatches(opts: RequestOpts = {}) {
  return endpoint(API_BASE, "patches.list", "/v1/patches", undefined, opts);
}

export async function getMMRDistribution(opts: RequestOpts = {}) {
  return endpoint(API_BASE, "players.mmrDistribution", "/v1/players/mmr/distribution", undefined, opts);
}

export async function getPlayerEnemyStats(accountId: string | number, opts: RequestOpts = {}) {
  return endpoint(
    API_BASE,
    "players.enemyStats",
    `/v1/players/${pathParam(accountId)}/enemy-stats`,
    undefined,
    opts
  );
}

export async function getPlayerMateStats(accountId: string | number, opts: RequestOpts = {}) {
  return endpoint(
    API_BASE,
    "players.mateStats",
    `/v1/players/${pathParam(accountId)}/mate-stats`,
    undefined,
    opts
  );
}

export async function getLeaderboard(region = "Europe", opts: RequestOpts = {}) {
  return endpoint(API_BASE, "leaderboard.global", `/v1/leaderboard/${pathParam(region)}`, undefined, opts);
}

export async function getLeaderboardByHero(
  region = "Europe",
  heroId: string | number,
  opts: RequestOpts = {}
) {
  return endpoint(
    API_BASE,
    "leaderboard.hero",
    `/v1/leaderboard/${pathParam(region)}/${pathParam(heroId)}`,
    undefined,
    opts
  );
}

export async function getActiveMatches(opts: RequestOpts = {}) {
  return endpoint(API_BASE, "matches.active", "/v1/matches/active", undefined, opts);
}

export async function getMatchLiveUrl(matchId: string | number, opts: RequestOpts = {}) {
  return endpoint(
    API_BASE,
    "matches.liveUrl",
    `/v1/matches/${pathParam(matchId)}/live/url`,
    undefined,
    opts
  );
}
