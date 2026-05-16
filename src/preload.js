'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getServices:     ()               => ipcRenderer.invoke('get-services'),
  toggleService:   (id, action)     => ipcRenderer.invoke('toggle-service', id, action),
  restartService:  (id)             => ipcRenderer.invoke('restart-service', id),
  getAutostart:    ()               => ipcRenderer.invoke('get-autostart'),
  toggleAutostart: (entry, enable)  => ipcRenderer.invoke('toggle-autostart', entry, enable),
  getSysinfo:      ()               => ipcRenderer.invoke('get-sysinfo'),
  getDevtools:     ()               => ipcRenderer.invoke('get-devtools'),
  loadConfig:      ()               => ipcRenderer.invoke('config-load'),
  saveConfig:      (cfg)            => ipcRenderer.invoke('config-save', cfg),
  getVersion:      ()               => ipcRenderer.invoke('app-version'),
  // Sudo auth
  sudoAuth:        (password)       => ipcRenderer.invoke('sudo-auth', password),
  sudoStatus:      ()               => ipcRenderer.invoke('sudo-status'),
});
