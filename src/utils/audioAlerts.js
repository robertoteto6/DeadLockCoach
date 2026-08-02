/**
 * Audio Alert System for Live Game
 * Provides sound notifications for important game events
 */

import { useCallback, useSyncExternalStore } from "react";

const SOUNDS = {
  matchStart: "match-start",
  phaseChange: "phase-change",
  gameEnd: "game-end",
  alert: "alert",
  success: "success",
};

// Simple beep sounds using Web Audio API
const getAudioContext = () =>
  typeof window !== "undefined" ? window.AudioContext || window.webkitAudioContext : null;

class AudioAlertSystem {
  constructor() {
    this.enabled = this.loadPreference();
    this.volume = 0.3; // 30% volume by default
    this.context = null;
  }

  loadPreference() {
    try {
      const stored = localStorage.getItem("deadlockcoach_sound_enabled");
      return stored !== null ? stored === "true" : true;
    } catch {
      return true;
    }
  }

  savePreference(enabled) {
    try {
      localStorage.setItem("deadlockcoach_sound_enabled", enabled.toString());
    } catch (e) {
      console.warn("No se pudo guardar la preferencia de sonido:", e);
    }
  }

  init() {
    const AudioContextConstructor = getAudioContext();
    if (!AudioContextConstructor) {
      console.warn("Web Audio API no soportada en este navegador");
      return false;
    }

    if (!this.context) {
      this.context = new AudioContextConstructor();
      this.unlockOnUserGesture();
    }
    if (this.context.state === "suspended") {
      this.context.resume().catch(() => {
        /* resume can fail until the first user gesture */
      });
    }
    return true;
  }

  unlockOnUserGesture() {
    const resume = () => {
      if (this.context && this.context.state === "suspended") {
        this.context.resume().catch(() => {});
      }
      document.removeEventListener("pointerdown", resume);
      document.removeEventListener("keydown", resume);
      document.removeEventListener("visibilitychange", resume);
    };
    document.addEventListener("pointerdown", resume, { once: true });
    document.addEventListener("keydown", resume, { once: true });
    document.addEventListener("visibilitychange", resume, { once: true });
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    this.savePreference(enabled);
    notifyEnabledSubscribers();
  }

  isEnabled() {
    return this.enabled;
  }

  toggle() {
    this.enabled = !this.enabled;
    this.savePreference(this.enabled);
    notifyEnabledSubscribers();
    return this.enabled;
  }

  // Generate a pleasant beep
  playBeep(frequency = 440, duration = 200, type = "sine") {
    if (!this.enabled) return;
    if (!this.init()) return;

    try {
      const oscillator = this.context.createOscillator();
      const gainNode = this.context.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(this.context.destination);

      oscillator.frequency.value = frequency;
      oscillator.type = type;

      // Fade in/out for smoother sound
      const now = this.context.currentTime;
      gainNode.gain.setValueAtTime(0, now);
      gainNode.gain.linearRampToValueAtTime(this.volume, now + 0.05);
      gainNode.gain.exponentialRampToValueAtTime(0.01, now + duration / 1000);

      oscillator.start(now);
      oscillator.stop(now + duration / 1000 + 0.05);
    } catch (e) {
      console.warn("No se pudo reproducir el sonido:", e);
    }
  }

  // Play a melody
  playMelody(notes, duration = 150) {
    if (!this.enabled) return;
    if (!this.init()) return;

    const now = this.context.currentTime;
    notes.forEach((freq, index) => {
      if (freq === 0) return; // Rest

      const oscillator = this.context.createOscillator();
      const gainNode = this.context.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(this.context.destination);

      oscillator.frequency.value = freq;
      oscillator.type = "sine";

      const noteTime = now + (index * duration) / 1000;
      const noteDuration = duration / 1000;

      gainNode.gain.setValueAtTime(0, noteTime);
      gainNode.gain.linearRampToValueAtTime(this.volume * 0.6, noteTime + 0.02);
      gainNode.gain.exponentialRampToValueAtTime(0.01, noteTime + noteDuration - 0.02);

      oscillator.start(noteTime);
      oscillator.stop(noteTime + noteDuration);
    });
  }

  // Specific alert sounds
  playMatchStart() {
    // Ascending happy melody
    this.playMelody([523, 659, 784, 1047], 150);
  }

  playPhaseChange() {
    // Gentle notification
    this.playMelody([523, 659], 100);
  }

  playGameEnd() {
    // Final victory sound
    this.playMelody([784, 659, 523, 392], 200);
  }

  playAlert() {
    // Warning beep
    this.playBeep(880, 300, "square");
  }

  playSuccess() {
    // Success chime
    this.playMelody([523, 784], 100);
  }
}

// Singleton instance
const audioAlerts = new AudioAlertSystem();

const enabledSubscribers = new Set();
let cachedEnabledState = audioAlerts.enabled;

function notifyEnabledSubscribers() {
  cachedEnabledState = audioAlerts.enabled;
  for (const subscriber of enabledSubscribers) {
    try {
      subscriber();
    } catch {
      /* ignore subscriber errors */
    }
  }
}

function subscribeToEnabled(subscriber) {
  enabledSubscribers.add(subscriber);
  return () => {
    enabledSubscribers.delete(subscriber);
  };
}

function getEnabledState() {
  if (cachedEnabledState !== audioAlerts.enabled) {
    cachedEnabledState = audioAlerts.enabled;
  }
  return cachedEnabledState;
}

// Hook for React components
export function useAudioAlerts() {
  const enabled = useSyncExternalStore(subscribeToEnabled, getEnabledState, getEnabledState);

  const toggle = useCallback(() => {
    audioAlerts.toggle();
  }, []);

  const setEnabled = useCallback((value) => {
    audioAlerts.setEnabled(value);
  }, []);

  const playMatchStart = useCallback(() => audioAlerts.playMatchStart(), []);
  const playPhaseChange = useCallback(() => audioAlerts.playPhaseChange(), []);
  const playGameEnd = useCallback(() => audioAlerts.playGameEnd(), []);
  const playAlert = useCallback(() => audioAlerts.playAlert(), []);
  const playSuccess = useCallback(() => audioAlerts.playSuccess(), []);

  return {
    enabled,
    toggle,
    setEnabled,
    playMatchStart,
    playPhaseChange,
    playGameEnd,
    playAlert,
    playSuccess,
  };
}

// Event-specific alerts
export function useGameAudioAlerts(gameState, previousGameState, gamePhase, previousPhase) {
  const audio = useAudioAlerts();

  // Play sounds on state changes
  if (previousGameState !== gameState) {
    if (gameState === "in_game") {
      audio.playMatchStart();
    } else if (gameState === "game_ended") {
      audio.playGameEnd();
    }
  }

  if (previousPhase !== gamePhase && gameState === "in_game") {
    audio.playPhaseChange();
  }
}

export default audioAlerts;
export { SOUNDS };
