const { contextBridge, ipcRenderer: r } = require('electron');
contextBridge.exposeInMainWorld('magicsDesktop', { load: () => r.invoke('load'), save: (t) => r.invoke('save', t), achieve: (ids) => r.invoke('achieve', ids), fullscreen: () => r.invoke('fullscreen'), quit: () => r.invoke('quit') });
