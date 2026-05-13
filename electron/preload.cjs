const { contextBridge, ipcRenderer } = require("electron");

const onUpdateEvent = (channel, callback) => {
  const listener = (_event, payload) => callback(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
};

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld("electronAPI", {
  // Open external links
  openExternal: (url) => ipcRenderer.invoke("open-external", url),

  // Get app version
  getAppVersion: () => ipcRenderer.invoke("get-app-version"),

  // Platform info
  platform: process.platform,

  // Auto-updater methods
  checkForUpdates: () => ipcRenderer.invoke("check-for-updates"),
  downloadUpdate: () => ipcRenderer.invoke("download-update"),
  installUpdate: () => ipcRenderer.invoke("install-update"),

  // Auto-updater events
  onUpdateAvailable: (callback) => onUpdateEvent("update-available", callback),
  onUpdateNotAvailable: (callback) => onUpdateEvent("update-not-available", callback),
  onUpdateDownloaded: (callback) => onUpdateEvent("update-downloaded", callback),
  onUpdateError: (callback) => onUpdateEvent("update-error", callback),
  onDownloadProgress: (callback) => onUpdateEvent("download-progress", callback),

  // Remove listeners
  removeAllUpdateListeners: () => {
    ipcRenderer.removeAllListeners("update-available");
    ipcRenderer.removeAllListeners("update-not-available");
    ipcRenderer.removeAllListeners("update-downloaded");
    ipcRenderer.removeAllListeners("update-error");
    ipcRenderer.removeAllListeners("download-progress");
  },
});

// Expose isElectron flag
contextBridge.exposeInMainWorld("isElectron", true);
