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
  CACHE_EVENT_NAME,
  clearAllCache,
  getAllCachedData,
  getCachedData,
  getCacheKey,
  getCacheSummary,
  getCacheTimestamp,
  invalidateCache,
} from "./cache";
import { getMatchCount, normalizeTimestamp } from "../utils/shared";

type QueryParams = Record<string, unknown>;
type RequestOpts = ApiRequestOptions & { params?: QueryParams };

type HeroLike = {
  images?: {
    icon_hero_card?: string;
    icon_hero_card_webp?: string;
    icon_image_small?: string;
    icon_image_small_webp?: string;
  };
};

type ItemLike = {
  image?: string;
  image_webp?: string;
};

export {
  API_BASE,
  ASSETS_BASE,
  CACHE_EVENT_NAME,
  clearAllCache,
  getAllCachedData,
  getApiVersion,
  getCachedData,
  getCacheKey,
  getCacheSummary,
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

export function getHeroImageUrl(hero: HeroLike | null | undefined) {
  return hero?.images?.icon_hero_card_webp || hero?.images?.icon_hero_card || null;
}

export function getHeroIconUrl(hero: HeroLike | null | undefined) {
  return hero?.images?.icon_image_small_webp || hero?.images?.icon_image_small || null;
}

export function getItemImageUrl(item: ItemLike | null | undefined) {
  return item?.image_webp || item?.image || null;
}

export async function getHeroWinRateHistory(heroId: string | number, opts: RequestOpts = {}) {
  const targetHeroId = typeof heroId === "string" ? parseInt(heroId, 10) : heroId;
  const { params, ...requestOpts } = opts;

  const allStats = await endpoint<any[]>(
    API_BASE,
    "analytics.heroStats",
    "/v1/analytics/hero-stats",
    { bucket: "start_time_day", hero_id: targetHeroId, ...params },
    requestOpts
  );

  if (!allStats || !Array.isArray(allStats)) {
    return [];
  }

  return allStats
    .filter(
      (item: any) => item && Number(item.hero_id) === Number(targetHeroId) && getMatchCount(item) > 0
    )
    .map((item: any) => {
      const matches = getMatchCount(item);
      return {
        ...item,
        winRate: matches > 0 ? ((Number(item.wins) || 0) / matches) * 100 : 0,
        date: new Date(normalizeTimestamp(item.bucket)).toISOString().split("T")[0],
      };
    })
    .sort((a: any, b: any) => a.bucket - b.bucket);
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

export async function getActiveMatches(params: QueryParams = {}, opts: RequestOpts = {}) {
  return endpoint(API_BASE, "matches.active", "/v1/matches/active", params, opts);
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

export async function getHeroBanStats(params: QueryParams = {}, opts: RequestOpts = {}) {
  return endpoint(API_BASE, "analytics.heroBanStats", "/v1/analytics/hero-ban-stats", params, opts);
}

export async function getHeroBuildStats(heroId: string | number, params: QueryParams = {}, opts: RequestOpts = {}) {
  return endpoint(
    API_BASE,
    "analytics.heroBuildStats",
    `/v1/analytics/hero-build-stats/${pathParam(heroId)}`,
    params,
    opts
  );
}

export async function getHeroCombStats(params: QueryParams = {}, opts: RequestOpts = {}) {
  return endpoint(API_BASE, "analytics.heroCombStats", "/v1/analytics/hero-comb-stats", params, opts);
}

export async function getItemPermutationStats(params: QueryParams = {}, opts: RequestOpts = {}) {
  return endpoint(
    API_BASE,
    "analytics.itemPermutationStats",
    "/v1/analytics/item-permutation-stats",
    params,
    opts
  );
}

export async function getBadgeDistribution(params: QueryParams = {}, opts: RequestOpts = {}) {
  return endpoint(API_BASE, "analytics.badgeDistribution", "/v1/analytics/badge-distribution", params, opts);
}

export async function getGameStats(params: QueryParams = {}, opts: RequestOpts = {}) {
  return endpoint(API_BASE, "analytics.gameStats", "/v1/analytics/game-stats", params, opts);
}

export async function getPlayerRankPredict(accountId: string | number, opts: RequestOpts = {}) {
  return endpoint(
    API_BASE,
    "players.rankPredict",
    `/v1/players/${pathParam(accountId)}/rank-predict`,
    undefined,
    opts
  );
}

export function getPlayerRankPredictImageUrl(accountId: string | number) {
  return buildUrl(API_BASE, `/v1/players/${pathParam(accountId)}/rank-predict/image`);
}

export async function getPlayerAccountStats(accountId: string | number, opts: RequestOpts = {}) {
  return endpoint(
    API_BASE,
    "players.accountStats",
    `/v1/players/${pathParam(accountId)}/account-stats`,
    undefined,
    opts
  );
}

export async function getPlayerCard(accountId: string | number, opts: RequestOpts = {}) {
  return endpoint(
    API_BASE,
    "players.card",
    `/v1/players/${pathParam(accountId)}/card`,
    undefined,
    opts
  );
}

export async function getPlayerHeroMMRHistory(
  accountId: string | number,
  heroId: string | number,
  opts: RequestOpts = {}
) {
  return endpoint(
    API_BASE,
    "players.heroMMRHistory",
    `/v1/players/${pathParam(accountId)}/mmr-history/${pathParam(heroId)}`,
    undefined,
    opts
  );
}

export async function getHeroMMRDistribution(heroId: string | number, opts: RequestOpts = {}) {
  const { params, ...requestOpts } = opts;
  return endpoint(
    API_BASE,
    "players.heroMMRDistribution",
    `/v1/players/mmr/distribution/${pathParam(heroId)}`,
    params,
    requestOpts
  );
}

export async function getPatchesBigDays(opts: RequestOpts = {}) {
  return endpoint(API_BASE, "patches.bigDays", "/v1/patches/big-days", undefined, opts);
}
