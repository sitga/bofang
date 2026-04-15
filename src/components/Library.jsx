import React, { useState, useEffect, useCallback } from 'react';
import { usePlayer } from '../context/PlayerContext';
import { usePlaylist } from '../context/PlaylistContext';
import './Library.css';

const Library = () => {
  const { playTrack, metadata, setMetadata } = usePlayer();
  const { addTracksToQueue } = usePlaylist();
  const [library, setLibrary] = useState({ tracks: [], lastScan: null });
  const [config, setConfig] = useState({ scanDirectories: [], autoScan: true });
  const [viewMode, setViewMode] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [isScanning, setIsScanning] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [newDirectory, setNewDirectory] = useState('');

  const loadLibrary = useCallback(async () => {
    if (window.electronAPI) {
      const data = await window.electronAPI.libraryGet();
      setLibrary(data);
    }
  }, []);

  const loadConfig = useCallback(async () => {
    if (window.electronAPI) {
      const cfg = await window.electronAPI.libraryGetConfig();
      setConfig(cfg);
    }
  }, []);

  useEffect(() => {
    loadLibrary();
    loadConfig();
  }, [loadLibrary, loadConfig]);

  const scanLibrary = async () => {
    setIsScanning(true);
    if (window.electronAPI) {
      const data = await window.electronAPI.libraryScan();
      setLibrary(data);
    }
    setIsScanning(false);
  };

  const addDirectory = async () => {
    if (newDirectory && !config.scanDirectories.includes(newDirectory)) {
      const newConfig = {
        ...config,
        scanDirectories: [...config.scanDirectories, newDirectory]
      };
      await window.electronAPI.librarySaveConfig(newConfig);
      setConfig(newConfig);
      setNewDirectory('');
    }
  };

  const removeDirectory = async (dir) => {
    const newConfig = {
      ...config,
      scanDirectories: config.scanDirectories.filter(d => d !== dir)
    };
    await window.electronAPI.librarySaveConfig(newConfig);
    setConfig(newConfig);
  };

  const getCategories = (field) => {
    const categories = {};
    library.tracks.forEach(track => {
      const value = track[field] || '未知';
      if (!categories[value]) categories[value] = [];
      categories[value].push(track);
    });
    return categories;
  };

  const categories = {
    artists: getCategories('artist'),
    albums: getCategories('album'),
    genres: getCategories('genre')
  };

  const getDisplayTracks = () => {
    if (viewMode === 'all') return library.tracks;
    if (selectedCategory) {
      return categories[viewMode === 'artist' ? 'artists' : viewMode === 'album' ? 'albums' : 'genres'][selectedCategory] || [];
    }
    return library.tracks;
  };

  const playTrackFromLibrary = (track) => {
    addTracksToQueue([track]);
    playTrack(track);
  };

  const formatDuration = (seconds) => {
    if (!seconds || isNaN(seconds)) return '--:--';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const renderCategoryList = () => {
    const categoryMap = {
      artist: categories.artists,
      album: categories.albums,
      genre: categories.genres
    };
    const cats = categoryMap[viewMode] || {};
    
    return (
      <div className="category-sidebar">
        <div className="category-header">
          {viewMode === 'artist' ? '艺术家' : viewMode === 'album' ? '专辑' : '流派'}
        </div>
        <div className="category-list">
          {Object.keys(cats).sort().map(cat => (
            <div
              key={cat}
              className={`category-item ${selectedCategory === cat ? 'active' : ''}`}
              onClick={() => setSelectedCategory(cat)}
            >
              <span className="category-name">{cat}</span>
              <span className="category-count">{cats[cat].length}</span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="library-container">
      <div className="library-header">
        <div className="header-left">
          <h2>音乐库</h2>
          <span className="track-count">{library.tracks.length} 首曲目</span>
        </div>
        <div className="header-right">
          <div className="view-tabs">
            <button
              className={`view-tab ${viewMode === 'all' ? 'active' : ''}`}
              onClick={() => { setViewMode('all'); setSelectedCategory(null); }}
            >
              全部
            </button>
            <button
              className={`view-tab ${viewMode === 'artist' ? 'active' : ''}`}
              onClick={() => { setViewMode('artist'); setSelectedCategory(null); }}
            >
              艺术家
            </button>
            <button
              className={`view-tab ${viewMode === 'album' ? 'active' : ''}`}
              onClick={() => { setViewMode('album'); setSelectedCategory(null); }}
            >
              专辑
            </button>
            <button
              className={`view-tab ${viewMode === 'genre' ? 'active' : ''}`}
              onClick={() => { setViewMode('genre'); setSelectedCategory(null); }}
            >
              流派
            </button>
          </div>
          <button className="scan-btn" onClick={scanLibrary} disabled={isScanning}>
            {isScanning ? '扫描中...' : '🔄 扫描音乐库'}
          </button>
          <button className="settings-btn" onClick={() => setShowSettings(!showSettings)}>
            ⚙️
          </button>
        </div>
      </div>

      {showSettings && (
        <div className="settings-panel">
          <div className="settings-header">扫描目录设置</div>
          <div className="settings-content">
            <div className="directory-list">
              {config.scanDirectories.map((dir, idx) => (
                <div key={idx} className="directory-item">
                  <span className="directory-path">{dir}</span>
                  <button className="remove-dir-btn" onClick={() => removeDirectory(dir)}>✕</button>
                </div>
              ))}
            </div>
            <div className="add-directory-form">
              <input
                type="text"
                placeholder="输入目录路径..."
                value={newDirectory}
                onChange={(e) => setNewDirectory(e.target.value)}
              />
              <button onClick={addDirectory}>添加</button>
            </div>
          </div>
        </div>
      )}

      <div className="library-content">
        {viewMode !== 'all' && renderCategoryList()}
        <div className="track-list-container">
          {getDisplayTracks().length === 0 ? (
            <div className="empty-library">
              <div className="empty-icon">📚</div>
              <p>音乐库为空</p>
              <p className="empty-hint">点击"扫描音乐库"按钮开始扫描本地音乐</p>
            </div>
          ) : (
            <div className="track-list">
              {getDisplayTracks().map((track, index) => (
                <div
                  key={track.id}
                  className="track-item"
                  onDoubleClick={() => playTrackFromLibrary(track)}
                >
                  <div className="track-index">
                    <span className="play-icon">▶</span>
                  </div>
                  <div className="track-info">
                    <div className="track-name">{track.title || track.name}</div>
                    <div className="track-meta">
                      <span className="track-artist">{track.artist}</span>
                      <span className="track-album">{track.album}</span>
                    </div>
                  </div>
                  <div className="track-duration">
                    {formatDuration(track.duration)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Library;