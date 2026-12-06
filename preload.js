const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  init: () => ipcRenderer.invoke('app:init'),
  saveSettings: (s) => ipcRenderer.invoke('settings:save', s),
  chooseFolder: () => ipcRenderer.invoke('dialog:folder'),
  readClipboard: () => ipcRenderer.invoke('clipboard:read'),
  fetchSongs: (text) => ipcRenderer.invoke('songs:fetch', text),
  download: (payload) => ipcRenderer.invoke('songs:download', payload),
  cancel: () => ipcRenderer.invoke('songs:cancel'),
  openPath: (p) => ipcRenderer.invoke('shell:open', p),
  openExternal: (u) => ipcRenderer.invoke('shell:external', u),
  onProgress: (cb) => {
    const handler = (_e, data) => cb(data);
    ipcRenderer.on('download:progress', handler);
    return () => ipcRenderer.removeListener('download:progress', handler);
  },
});
