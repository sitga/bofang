const { app, BrowserWindow, ipcMain, dialog, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

let mainWindow;
let miniWindow = null;
let musicLibrary = {
  tracks: [],
  byArtist: {},
  byAlbum: {},
  byGenre: {},
  scanDirectories: []
};

const SUPPORTED_FORMATS = [
  '.mp3', '.aac', '.wav', '.flac', '.ogg', '.m4a',
  '.dsd', '.dff', '.dsf', '.alac', '.aiff', '.ape', '.wma'
];

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    },
    frame: true,
    backgroundColor: '#1a1a2e',
    icon: path.join(__dirname, 'assets', 'icon.png')
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  mainWindow.webContents.on('did-finish-load', () => {
    mainWindow.webContents.send('app-ready');
  });

  createMenu();
}

function createMenu() {
  const template = [
    {
      label: '文件',
      submenu: [
        {
          label: '打开文件',
          accelerator: 'CmdOrCtrl+O',
          click: () => openFiles()
        },
        {
          label: '打开文件夹',
          accelerator: 'CmdOrCtrl+Shift+O',
          click: () => openFolder()
        },
        { type: 'separator' },
        {
          label: '导入播放列表',
          click: () => importPlaylist()
        },
        {
          label: '导出播放列表',
          click: () => exportPlaylist()
        },
        { type: 'separator' },
        { role: 'quit', label: '退出' }
      ]
    },
    {
      label: '播放',
      submenu: [
        { label: '播放/暂停', accelerator: 'Space', click: () => mainWindow.webContents.send('player-toggle') },
        { label: '上一曲', accelerator: 'CmdOrCtrl+Left', click: () => mainWindow.webContents.send('player-prev') },
        { label: '下一曲', accelerator: 'CmdOrCtrl+Right', click: () => mainWindow.webContents.send('player-next') },
        { label: '停止', click: () => mainWindow.webContents.send('player-stop') }
      ]
    },
    {
      label: '视图',
      submenu: [
        { role: 'reload', label: '重新加载' },
        { role: 'toggleDevTools', label: '开发者工具' },
        { type: 'separator' },
        { role: 'resetZoom', label: '重置缩放' },
        { role: 'zoomIn', label: '放大' },
        { role: 'zoomOut', label: '缩小' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: '全屏' }
      ]
    },
    {
      label: '帮助',
      submenu: [
        { label: '关于 LMusic Player', click: () => showAbout() }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

async function openFiles() {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: '音频文件', extensions: SUPPORTED_FORMATS.map(f => f.slice(1)) },
      { name: '所有文件', extensions: ['*'] }
    ]
  });

  if (!result.canceled && result.filePaths.length > 0) {
    const tracks = await processFiles(result.filePaths);
    mainWindow.webContents.send('files-added', tracks);
  }
}

async function openFolder() {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory']
  });

  if (!result.canceled && result.filePaths.length > 0) {
    const folderPath = result.filePaths[0];
    const files = await scanFolder(folderPath);
    const tracks = await processFiles(files);
    mainWindow.webContents.send('files-added', tracks);
  }
}

async function scanFolder(folderPath) {
  const files = [];
  
  async function scan(dir) {
    const entries = await fs.promises.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await scan(fullPath);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (SUPPORTED_FORMATS.includes(ext)) {
          files.push(fullPath);
        }
      }
    }
  }

  await scan(folderPath);
  return files;
}

async function processFiles(filePaths) {
  const tracks = [];
  
  for (const filePath of filePaths) {
    try {
      const stats = await fs.promises.stat(filePath);
      const track = {
        id: generateId(),
        path: filePath,
        name: path.basename(filePath, path.extname(filePath)),
        filename: path.basename(filePath),
        ext: path.extname(filePath).toLowerCase(),
        size: stats.size,
        addedAt: Date.now()
      };
      tracks.push(track);
    } catch (err) {
      console.error(`Error processing file ${filePath}:`, err);
    }
  }
  
  return tracks;
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

async function importPlaylist() {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: [
      { name: '播放列表', extensions: ['m3u', 'm3u8', 'pls'] }
    ]
  });

  if (!result.canceled && result.filePaths.length > 0) {
    const playlistPath = result.filePaths[0];
    const tracks = await parsePlaylist(playlistPath);
    mainWindow.webContents.send('files-added', tracks);
  }
}

