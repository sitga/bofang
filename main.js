const { app, BrowserWindow, ipcMain, dialog, Menu, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

let mainWindow;
let miniPlayerWindow = null;

const SUPPORTED_FORMATS = [
  '.mp3', '.aac', '.wav', '.flac', '.ogg', '.m4a',
  '.dsd', '.dff', '.dsf', '.alac', '.aiff', '.ape', '.wma'
];

const CONFIG_PATH = path.join(app.getPath('userData'), 'config.json');

function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const data = fs.readFileSync(CONFIG_PATH, 'utf-8');
      return JSON.parse(data);
    }
  } catch (err) {
    console.error('Error loading config:', err);
  }
  return { scanDirectories: [], library: [] };
}

function saveConfig(config) {
  try {
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error saving config:', err);
  }
}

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

// ==================== 音乐库扫描与分类功能 ====================

async function scanLibraryDirectory(dirPath) {
  const files = [];
  
  async function scan(dir) {
    try {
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
    } catch (err) {
      console.error(`Error scanning directory ${dir}:`, err);
    }
  }

  await scan(dirPath);
  return files;
}

async function getMusicMetadata(filePath) {
  try {
    const musicMetadata = require('music-metadata');
    const metadata = await musicMetadata.parseFile(filePath);
    return {
      title: metadata.common.title || path.basename(filePath, path.extname(filePath)),
      artist: metadata.common.artist || '未知艺术家',
      album: metadata.common.album || '未知专辑',
      genre: metadata.common.genre?.[0] || '未知流派',
      year: metadata.common.year,
      duration: metadata.format.duration,
      cover: metadata.common.picture ? metadata.common.picture[0] : null
    };
  } catch (err) {
    console.error('Error reading metadata:', err);
    return {
      title: path.basename(filePath, path.extname(filePath)),
      artist: '未知艺术家',
      album: '未知专辑',
      genre: '未知流派',
      duration: 0
    };
  }
}

ipcMain.handle('get-library-config', () => {
  return loadConfig();
});

ipcMain.handle('save-library-config', (event, config) => {
  saveConfig(config);
});

ipcMain.handle('scan-library-directories', async () => {
  const config = loadConfig();
  const allFiles = [];
  
  const directories = config.scanDirectories.length > 0 
    ? config.scanDirectories 
    : [path.join(os.homedir(), 'Music')];
  
  for (const dir of directories) {
    if (fs.existsSync(dir)) {
      const files = await scanLibraryDirectory(dir);
      allFiles.push(...files);
    }
  }
  
  const library = [];
  for (const filePath of allFiles) {
    const metadata = await getMusicMetadata(filePath);
    library.push({
      id: generateId(),
      path: filePath,
      ...metadata,
      addedAt: Date.now()
    });
  }
  
  config.library = library;
  saveConfig(config);
  
  return library;
});

ipcMain.handle('add-scan-directory', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory']
  });
  
  if (!result.canceled && result.filePaths.length > 0) {
    const config = loadConfig();
    const newDir = result.filePaths[0];
    if (!config.scanDirectories.includes(newDir)) {
      config.scanDirectories.push(newDir);
      saveConfig(config);
    }
    return config.scanDirectories;
  }
  return null;
});

ipcMain.handle('remove-scan-directory', (event, dirPath) => {
  const config = loadConfig();
  config.scanDirectories = config.scanDirectories.filter(d => d !== dirPath);
  saveConfig(config);
  return config.scanDirectories;
});

// ==================== 歌词文件读取功能 ====================

ipcMain.handle('read-lyrics-file', async (event, audioPath) => {
  try {
    const dir = path.dirname(audioPath);
    const baseName = path.basename(audioPath, path.extname(audioPath));
    const lrcPath = path.join(dir, baseName + '.lrc');
    
    if (fs.existsSync(lrcPath)) {
      const content = await fs.promises.readFile(lrcPath, 'utf-8');
      return { success: true, content, path: lrcPath };
    }
    
    const files = await fs.promises.readdir(dir);
    const lrcFile = files.find(f => f.toLowerCase().endsWith('.lrc') && 
      f.toLowerCase().includes(baseName.toLowerCase()));
    
    if (lrcFile) {
      const fullPath = path.join(dir, lrcFile);
      const content = await fs.promises.readFile(fullPath, 'utf-8');
      return { success: true, content, path: fullPath };
    }
    
    return { success: false, error: '未找到歌词文件' };
  } catch (err) {
    console.error('Error reading lyrics file:', err);
    return { success: false, error: err.message };
  }
});

// ==================== 迷你播放器窗口 ====================

function createMiniPlayerWindow() {
  if (miniPlayerWindow) {
    miniPlayerWindow.focus();
    return;
  }
  
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.workAreaSize;
  
  miniPlayerWindow = new BrowserWindow({
    width: 320,
    height: 80,
    x: width - 340,
    y: height - 100,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: false,
    resizable: false,
    transparent: true,
    backgroundColor: '#00000000',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });
  
  miniPlayerWindow.loadFile(path.join(__dirname, 'renderer', 'mini-player.html'));
  
  miniPlayerWindow.on('closed', () => {
    miniPlayerWindow = null;
  });
  
  miniPlayerWindow.setOpacity(0.9);
}

ipcMain.on('toggle-mini-player', () => {
  if (miniPlayerWindow) {
    miniPlayerWindow.close();
    miniPlayerWindow = null;
  } else {
    createMiniPlayerWindow();
  }
});

ipcMain.on('mini-player-control', (event, action) => {
  if (mainWindow) {
    mainWindow.webContents.send('mini-player-action', action);
  }
});

ipcMain.handle('set-mini-player-opacity', (event, opacity) => {
  if (miniPlayerWindow) {
    miniPlayerWindow.setOpacity(opacity);
  }
});

ipcMain.handle('set-mini-player-ignore-mouse', (event, ignore) => {
  if (miniPlayerWindow) {
    miniPlayerWindow.setIgnoreMouseEvents(ignore, { forward: true });
  }
});

// ==================== ID3 标签编辑功能 ====================

ipcMain.handle('update-audio-metadata', async (event, filePath, metadata) => {
  try {
    const NodeID3 = require('node-id3');
    
    const tags = {
      title: metadata.title,
      artist: metadata.artist,
      album: metadata.album,
      genre: metadata.genre
    };
    
    if (metadata.cover && metadata.cover.data) {
      tags.image = {
        mime: metadata.cover.format,
        type: {
          id: 3,
          name: 'front cover'
        },
        description: 'Cover',
        imageBuffer: Buffer.from(metadata.cover.data)
      };
    }
    
    const success = NodeID3.write(tags, filePath);
    
    if (success) {
      const newMetadata = await getMusicMetadata(filePath);
      return { success: true, metadata: newMetadata };
    } else {
      return { success: false, error: '写入标签失败' };
    }
  } catch (err) {
    console.error('Error updating metadata:', err);
    return { success: false, error: err.message };
  }
});

ipcMain.handle('batch-update-metadata', async (event, updates) => {
  const results = [];
  for (const { filePath, metadata } of updates) {
    const result = await ipcMain.emit('update-audio-metadata', event, filePath, metadata);
    results.push({ filePath, ...result });
  }
  return results;
});

// ==================== 应用生命周期 ====================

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
