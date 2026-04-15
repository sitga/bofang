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

  // 音乐库相关 API
  getLibraryConfig: () => ipcRenderer.invoke('get-library-config'),
  saveLibraryConfig: (config) => ipcRenderer.invoke('save-library-config', config),
  scanLibraryDirectories: () => ipcRenderer.invoke('scan-library-directories'),
  addScanDirectory: () => ipcRenderer.invoke('add-scan-directory'),
  removeScanDirectory: (dirPath) => ipcRenderer.invoke('remove-scan-directory', dirPath),

  // 歌词相关 API
  readLyricsFile: (audioPath) => ipcRenderer.invoke('read-lyrics-file', audioPath),

  // 迷你播放器相关 API
  toggleMiniPlayer: () => ipcRenderer.send('toggle-mini-player'),
  miniPlayerControl: (action) => ipcRenderer.send('mini-player-control', action),
  setMiniPlayerOpacity: (opacity) => ipcRenderer.invoke('set-mini-player-opacity', opacity),
  setMiniPlayerIgnoreMouse: (ignore) => ipcRenderer.invoke('set-mini-player-ignore-mouse', ignore),
  onMiniPlayerAction: (callback) => ipcRenderer.on('mini-player-action', (event, action) => callback(action)),

  // ID3 标签编辑 API
  updateAudioMetadata: (filePath, metadata) => ipcRenderer.invoke('update-audio-metadata', filePath, metadata),
  batchUpdateMetadata: (updates) => ipcRenderer.invoke('batch-update-metadata', updates)
});
