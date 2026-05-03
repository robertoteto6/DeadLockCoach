const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Open external links
  openExternal: (url) => ipcRenderer.invoke('open-external', url),
  
  // Get app version
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),
  
  // Platform info
  platform: process.platform,
});

// Expose isElectron flag
contextBridge.exposeInMainWorld('isElectron', true);
