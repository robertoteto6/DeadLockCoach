import { API_BASE, ASSETS_BASE } from "./config";
import {
  clearAllCache,
  getAllCachedData,
  getCachedData,
  getCacheKey,
  getCacheTimestamp,
  invalidateCache,
} from "./cache";
import { getApiVersion, isOnline, requestJson, setApiVersion } from "./client";

export { API_BASE, ASSETS_BASE };
export {
  clearAllCache,
  getAllCachedData,
  getCachedData,
  getCacheKey,
  getCacheTimestamp,
  getApiVersion,
  invalidateCache,
  isOnline,
  setApiVersion,
};

export const apiFetch = requestJson;
