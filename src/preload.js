const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('shot', {
  image: () => ipcRenderer.invoke('shot:image'),
  copy: (png) => ipcRenderer.send('shot:copy', png), // png only if it was drawn on
  resize: (image) => ipcRenderer.send('shot:resize', image), // null goes back to the small card
  delete: () => ipcRenderer.send('shot:delete'),
});
