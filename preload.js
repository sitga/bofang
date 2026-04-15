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
  onAppReady: (callback) => ipcRenderer.on('app-ready', () => callback())
});