async function parsePlaylist(playlistPath) {
  const content = await fs.promises.readFile(playlistPath, 'utf-8');
  const ext = path.extname(playlistPath).toLowerCase();
  const tracks = [];
  const playlistDir = path.dirname(playlistPath);

  if (ext === '.m3u' || ext === '.m3u8') {
    const lines = content.split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#')) {
        let filePath = trimmed;
        if (!path.isAbsolute(trimmed)) {
          filePath = path.resolve(playlistDir, trimmed);
        }
        if (fs.existsSync(filePath)) {
          const stats = await fs.promises.stat(filePath);
          tracks.push({
            id: generateId(),
            path: filePath,
            name: path.basename(filePath, path.extname(filePath)),
            filename: path.basename(filePath),
            ext: path.extname(filePath).toLowerCase(),
            size: stats.size,
            addedAt: Date.now()
          });
        }
      }
    }
  } else if (ext === '.pls') {
    const lines = content.split('\n');
    for (const line of lines) {
      const match = line.match(/^File\d+=(.+)$/i);
      if (match) {
        let filePath = match[1].trim();
        if (!path.isAbsolute(filePath)) {
          filePath = path.resolve(playlistDir, filePath);
        }
        if (fs.existsSync(filePath)) {
          const stats = await fs.promises.stat(filePath);
          tracks.push({
            id: generateId(),
            path: filePath,
            name: path.basename(filePath, path.extname(filePath)),
            filename: path.basename(filePath),
            ext: path.extname(filePath).toLowerCase(),
            size: stats.size,
            addedAt: Date.now()
          });
        }
      }
    }
  }

  return tracks;
}

async function exportPlaylist() {
  const result = await dialog.showSaveDialog(mainWindow, {
    defaultPath: 'playlist.m3u',
    filters: [
      { name: 'M3U 播放列表', extensions: ['m3u', 'm3u8'] },
      { name: 'PLS 播放列表', extensions: ['pls'] }
    ]
  });

  if (!result.canceled && result.filePath) {
    mainWindow.webContents.send('export-playlist-request', result.filePath);
  }
}

function showAbout() {
  dialog.showMessageBox(mainWindow, {
    type: 'info',
    title: '关于 LMusic Player',
    message: 'LMusic Player v1.0.0',
    detail: '一个基于 Electron + React 构建的本地音乐播放器\n支持多种音频格式：MP3, AAC, WAV, FLAC, OGG, M4A 等'
  });
}

ipcMain.handle('get-audio-metadata', async (event, filePath) => {
  try {
    const musicMetadata = require('music-metadata');
    const metadata = await musicMetadata.parseFile(filePath);
    return {
      title: metadata.common.title || path.basename(filePath, path.extname(filePath)),
      artist: metadata.common.artist || '未知艺术家',
      album: metadata.common.album || '未知专辑',
      year: metadata.common.year,
      duration: metadata.format.duration,
      sampleRate: metadata.format.sampleRate,
      bitrate: metadata.format.bitrate,
      channels: metadata.format.numberOfChannels,
      cover: metadata.common.picture ? metadata.common.picture[0] : null
    };
  } catch (err) {
    console.error('Error reading metadata:', err);
    return null;
  }
});

ipcMain.handle('read-file', async (event, filePath) => {
  try {
    const buffer = await fs.promises.readFile(filePath);
    return buffer.toString('base64');
  } catch (err) {
    console.error('Error reading file:', err);
    return null;
  }
});

ipcMain.handle('get-file-url', (event, filePath) => {
  return `file:///${filePath.replace(/\\/g, '/')}`;
});

ipcMain.on('export-playlist', async (event, { filePath, tracks }) => {
  try {
    const ext = path.extname(filePath).toLowerCase();
    let content = '';

    if (ext === '.m3u' || ext === '.m3u8') {
      content = '#EXTM3U\n';
      for (const track of tracks) {
        content += `#EXTINF:${Math.floor(track.duration || -1)},${track.artist || 'Unknown'} - ${track.title || track.name}\n`;
        content += `${track.path}\n`;
      }
    } else if (ext === '.pls') {
      content = '[playlist]\n';
      tracks.forEach((track, index) => {
        const num = index + 1;
        content += `File${num}=${track.path}\n`;
        content += `Title${num}=${track.artist || 'Unknown'} - ${track.title || track.name}\n`;
        content += `Length${num}=${Math.floor(track.duration || -1)}\n`;
      });
      content += `NumberOfEntries=${tracks.length}\n`;
      content += 'Version=2\n';
    }

    await fs.promises.writeFile(filePath, content, 'utf-8');
    event.reply('export-playlist-result', { success: true });
  } catch (err) {
    console.error('Error exporting playlist:', err);
    event.reply('export-playlist-result', { success: false, error: err.message });
  }
});

