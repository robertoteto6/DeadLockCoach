import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { registerServiceWorker } from "../registerServiceWorker";

describe("registerServiceWorker", () => {
  beforeEach(() => {
    vi.stubGlobal("navigator", {
      serviceWorker: {
        register: vi.fn().mockResolvedValue({ scope: "/" }),
      },
    });
    Object.defineProperty(document, "readyState", {
      configurable: true,
      get: () => "complete",
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("does not register outside production", () => {
    registerServiceWorker({ isProd: false, isElectron: false });
    expect(navigator.serviceWorker.register).not.toHaveBeenCalled();
  });

  it("does not register inside Electron even in production", () => {
    registerServiceWorker({ isProd: true, isElectron: true });
    expect(navigator.serviceWorker.register).not.toHaveBeenCalled();
  });

  it("registers sw.js in production web builds", () => {
    registerServiceWorker({ isProd: true, isElectron: false });
    expect(navigator.serviceWorker.register).toHaveBeenCalledWith("/sw.js");
  });
});
