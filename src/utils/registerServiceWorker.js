/**
 * Register the offline shell service worker (production web builds only).
 * Skipped in dev and in Electron to avoid cache surprises during development.
 *
 * @param {{ isProd?: boolean, isElectron?: boolean }} [options]
 */
export function registerServiceWorker(options = {}) {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

  const isProd = options.isProd ?? import.meta.env.PROD;
  const isElectron =
    options.isElectron ?? Boolean(typeof window !== "undefined" && window.isElectron);

  if (isElectron || !isProd) return;

  const register = () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Silent fail: offline shell is a progressive enhancement
    });
  };

  if (document.readyState === "complete") {
    register();
  } else {
    window.addEventListener("load", register, { once: true });
  }
}