ipcMain.on('open-file-dialog', async () => {
  await openFiles();
});

ipcMain.on('open-folder-dialog', async () => {
  await openFolder();
});

function getDefaultMusicFolder() {
  return path.join(os.homedir(), 'Music');
}

async function scanMusicLibrary(directories) {
  const allFiles = [];
  
  for (const dir of directories) {
    if (fs.existsSync(dir)) {
      const files = await scanFolder(dir);
      allFiles.push(...files);
    }
  }
  
  return allFiles;
}

async function processTrackWithMetadata(filePath) {
  try {
    const stats = await fs.promises.stat(filePath);
    const musicMetadata = require('music-metadata');
    const metadata = await musicMetadata.parseFile(filePath);
    
    return {
      id: generateId(),
      path: filePath,
      name: path.basename(filePath, path.extname(filePath)),
      filename: path.basename(filePath),
      ext: path.extname(filePath).toLowerCase(),
      size: stats.size,
      addedAt: Date.now(),
      title: metadata.common.title || path.basename(filePath, path.extname(filePath)),
      artist: metadata.common.artist || '未知艺术家',
      album: metadata.common.album || '未知专辑',
      genre: metadata.common.genre && metadata.common.genre.length > 0 ? metadata.common.genre[0] : '未知流派',
      year: metadata.common.year,
      duration: metadata.format.duration,
      cover: metadata.common.picture ? metadata.common.picture[0] : null
    };
  } catch (err) {
    console.error(`Error processing file ${filePath}:`, err);
    const stats = await fs.promises.stat(filePath);
    return {
      id: generateId(),
      path: filePath,
      name: path.basename(filePath, path.extname(filePath)),
      filename: path.basename(filePath),
      ext: path.extname(filePath).toLowerCase(),
      size: stats.size,
      addedAt: Date.now(),
      title: path.basename(filePath, path.extname(filePath)),
      artist: '未知艺术家',
      album: '未知专辑',
      genre: '未知流派',
      duration: null
    };
  }
}

function categorizeTracks(tracks) {
  const byArtist = {};
  const byAlbum = {};
  const byGenre = {};
  
  for (const track of tracks) {
    const artist = track.artist || '未知艺术家';
    const album = track.album || '未知专辑';
    const genre = track.genre || '未知流派';
    
    if (!byArtist[artist]) byArtist[artist] = [];
    byArtist[artist].push(track);
    
    if (!byAlbum[album]) byAlbum[album] = [];
    byAlbum[album].push(track);
    
    if (!byGenre[genre]) byGenre[genre] = [];
    byGenre[genre].push(track);
  }
  
  return { byArtist, byAlbum, byGenre };
}

ipcMain.handle('get-music-library', async () => {
  return musicLibrary;
});

ipcMain.handle('scan-music-library', async (event, directories) => {
  try {
    const dirs = directories || [getDefaultMusicFolder()];
    const files = await scanMusicLibrary(dirs);
    
    const tracks = [];
    for (const file of files) {
      const track = await processTrackWithMetadata(file);
      tracks.push(track);
    }
    
    const { byArtist, byAlbum, byGenre } = categorizeTracks(tracks);
    
    musicLibrary = {
      tracks,
      byArtist,
      byAlbum,
      byGenre,
      scanDirectories: dirs,
      lastScanned: Date.now()
    };
    
    return musicLibrary;
  } catch (err) {
    console.error('Error scanning music library:', err);
    return null;
  }
});

ipcMain.handle('select-scan-directory', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory', 'multiSelections'],
    title: '选择音乐扫描目录'
  });
  
  if (!result.canceled && result.filePaths.length > 0) {
    return result.filePaths;
  }
  return null;
});

ipcMain.handle('get-default-music-folder', () => {
  return getDefaultMusicFolder();
});

