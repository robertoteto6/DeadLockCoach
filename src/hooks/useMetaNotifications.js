import { useState, useEffect } from "react";

const LAST_SEEN_PATCH_KEY = "deadlockcoach_last_seen_patch";
const HERO_WIN_RATES_KEY = "deadlockcoach_hero_win_rates";
const META_CHANGES_KEY = "deadlockcoach_meta_changes";

export function useMetaNotifications(patches, heroStats) {
  const [hasNewPatch, setHasNewPatch] = useState(false);
  const [latestPatch, setLatestPatch] = useState(null);
  const [metaChanges, setMetaChanges] = useState([]);

  const normalizedPatches = Array.isArray(patches)
    ? patches
    : Array.isArray(patches?.data)
      ? patches.data
      : Array.isArray(patches?.patches)
        ? patches.patches
        : [];

  const normalizedHeroStats = Array.isArray(heroStats)
    ? heroStats
    : Array.isArray(heroStats?.data)
      ? heroStats.data
      : Array.isArray(heroStats?.stats)
        ? heroStats.stats
        : [];

  useEffect(() => {
    if (!normalizedPatches.length) return;

    const latest = normalizedPatches[0];
    setLatestPatch(latest);

    const lastSeen = localStorage.getItem(LAST_SEEN_PATCH_KEY);
    if (lastSeen !== latest.title) {
      setHasNewPatch(true);
    }
  }, [normalizedPatches]);

  useEffect(() => {
    if (!normalizedHeroStats.length) return;

    const currentWinRates = {};
    normalizedHeroStats.forEach((stat) => {
      currentWinRates[stat.hero_id] = stat.matches > 0 ? (stat.wins / stat.matches) * 100 : 0;
    });

    let savedWinRates = {};
    try {
      savedWinRates = JSON.parse(localStorage.getItem(HERO_WIN_RATES_KEY) || "{}");
    } catch {
      savedWinRates = {};
    }
    const changes = [];

    Object.keys(currentWinRates).forEach((heroId) => {
      const current = currentWinRates[heroId];
      const previous = savedWinRates[heroId];
      if (previous !== undefined) {
        const diff = current - previous;
        if (Math.abs(diff) >= 3) {
          changes.push({
            heroId: parseInt(heroId),
            previous,
            current,
            diff,
            type: diff > 0 ? "buff" : "nerf",
          });
        }
      }
    });

    localStorage.setItem(HERO_WIN_RATES_KEY, JSON.stringify(currentWinRates));

    if (changes.length > 0) {
      const lastChangeCheck = localStorage.getItem(META_CHANGES_KEY);
      const now = Date.now();
      if (!lastChangeCheck || now - parseInt(lastChangeCheck) > 3600000) {
        setMetaChanges(changes.slice(0, 5));
        localStorage.setItem(META_CHANGES_KEY, now.toString());
      }
    }
  }, [heroStats]);

  const dismissPatch = () => {
    if (latestPatch) {
      localStorage.setItem(LAST_SEEN_PATCH_KEY, latestPatch.title);
      setHasNewPatch(false);
    }
  };

  const dismissMetaChanges = () => {
    setMetaChanges([]);
  };

  return { hasNewPatch, latestPatch, dismissPatch, metaChanges, dismissMetaChanges };
}
