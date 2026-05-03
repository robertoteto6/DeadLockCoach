import { useState, useEffect } from 'react';
import { getPatches, getHeroStats } from '../api/deadlockApi';

const LAST_SEEN_PATCH_KEY = 'deadlockcoach_last_seen_patch';
const HERO_WIN_RATES_KEY = 'deadlockcoach_hero_win_rates';
const META_CHANGES_KEY = 'deadlockcoach_meta_changes';

export function useMetaNotifications() {
  const [hasNewPatch, setHasNewPatch] = useState(false);
  const [latestPatch, setLatestPatch] = useState(null);
  const [metaChanges, setMetaChanges] = useState([]);

  useEffect(() => {
    const checkForNewPatches = async () => {
      try {
        const patches = await getPatches();
        if (patches && patches.length > 0) {
          const latest = patches[0];
          setLatestPatch(latest);

          const lastSeen = localStorage.getItem(LAST_SEEN_PATCH_KEY);
          if (lastSeen !== latest.title) {
            setHasNewPatch(true);
          }
        }
      } catch (e) {
        console.error('Failed to check for patches:', e);
      }
    };

    checkForNewPatches();
  }, []);

  useEffect(() => {
    const checkForMetaChanges = async () => {
      try {
        const heroStats = await getHeroStats();
        if (!heroStats) return;

        const currentWinRates = {};
        heroStats.forEach(stat => {
          currentWinRates[stat.hero_id] = (stat.wins / stat.matches) * 100;
        });

        const savedWinRates = JSON.parse(localStorage.getItem(HERO_WIN_RATES_KEY) || '{}');
        const changes = [];

        Object.keys(currentWinRates).forEach(heroId => {
          const current = currentWinRates[heroId];
          const previous = savedWinRates[heroId];
          if (previous !== undefined) {
            const diff = current - previous;
            // Notify if win rate changed by more than 3%
            if (Math.abs(diff) >= 3) {
              changes.push({
                heroId: parseInt(heroId),
                previous,
                current,
                diff,
                type: diff > 0 ? 'buff' : 'nerf'
              });
            }
          }
        });

        // Save current win rates
        localStorage.setItem(HERO_WIN_RATES_KEY, JSON.stringify(currentWinRates));

        // Store changes for notification
        if (changes.length > 0) {
          const lastChangeCheck = localStorage.getItem(META_CHANGES_KEY);
          const now = Date.now();
          // Only notify if last check was more than 1 hour ago
          if (!lastChangeCheck || now - parseInt(lastChangeCheck) > 3600000) {
            setMetaChanges(changes.slice(0, 5)); // Show top 5 changes
            localStorage.setItem(META_CHANGES_KEY, now.toString());
          }
        }
      } catch (e) {
        console.error('Failed to check for meta changes:', e);
      }
    };

    checkForMetaChanges();
  }, []);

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