function createMiniWindow() {
  if (miniWindow) {
    miniWindow.focus();
    return miniWindow;
  }
  
  miniWindow = new BrowserWindow({
    width: 320,
    height: 80,
    frame: false,
    alwaysOnTop: true,
    transparent: true,
    resizable: false,
    skipTaskbar: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });
  
  miniWindow.loadFile(path.join(__dirname, 'renderer', 'mini.html'));
  
  miniWindow.on('closed', () => {
    miniWindow = null;
  });
  
  return miniWindow;
}

ipcMain.handle('toggle-mini-player', async () => {
  if (miniWindow) {
    miniWindow.close();
    miniWindow = null;
    return false;
  } else {
    createMiniWindow();
    return true;
  }
});

ipcMain.handle('set-mini-player-opacity', async (event, opacity) => {
  if (miniWindow) {
    miniWindow.setOpacity(Math.max(0.1, Math.min(1, opacity)));
    return true;
  }
  return false;
});

ipcMain.handle('set-mini-player-click-through', async (event, enabled) => {
  if (miniWindow) {
    miniWindow.setIgnoreMouseEvents(enabled, { forward: true });
    return true;
  }
  return false;
});

ipcMain.on('mini-player-control', (event, action) => {
  if (mainWindow) {
    mainWindow.webContents.send(`player-${action}`);
  }
});

ipcMain.on('update-mini-player', (event, data) => {
  if (miniWindow) {
    miniWindow.webContents.send('mini-player-update', data);
  }
});

ipcMain.handle('read-lrc-file', async (event, audioPath) => {
  try {
    const lrcPath = audioPath.replace(/\.[^.]+$/, '.lrc');
    
    if (fs.existsSync(lrcPath)) {
      const content = await fs.promises.readFile(lrcPath, 'utf-8');
      return { success: true, content, path: lrcPath };
    }
    
    const altLrcPath = audioPath.replace(/\.[^.]+$/, '.LRC');
    if (fs.existsSync(altLrcPath)) {
      const content = await fs.promises.readFile(altLrcPath, 'utf-8');
      return { success: true, content, path: altLrcPath };
    }
    
    return { success: false, error: 'No LRC file found' };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('read-audio-tags', async (event, filePath) => {
  try {
    const musicMetadata = require('music-metadata');
    const metadata = await musicMetadata.parseFile(filePath);
    
    return {
      success: true,
      tags: {
        title: metadata.common.title || '',
        artist: metadata.common.artist || '',
        album: metadata.common.album || '',
        genre: metadata.common.genre && metadata.common.genre.length > 0 ? metadata.common.genre[0] : '',
        year: metadata.common.year || '',
        cover: metadata.common.picture ? metadata.common.picture[0] : null
      }
    };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('write-audio-tags', async (event, filePath, tags) => {
  try {
    const NodeID3 = require('node-id3');
    
    const tagsToWrite = {};
    if (tags.title) tagsToWrite.title = tags.title;
    if (tags.artist) tagsToWrite.artist = tags.artist;
    if (tags.album) tagsToWrite.album = tags.album;
    if (tags.genre) tagsToWrite.genre = tags.genre;
    if (tags.year) tagsToWrite.year = tags.year.toString();
    if (tags.cover) {
      tagsToWrite.image = {
        mime: tags.cover.format,
        type: { id: 3, name: 'front cover' },
        imageBuffer: Buffer.from(tags.cover.data)
      };
    }
    
    const success = NodeID3.write(tagsToWrite, filePath);
    return { success: !!success };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('batch-write-audio-tags', async (event, files) => {
  const results = [];
  const NodeID3 = require('node-id3');
  
  for (const file of files) {
    try {
      const tagsToWrite = {};
      if (file.tags.title) tagsToWrite.title = file.tags.title;
      if (file.tags.artist) tagsToWrite.artist = file.tags.artist;
      if (file.tags.album) tagsToWrite.album = file.tags.album;
      if (file.tags.genre) tagsToWrite.genre = file.tags.genre;
      if (file.tags.year) tagsToWrite.year = file.tags.year.toString();
      if (file.tags.cover) {
        tagsToWrite.image = {
          mime: file.tags.cover.format,
          type: { id: 3, name: 'front cover' },
          imageBuffer: Buffer.from(file.tags.cover.data)
        };
      }
      
      const success = NodeID3.write(tagsToWrite, file.path);
      results.push({ path: file.path, success: !!success });
    } catch (err) {
      results.push({ path: file.path, success: false, error: err.message });
    }
  }
  
  return results;
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
