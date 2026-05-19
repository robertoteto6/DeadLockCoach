const { contextBridge, ipcRenderer } = require("electron");

const updateChannels = new Set([
  "update-available",
  "update-not-available",
  "update-downloaded",
  "update-error",
  "download-progress",
]);

const onUpdateEvent = (channel, callback) => {
  if (!updateChannels.has(channel)) {
    throw new Error(`Unsupported update channel: ${channel}`);
  }

  if (typeof callback !== "function") {
    throw new TypeError("Update listener must be a function");
  }

  const listener = (_event, payload) => callback(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
};

contextBridge.exposeInMainWorld("electronAPI", {
  openExternal: (url) => ipcRenderer.invoke("open-external", url),

  getAppVersion: () => ipcRenderer.invoke("get-app-version"),

  platform: process.platform,

  checkForUpdates: () => ipcRenderer.invoke("check-for-updates"),
  downloadUpdate: () => ipcRenderer.invoke("download-update"),
  installUpdate: () => ipcRenderer.invoke("install-update"),

  onUpdateAvailable: (callback) => onUpdateEvent("update-available", callback),
  onUpdateNotAvailable: (callback) => onUpdateEvent("update-not-available", callback),
  onUpdateDownloaded: (callback) => onUpdateEvent("update-downloaded", callback),
  onUpdateError: (callback) => onUpdateEvent("update-error", callback),
  onDownloadProgress: (callback) => onUpdateEvent("download-progress", callback),
});

contextBridge.exposeInMainWorld("isElectron", true);
