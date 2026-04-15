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
  onAppReady: (callback) => ipcRenderer.on('app-ready', () => callback()),

  getMusicLibrary: () => ipcRenderer.invoke('get-music-library'),
  scanMusicLibrary: (directories) => ipcRenderer.invoke('scan-music-library', directories),
  selectScanDirectory: () => ipcRenderer.invoke('select-scan-directory'),
  getDefaultMusicFolder: () => ipcRenderer.invoke('get-default-music-folder'),

  toggleMiniPlayer: () => ipcRenderer.invoke('toggle-mini-player'),
  setMiniPlayerOpacity: (opacity) => ipcRenderer.invoke('set-mini-player-opacity', opacity),
  setMiniPlayerClickThrough: (enabled) => ipcRenderer.invoke('set-mini-player-click-through', enabled),
  miniPlayerControl: (action) => ipcRenderer.send('mini-player-control', action),
  updateMiniPlayer: (data) => ipcRenderer.send('update-mini-player', data),
  onMiniPlayerUpdate: (callback) => ipcRenderer.on('mini-player-update', (event, data) => callback(data)),

  readLrcFile: (audioPath) => ipcRenderer.invoke('read-lrc-file', audioPath),

  readAudioTags: (filePath) => ipcRenderer.invoke('read-audio-tags', filePath),
  writeAudioTags: (filePath, tags) => ipcRenderer.invoke('write-audio-tags', filePath, tags),
  batchWriteAudioTags: (files) => ipcRenderer.invoke('batch-write-audio-tags', files)
});
