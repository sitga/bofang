const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  getAudioMetadata: (filePath) => ipcRenderer.invoke('get-audio-metadata', filePath),
  readFile: (filePath) => ipcRenderer.invoke('read-file', filePath),
  getFileUrl: (filePath) => ipcRenderer.invoke('get-file-url', filePath),
  
  openFileDialog: () => ipcRenderer.send('open-file-dialog'),
  openFolderDialog: () => ipcRenderer.send('open-folder-dialog'),
  
  exportPlaylist: (filePath, tracks) => ipcRenderer.send('export-playlist', { filePath, tracks }),
  onExportPlaylistRequest: (callback) => ipcRenderer.on('export-playlist-request', (event, filePath) => callback(filePath)),
  
  onFilesAdded: (callback) => ipcRenderer.on('files-added', (event, tracks) => callback(tracks)),
  onPlayerToggle: (callback) => ipcRenderer.on('player-toggle', () => callback()),
  onPlayerPrev: (callback) => ipcRenderer.on('player-prev', () => callback()),
  onPlayerNext: (callback) => ipcRenderer.on('player-next', () => callback()),
  onPlayerStop: (callback) => ipcRenderer.on('player-stop', () => callback()),
  onPlayerVolume: (callback) => ipcRenderer.on('player-volume', (event, volume) => callback(volume)),
  onAppReady: (callback) => ipcRenderer.on('app-ready', () => callback()),

  libraryGetConfig: () => ipcRenderer.invoke('library-get-config'),
  librarySaveConfig: (config) => ipcRenderer.invoke('library-save-config', config),
  libraryScan: () => ipcRenderer.invoke('library-scan'),
  libraryGet: () => ipcRenderer.invoke('library-get'),

  lrcRead: (filePath) => ipcRenderer.invoke('lrc-read', filePath),

  id3Save: (filePath, tags) => ipcRenderer.invoke('id3-save', filePath, tags),

  miniWindowOpen: () => ipcRenderer.send('mini-window-open'),
  miniWindowClose: () => ipcRenderer.send('mini-window-close'),
  miniPlayerToggle: () => ipcRenderer.send('mini-player-toggle'),
  miniPlayerPrev: () => ipcRenderer.send('mini-player-prev'),
  miniPlayerNext: () => ipcRenderer.send('mini-player-next'),
  miniVolumeChange: (volume) => ipcRenderer.send('mini-volume-change', volume),
  miniSetOpacity: (opacity) => ipcRenderer.send('mini-set-opacity', opacity),
  miniSetClickThrough: (enabled) => ipcRenderer.send('mini-set-click-through', enabled)
});
