export const DEFAULT_API_BASE = "https://api.deadlock-api.com";
export const DEFAULT_ASSETS_BASE = "https://assets.deadlock-api.com";

export function trimTrailingSlash(value: string): string {
  return value.replace(/\/+$/, "");
}

export function readEnv(name: "VITE_API_BASE_URL" | "VITE_ASSETS_BASE_URL", fallback: string): string {
  const value = import.meta.env?.[name];
  return trimTrailingSlash(typeof value === "string" && value.trim() ? value.trim() : fallback);
}

export const API_BASE = readEnv("VITE_API_BASE_URL", DEFAULT_API_BASE);
export const ASSETS_BASE = readEnv("VITE_ASSETS_BASE_URL", DEFAULT_ASSETS_BASE);

export const API_DEFAULTS = {
  timeoutMs: 15_000,
  maxRetries: 3,
  retryDelayBaseMs: 1_000,
  cacheTtlMs: 5 * 60 * 1000,
} as const;
