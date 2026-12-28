const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('shot', {
  image: () => ipcRenderer.invoke('shot:image'),
  copy: () => ipcRenderer.send('shot:copy'),
  delete: () => ipcRenderer.send('shot:delete'),
});
