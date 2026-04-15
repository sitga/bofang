const { app, BrowserWindow, ipcMain, dialog, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const musicMetadata = require('music-metadata');

let mainWindow;
let miniWindow = null;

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

const CONFIG_PATH = path.join(app.getPath('userData'), 'config.json');
const LIBRARY_PATH = path.join(app.getPath('userData'), 'library.json');

async function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const data = await fs.promises.readFile(CONFIG_PATH, 'utf-8');
      return JSON.parse(data);
    }
  } catch (err) {
    console.error('Error loading config:', err);
  }
  return {
    scanDirectories: [path.join(os.homedir(), 'Music')],
    autoScan: true,
    miniWindowOpacity: 90
  };
}

async function saveConfig(config) {
  try {
    await fs.promises.writeFile(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error saving config:', err);
  }
}

async function loadLibrary() {
  try {
    if (fs.existsSync(LIBRARY_PATH)) {
      const data = await fs.promises.readFile(LIBRARY_PATH, 'utf-8');
      return JSON.parse(data);
    }
  } catch (err) {
    console.error('Error loading library:', err);
  }
  return { tracks: [], lastScan: null };
}

async function saveLibrary(library) {
  try {
    await fs.promises.writeFile(LIBRARY_PATH, JSON.stringify(library, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error saving library:', err);
  }
}

ipcMain.handle('library-get-config', async () => {
  return await loadConfig();
});

ipcMain.handle('library-save-config', async (event, config) => {
  await saveConfig(config);
  return true;
});

ipcMain.handle('library-scan', async () => {
  const config = await loadConfig();
  const library = await loadLibrary();
  const allFiles = [];

  for (const dir of config.scanDirectories) {
    if (fs.existsSync(dir)) {
      const files = await scanFolder(dir);
      allFiles.push(...files);
    }
  }

  const uniqueFiles = [...new Set(allFiles)];
  const tracks = await processFiles(uniqueFiles);

  for (const track of tracks) {
    try {
      const metadata = await musicMetadata.parseFile(track.path);
      track.title = metadata.common.title || track.name;
      track.artist = metadata.common.artist || '未知艺术家';
      track.album = metadata.common.album || '未知专辑';
      track.genre = metadata.common.genre ? metadata.common.genre.join(', ') : '未知流派';
      track.year = metadata.common.year;
      track.duration = metadata.format.duration;
      track.cover = metadata.common.picture ? metadata.common.picture[0] : null;
    } catch (err) {
      track.artist = '未知艺术家';
      track.album = '未知专辑';
      track.genre = '未知流派';
    }
  }

  library.tracks = tracks;
  library.lastScan = Date.now();
  await saveLibrary(library);

  return library;
});

ipcMain.handle('library-get', async () => {
  return await loadLibrary();
});

ipcMain.handle('lrc-read', async (event, filePath) => {
  try {
    const lrcPath = filePath.replace(path.extname(filePath), '.lrc');
    if (fs.existsSync(lrcPath)) {
      return await fs.promises.readFile(lrcPath, 'utf-8');
    }
  } catch (err) {
    console.error('Error reading LRC:', err);
  }
  return null;
});

ipcMain.handle('id3-save', async (event, filePath, tags) => {
  try {
    const musicMetadata = require('music-metadata');
    await musicMetadata.writeTags(filePath, {
      common: {
        title: tags.title,
        artist: tags.artist,
        album: tags.album,
        genre: tags.genre ? tags.genre.split(/[,，]/).map(g => g.trim()) : [],
        year: tags.year ? parseInt(tags.year) : undefined
      }
    });
    return { success: true };
  } catch (err) {
    console.error('Error writing ID3 tags:', err);
    return { success: false, error: err.message };
  }
});

function createMiniWindow() {
  if (miniWindow) {
    miniWindow.focus();
    return;
  }

  miniWindow = new BrowserWindow({
    width: 320,
    height: 120,
    x: 10,
    y: 10,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    resizable: false,
    skipTaskbar: true,
    show: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  miniWindow.loadFile(path.join(__dirname, 'renderer', 'mini.html'));

  miniWindow.once('ready-to-show', () => {
    miniWindow.show();
    mainWindow.hide();
  });

  miniWindow.on('closed', () => {
    miniWindow = null;
  });
}

function switchToMainWindow() {
  if (miniWindow) {
    miniWindow.close();
    miniWindow = null;
  }
  mainWindow.show();
}

ipcMain.on('mini-window-open', () => {
  createMiniWindow();
});

ipcMain.on('mini-window-close', () => {
  switchToMainWindow();
});

ipcMain.on('mini-player-toggle', () => {
  mainWindow.webContents.send('player-toggle');
});

ipcMain.on('mini-player-prev', () => {
  mainWindow.webContents.send('player-prev');
});

ipcMain.on('mini-player-next', () => {
  mainWindow.webContents.send('player-next');
});

ipcMain.on('mini-volume-change', (event, volume) => {
  mainWindow.webContents.send('player-volume', volume);
});

ipcMain.on('mini-set-opacity', (event, opacity) => {
  if (miniWindow) {
    miniWindow.setOpacity(opacity / 100);
  }
});

ipcMain.on('mini-set-click-through', (event, enabled) => {
  if (miniWindow) {
    miniWindow.setIgnoreMouseEvents(enabled, { forward: true });
  }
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
