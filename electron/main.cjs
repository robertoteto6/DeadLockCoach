const { app, BrowserWindow, ipcMain, shell } = require("electron");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { autoUpdater } = require("electron-updater");

const APP_ID = "com.deadlockcoach.app";
const DEFAULT_DEV_SERVER_URL = "http://127.0.0.1:5173";
const MAX_EXTERNAL_URL_LENGTH = 2048;
const allowedExternalProtocols = new Set(["https:", "mailto:"]);
const allowedPermissions = new Set(["clipboard-sanitized-write"]);
const productionIndexPath = path.join(__dirname, "../dist/index.html");
const productionIndexUrl = pathToFileURL(productionIndexPath).toString();
const isDev = !app.isPackaged && process.env.NODE_ENV === "development";
const canAutoUpdate =
  app.isPackaged && process.platform === "win32" && !process.env.PORTABLE_EXECUTABLE_DIR;

let mainWindow = null;
let hasCheckedForUpdates = false;
let rendererReloadAttempts = 0;
const MAX_RENDERER_RELOADS = 3;

app.enableSandbox();

if (process.platform === "win32") {
  app.setAppUserModelId(APP_ID);
}

function parseDevServerUrl() {
  const rawUrl = process.env.ELECTRON_RENDERER_URL || DEFAULT_DEV_SERVER_URL;

  try {
    const parsedUrl = new URL(rawUrl);
    const isLoopback = ["localhost", "127.0.0.1", "[::1]"].includes(parsedUrl.hostname);
    const isRootUrl = parsedUrl.pathname === "/" && !parsedUrl.search && !parsedUrl.hash;

    if (
      parsedUrl.protocol !== "http:" ||
      !isLoopback ||
      parsedUrl.username ||
      parsedUrl.password ||
      !isRootUrl
    ) {
      throw new Error("the URL must be an HTTP loopback origin without credentials or a path");
    }

    return parsedUrl;
  } catch (error) {
    throw new Error(`Invalid ELECTRON_RENDERER_URL: ${error.message}`);
  }
}

const devServerUrl = isDev ? parseDevServerUrl() : null;
const devWebSocketOrigin = devServerUrl
  ? `${devServerUrl.protocol === "https:" ? "wss:" : "ws:"}//${devServerUrl.host}`
  : null;

function sendToMainWindow(channel, payload) {
  if (!mainWindow || mainWindow.isDestroyed() || mainWindow.webContents.isDestroyed()) {
    return;
  }

  mainWindow.webContents.send(channel, payload);
}

function serializeError(error) {
  return {
    message: error?.message || "Error desconocido",
    name: error?.name || "Error",
  };
}

function isTrustedRendererUrl(rawUrl) {
  try {
    const parsedUrl = new URL(rawUrl);

    if (isDev) {
      return parsedUrl.origin === devServerUrl.origin;
    }

    if (parsedUrl.protocol !== "file:" || parsedUrl.search) {
      return false;
    }

    parsedUrl.hash = "";
    return parsedUrl.toString() === productionIndexUrl;
  } catch {
    return false;
  }
}

function isSafeExternalUrl(rawUrl) {
  const hasControlCharacter =
    typeof rawUrl === "string" &&
    Array.from(rawUrl).some((character) => {
      const codePoint = character.codePointAt(0);
      return codePoint <= 31 || codePoint === 127;
    });

  if (
    typeof rawUrl !== "string" ||
    rawUrl.length === 0 ||
    rawUrl.length > MAX_EXTERNAL_URL_LENGTH ||
    hasControlCharacter
  ) {
    return null;
  }

  try {
    const parsedUrl = new URL(rawUrl);

    if (!allowedExternalProtocols.has(parsedUrl.protocol)) {
      return null;
    }

    if (parsedUrl.protocol === "https:" && (parsedUrl.username || parsedUrl.password)) {
      return null;
    }

    if (parsedUrl.protocol === "mailto:" && /%0[ad]/i.test(rawUrl)) {
      return null;
    }

    return parsedUrl;
  } catch {
    return null;
  }
}

