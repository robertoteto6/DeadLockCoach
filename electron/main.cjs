const { app, BrowserWindow, ipcMain, shell } = require("electron");
const path = require("path");
const { autoUpdater } = require("electron-updater");

const isDev = process.env.NODE_ENV === "development" || !app.isPackaged;
const allowedExternalProtocols = new Set(["https:", "mailto:"]);
const devServerUrl = process.env.VITE_DEV_SERVER_URL || "http://localhost:5173";
const devWebSocketUrl = devServerUrl.replace(/^http/, "ws");

let mainWindow;

if (process.platform === "win32") {
  app.setAppUserModelId("com.deadlockcoach.app");
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();

if (!gotSingleInstanceLock) {
  app.quit();
}

function sendToMainWindow(channel, payload) {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return;
  }

  mainWindow.webContents.send(channel, payload);
}

function serializeError(err) {
  return {
    message: err?.message || "Unknown error",
    name: err?.name || "Error",
  };
}

function isSafeExternalUrl(rawUrl) {
  try {
    const parsedUrl = new URL(String(rawUrl));
    return allowedExternalProtocols.has(parsedUrl.protocol) ? parsedUrl : null;
  } catch {
    return null;
  }
}

function buildCsp() {
  const commonDirectives = [
    "default-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "style-src-elem 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: https:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];

  if (isDev) {
    return [
      ...commonDirectives,
      `script-src 'self' 'unsafe-inline' 'unsafe-eval' ${devServerUrl}`,
      `connect-src 'self' ${devServerUrl} ${devWebSocketUrl} https:`,
    ].join("; ");
  }

  return [
    ...commonDirectives,
    "script-src 'self' 'unsafe-inline'",
    "connect-src 'self' https:",
  ].join("; ");
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, "preload.cjs"),
      sandbox: true,
      webSecurity: true,
    },
    icon: path.join(__dirname, "../build/icon.png"),
    show: false,
    titleBarStyle: "default",
  });

  if (isDev) {
    mainWindow.loadURL(devServerUrl);
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, "../dist/index.html"));
  }

  mainWindow.webContents.session.webRequest.onHeadersReceived((details, callback) => {
    const headers = { ...details.responseHeaders };
    Object.keys(headers).forEach((key) => {
      if (key.toLowerCase() === "content-security-policy") {
        delete headers[key];
      }
    });
    headers["content-security-policy"] = [buildCsp()];
    callback({ responseHeaders: headers });
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    const parsedUrl = isSafeExternalUrl(url);

    if (parsedUrl) {
      shell.openExternal(parsedUrl.toString());
    }

    return { action: "deny" };
  });

  mainWindow.webContents.on("will-navigate", (event, url) => {
    const currentUrl = mainWindow.webContents.getURL();

    if (url === currentUrl || (isDev && url.startsWith(devServerUrl))) {
      return;
    }

    event.preventDefault();

    const parsedUrl = isSafeExternalUrl(url);
    if (parsedUrl) {
      shell.openExternal(parsedUrl.toString());
    }
  });

  mainWindow.once("ready-to-show", () => {
    mainWindow.show();

    if (!isDev) {
      autoUpdater.checkForUpdatesAndNotify();
    }
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

autoUpdater.on("checking-for-update", () => {
  console.info("Checking for update...");
});

autoUpdater.on("update-available", (info) => {
  console.info("Update available.", info);
  sendToMainWindow("update-available", info);
});

autoUpdater.on("update-not-available", (info) => {
  console.info("Update not available.", info);
  sendToMainWindow("update-not-available", info);
});

autoUpdater.on("error", (err) => {
  console.error("Error in auto-updater.", err);
  sendToMainWindow("update-error", serializeError(err));
});

autoUpdater.on("download-progress", (progressObj) => {
  let log_message = "Download speed: " + progressObj.bytesPerSecond;
  log_message = log_message + " - Downloaded " + progressObj.percent + "%";
  log_message = log_message + " (" + progressObj.transferred + "/" + progressObj.total + ")";
  console.info(log_message);
  sendToMainWindow("download-progress", progressObj);
});

autoUpdater.on("update-downloaded", (info) => {
  console.info("Update downloaded", info);
  sendToMainWindow("update-downloaded", info);
});

if (gotSingleInstanceLock) {
  app.whenReady().then(createWindow);
}

app.on("second-instance", () => {
  if (!mainWindow) {
    return;
  }

  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }

  mainWindow.focus();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

ipcMain.handle("open-external", async (_event, url) => {
  const parsedUrl = isSafeExternalUrl(url);

  if (!parsedUrl) {
    throw new Error("Unsupported external URL");
  }

  await shell.openExternal(parsedUrl.toString());
});

ipcMain.handle("get-app-version", () => {
  return app.getVersion();
});

ipcMain.handle("check-for-updates", async () => {
  if (isDev) {
    return null;
  }

  return await autoUpdater.checkForUpdates();
});

ipcMain.handle("download-update", async () => {
  if (isDev) {
    return [];
  }

  return await autoUpdater.downloadUpdate();
});

ipcMain.handle("install-update", () => {
  if (isDev) {
    return;
  }

  autoUpdater.quitAndInstall();
});
