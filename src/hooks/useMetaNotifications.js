import { useState, useEffect } from 'react';
import { getPatches } from '../api/deadlockApi';

const LAST_SEEN_PATCH_KEY = 'deadlockcoach_last_seen_patch';

export function useMetaNotifications() {
  const [hasNewPatch, setHasNewPatch] = useState(false);
  const [latestPatch, setLatestPatch] = useState(null);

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

  const dismissPatch = () => {
    if (latestPatch) {
      localStorage.setItem(LAST_SEEN_PATCH_KEY, latestPatch.title);
      setHasNewPatch(false);
    }
  };

  return { hasNewPatch, latestPatch, dismissPatch };
}
