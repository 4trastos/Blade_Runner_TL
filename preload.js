// Puente seguro entre la interfaz y el sistema (solo expone lo imprescindible)
'use strict';
const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('br42', {
  isApp: true,
  pickMedia: (module, kind) => ipcRenderer.invoke('media:pick', { module, kind }),
  importFile: (file, module) => ipcRenderer.invoke('media:import', { filePath: webUtils.getPathForFile(file), module }),
  removeMedia: (url) => ipcRenderer.invoke('media:remove', url),
  openMediaFolder: () => ipcRenderer.invoke('media:open-folder'),
  info: () => ipcRenderer.invoke('app:info'),
  toggleFullscreen: () => ipcRenderer.invoke('win:fullscreen'),
  quit: () => ipcRenderer.invoke('app:quit'),
  onEsper: (cb) => ipcRenderer.on('cli:esper', (e, item) => cb(item)),
  skinStatus: () => ipcRenderer.invoke('skin:status'),
  skinRun: (opts) => ipcRenderer.invoke('skin:run', opts),
  onSkinLog: (cb) => ipcRenderer.on('skin:log', (e, text) => cb(text)),
  onSkinDone: (cb) => ipcRenderer.on('skin:done', (e, code) => cb(code)),
  crtGet: () => ipcRenderer.invoke('crt:get'),
  crtSet: (patch) => ipcRenderer.invoke('crt:set', patch)
});