async function openExternalSafely(rawUrl) {
  const parsedUrl = isSafeExternalUrl(rawUrl);

  if (!parsedUrl) {
    throw new Error("URL externa no permitida");
  }

  await shell.openExternal(parsedUrl.toString());
}

function openExternalFromNavigation(rawUrl) {
  void openExternalSafely(rawUrl).catch((error) => {
    console.error("No se pudo abrir la URL externa.", error);
  });
}

function buildCsp() {
  const commonDirectives = [
    "default-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "media-src 'self' data: blob:",
    "object-src 'none'",
    "frame-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];

  if (isDev) {
    return [
      ...commonDirectives,
      `script-src 'self' 'unsafe-inline' ${devServerUrl.origin}`,
      `connect-src 'self' ${devServerUrl.origin} ${devWebSocketOrigin} https:`,
    ].join("; ");
  }

  return [...commonDirectives, "script-src 'self'", "connect-src 'self' https:"].join("; ");
}

function configureSession(session) {
  session.setPermissionCheckHandler((webContents, permission) => {
    return (
      allowedPermissions.has(permission) &&
      webContents === mainWindow?.webContents &&
      isTrustedRendererUrl(webContents.getURL())
    );
  });

  session.setPermissionRequestHandler((webContents, permission, callback) => {
    callback(
      allowedPermissions.has(permission) &&
        webContents === mainWindow?.webContents &&
        isTrustedRendererUrl(webContents.getURL())
    );
  });

  session.webRequest.onHeadersReceived((details, callback) => {
    if (details.resourceType !== "mainFrame") {
      callback({ responseHeaders: details.responseHeaders });
      return;
    }

    const headers = { ...details.responseHeaders };

    for (const key of Object.keys(headers)) {
      if (key.toLowerCase() === "content-security-policy") {
        delete headers[key];
      }
    }

    headers["Content-Security-Policy"] = [buildCsp()];
    callback({ responseHeaders: headers });
  });
}

function assertTrustedIpcSender(event) {
  const senderFrame = event.senderFrame;

  if (
    !mainWindow ||
    mainWindow.isDestroyed() ||
    event.sender !== mainWindow.webContents ||
    !senderFrame ||
    senderFrame !== event.sender.mainFrame ||
    !isTrustedRendererUrl(senderFrame.url)
  ) {
    throw new Error("IPC sender not allowed");
  }
}

function registerIpcHandler(channel, handler) {
  ipcMain.handle(channel, (event, ...args) => {
    assertTrustedIpcSender(event);
    return handler(...args);
  });
}

async function checkForUpdates() {
  if (!canAutoUpdate) {
    return null;
  }

  return autoUpdater.checkForUpdates();
}

function scheduleRendererReload(window) {
  if (rendererReloadAttempts >= MAX_RENDERER_RELOADS) {
    console.error("El renderer falló repetidamente; no se reintentará más.");
    return;
  }
  rendererReloadAttempts += 1;
  setTimeout(() => {
    if (!window || window.isDestroyed()) return;
    if (isDev && devServerUrl) {
      window.loadURL(devServerUrl.toString()).catch((error) => {
        console.error("No se pudo recargar el servidor de desarrollo.", error);
      });
    } else {
      window.reload();
    }
  }, 750);
}

async function createWindow() {
  const window = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    backgroundColor: "#0a0a0f",
    webPreferences: {
      nodeIntegration: false,
      nodeIntegrationInWorker: false,
      nodeIntegrationInSubFrames: false,
      contextIsolation: true,
      preload: path.join(__dirname, "preload.cjs"),
      sandbox: true,
      webSecurity: true,
      webviewTag: false,
      navigateOnDragDrop: false,
      safeDialogs: true,
      safeDialogsMessage: "Se han bloqueado más cuadros de diálogo de esta página.",
    },
    icon: path.join(__dirname, "../build/icon.png"),
    show: false,
    titleBarStyle: "default",
  });

  mainWindow = window;
  configureSession(window.webContents.session);

  window.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternalUrl(url)) {
      openExternalFromNavigation(url);
    }

    return { action: "deny" };
  });

  window.webContents.on("will-navigate", (event, url) => {
    if (isTrustedRendererUrl(url)) {
      return;
    }

    event.preventDefault();

    if (isSafeExternalUrl(url)) {
      openExternalFromNavigation(url);
    }
  });

  window.webContents.on("render-process-gone", (_event, details) => {
    if (details.reason === "clean-exit") return;
    console.error("El proceso de renderizado terminó inesperadamente.", details.reason);
    scheduleRendererReload(window);
  });

  window.webContents.on(
    "did-fail-load",
    (_event, errorCode, errorDescription, _validatedURL, isMainFrame) => {
      // ERR_ABORTED (-3) is emitted for canceled navigations, not real failures.
      if (!isMainFrame || errorCode === -3) return;
      console.error("No se pudo cargar la página.", errorCode, errorDescription);
      scheduleRendererReload(window);
    }
  );

  window.once("ready-to-show", () => {
    if (window.isDestroyed()) {
      return;
    }

    window.show();

    if (canAutoUpdate && !hasCheckedForUpdates) {
      hasCheckedForUpdates = true;
      void checkForUpdates().catch((error) => {
        console.error("No se pudo comprobar si hay actualizaciones.", error);
      });
    }
  });

  window.on("closed", () => {
    if (mainWindow === window) {
      mainWindow = null;
    }
  });

  if (isDev) {
    await window.loadURL(devServerUrl.toString());
    window.webContents.openDevTools();
  } else {
    await window.loadFile(productionIndexPath);
  }
}

autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = true;

autoUpdater.on("checking-for-update", () => {
  console.info("Comprobando actualizaciones...");
});

autoUpdater.on("update-available", (info) => {
  console.info("Actualización disponible.", info.version);
  sendToMainWindow("update-available", info);
});

autoUpdater.on("update-not-available", (info) => {
  console.info("No hay actualizaciones disponibles.", info.version);
  sendToMainWindow("update-not-available", info);
});

autoUpdater.on("error", (error) => {
  console.error("Error en el actualizador.", error);
  sendToMainWindow("update-error", serializeError(error));
});

autoUpdater.on("download-progress", (progress) => {
  console.info(
    `Actualización descargada: ${progress.percent.toFixed(1)}% ` +
      `(${progress.transferred}/${progress.total} bytes)`
  );
  sendToMainWindow("download-progress", progress);
});

autoUpdater.on("update-downloaded", (info) => {
  console.info("Actualización descargada.", info.version);
  sendToMainWindow("update-downloaded", info);
});

app.on("web-contents-created", (_event, contents) => {
  contents.on("will-attach-webview", (event) => {
    event.preventDefault();
  });
});

const gotSingleInstanceLock = app.requestSingleInstanceLock();

if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app
    .whenReady()
    .then(createWindow)
    .catch((error) => {
      console.error("No se pudo iniciar DeadlockCoach.", error);
      app.quit();
    });

  app.on("second-instance", () => {
    if (!mainWindow || mainWindow.isDestroyed()) {
      return;
    }

    if (mainWindow.isMinimized()) {
      mainWindow.restore();
    }

    mainWindow.show();
    mainWindow.focus();
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
      app.quit();
    }
  });

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      void createWindow().catch((error) => {
        console.error("No se pudo volver a abrir DeadlockCoach.", error);
      });
    }
  });

  registerIpcHandler("open-external", openExternalSafely);
  registerIpcHandler("get-app-version", () => app.getVersion());
  registerIpcHandler("check-for-updates", checkForUpdates);
  registerIpcHandler("download-update", () => {
    return canAutoUpdate ? autoUpdater.downloadUpdate() : [];
  });
  registerIpcHandler("install-update", () => {
    if (!canAutoUpdate) {
      return false;
    }

    autoUpdater.quitAndInstall();
    return true;
  });
}
