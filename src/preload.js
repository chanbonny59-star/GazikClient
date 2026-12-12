const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('gazik', {
  loginOffline: name => ipcRenderer.invoke('login-offline', name),
  loginMicrosoft: () => ipcRenderer.invoke('login-microsoft'),
  launchGame: settings => ipcRenderer.invoke('launch-game', settings),
  openExternal: url => ipcRenderer.invoke('open-external', url),
  onLog: callback => ipcRenderer.on('launcher-log', (_, value) => callback(value)),
  onProfile: callback => ipcRenderer.on('profile', (_, value) => callback(value)),
  onLaunchState: callback => ipcRenderer.on('launch-state', (_, value) => callback(value)),
  onProgress: callback => ipcRenderer.on('launch-progress', (_, value) => callback(value))
});
