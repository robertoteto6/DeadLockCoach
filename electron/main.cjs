const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("path");
const { autoUpdater } = require("electron-updater");

// Enable live reload for development
const isDev = process.env.NODE_ENV === "development" || !app.isPackaged;
const allowedExternalProtocols = new Set(["https:", "http:"]);

let mainWindow;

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
      webSecurity: !isDev, // Disable in dev to avoid CORS issues
      additionalArguments: [`--app-path=${__dirname}`],
    },
    icon: path.join(__dirname, "../build/icon.png"),
    show: false,
    titleBarStyle: "default",
  });

  // Load the app
  if (isDev) {
    // In development, load from Vite dev server
    mainWindow.loadURL("http://localhost:5173");
    mainWindow.webContents.openDevTools();
  } else {
    // In production, load the built files
    mainWindow.loadFile(path.join(__dirname, "../dist/index.html"));
  }

  // Set CSP headers for security
  const cspDev = isDev
    ? "script-src 'self' 'unsafe-inline' 'unsafe-eval' http://localhost:5173; connect-src 'self' http://localhost:5173 https:; "
    : "script-src 'self' 'unsafe-inline'; connect-src 'self' https:; ";

  mainWindow.webContents.session.webRequest.onHeadersReceived((details, callback) => {
    const headers = { ...details.responseHeaders };
    // Remove any existing CSP headers to avoid conflicts
    Object.keys(headers).forEach((key) => {
      if (key.toLowerCase() === "content-security-policy") {
        delete headers[key];
      }
    });
    headers["content-security-policy"] = [
      "default-src 'self'; " +
        cspDev +
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
        "style-src-elem 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
        "font-src 'self' https://fonts.gstatic.com; " +
        "img-src 'self' data: https:; ",
    ];
    callback({ responseHeaders: headers });
  });

  // Show window when ready to prevent visual flash
  mainWindow.once("ready-to-show", () => {
    mainWindow.show();

    // Check for updates in production
    if (!isDev) {
      autoUpdater.checkForUpdatesAndNotify();
    }
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

// Auto-updater events
autoUpdater.on("checking-for-update", () => {
  console.info("Checking for update...");
});

autoUpdater.on("update-available", (info) => {
  console.info("Update available.", info);
  if (mainWindow) {
    mainWindow.webContents.send("update-available", info);
  }
});

autoUpdater.on("update-not-available", (info) => {
  console.info("Update not available.", info);
  if (mainWindow) {
    mainWindow.webContents.send("update-not-available", info);
  }
});

autoUpdater.on("error", (err) => {
  console.error("Error in auto-updater.", err);
  if (mainWindow) {
    mainWindow.webContents.send("update-error", err);
  }
});

autoUpdater.on("download-progress", (progressObj) => {
  let log_message = "Download speed: " + progressObj.bytesPerSecond;
  log_message = log_message + " - Downloaded " + progressObj.percent + "%";
  log_message = log_message + " (" + progressObj.transferred + "/" + progressObj.total + ")";
  console.info(log_message);
  if (mainWindow) {
    mainWindow.webContents.send("download-progress", progressObj);
  }
});

autoUpdater.on("update-downloaded", (info) => {
  console.info("Update downloaded", info);
  if (mainWindow) {
    mainWindow.webContents.send("update-downloaded", info);
  }
});

// App event handlers
app.whenReady().then(createWindow);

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

// Handle external links
ipcMain.handle("open-external", async (_event, url) => {
  const { shell } = require("electron");
  const parsedUrl = new URL(String(url));
  if (!allowedExternalProtocols.has(parsedUrl.protocol)) {
    throw new Error(`Unsupported external URL protocol: ${parsedUrl.protocol}`);
  }
  await shell.openExternal(parsedUrl.toString());
});

// Get app version
ipcMain.handle("get-app-version", () => {
  return app.getVersion();
});

// Auto-updater IPC handlers
ipcMain.handle("check-for-updates", async () => {
  return await autoUpdater.checkForUpdates();
});

ipcMain.handle("download-update", async () => {
  return await autoUpdater.downloadUpdate();
});

ipcMain.handle("install-update", () => {
  autoUpdater.quitAndInstall();
});
