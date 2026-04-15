import React, { useState, useEffect, useCallback } from 'react';
import { usePlayer } from '../context/PlayerContext';
import { usePlaylist } from '../context/PlaylistContext';
import './MusicLibrary.css';

const MusicLibrary = ({ onClose }) => {
  const { playTrack } = usePlayer();
  const { addTracksToQueue } = usePlaylist();
  
  const [library, setLibrary] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [viewMode, setViewMode] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [scanDirectories, setScanDirectories] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    loadLibrary();
    loadDefaultFolder();
  }, []);

  const loadDefaultFolder = async () => {
    if (window.electronAPI) {
      const folder = await window.electronAPI.getDefaultMusicFolder();
      setScanDirectories([folder]);
    }
  };

  const loadLibrary = async () => {
    if (window.electronAPI) {
      const lib = await window.electronAPI.getMusicLibrary();
      if (lib && lib.tracks.length > 0) {
        setLibrary(lib);
      }
    }
  };

  const handleScanLibrary = async () => {
    setIsLoading(true);
    try {
      if (window.electronAPI) {
        const lib = await window.electronAPI.scanMusicLibrary(scanDirectories);
        if (lib) {
          setLibrary(lib);
        }
      }
    } catch (err) {
      console.error('Error scanning library:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectDirectory = async () => {
    if (window.electronAPI) {
      const dirs = await window.electronAPI.selectScanDirectory();
      if (dirs && dirs.length > 0) {
        setScanDirectories(prev => [...prev, ...dirs]);
      }
    }
  };

  const handleRemoveDirectory = (index) => {
    setScanDirectories(prev => prev.filter((_, i) => i !== index));
  };

  const handlePlayTrack = async (track) => {
    await playTrack(track);
  };

  const handleAddToQueue = (tracks) => {
    addTracksToQueue(tracks);
  };

  const formatDuration = (seconds) => {
    if (!seconds || isNaN(seconds)) return '--:--';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getFilteredTracks = () => {
    if (!library) return [];
    
    let tracks = [];
    
    if (viewMode === 'all') {
      tracks = library.tracks;
    } else if (viewMode === 'artist' && selectedCategory) {
      tracks = library.byArtist[selectedCategory] || [];
    } else if (viewMode === 'album' && selectedCategory) {
      tracks = library.byAlbum[selectedCategory] || [];
    } else if (viewMode === 'genre' && selectedCategory) {
      tracks = library.byGenre[selectedCategory] || [];
    }
    
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      tracks = tracks.filter(track => 
        (track.title && track.title.toLowerCase().includes(query)) ||
        (track.artist && track.artist.toLowerCase().includes(query)) ||
        (track.album && track.album.toLowerCase().includes(query))
      );
    }
    
    return tracks;
  };

  const getCategories = () => {
    if (!library) return [];
    
    switch (viewMode) {
      case 'artist':
        return Object.keys(library.byArtist).sort();
      case 'album':
        return Object.keys(library.byAlbum).sort();
      case 'genre':
        return Object.keys(library.byGenre).sort();
      default:
        return [];
    }
  };

  const getCategoryCount = (category) => {
    if (!library) return 0;
    
    switch (viewMode) {
      case 'artist':
        return library.byArtist[category]?.length || 0;
      case 'album':
        return library.byAlbum[category]?.length || 0;
      case 'genre':
        return library.byGenre[category]?.length || 0;
      default:
        return 0;
    }
  };

  const tracks = getFilteredTracks();
  const categories = getCategories();

  return (
    <div className="music-library-overlay">
      <div className="music-library">
        <div className="library-header">
          <h2>音乐库</h2>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>

        <div className="library-scan-section">
          <div className="scan-directories">
            <label>扫描目录：</label>
            <div className="directory-list">
              {scanDirectories.map((dir, index) => (
                <div key={index} className="directory-item">
                  <span className="directory-path">{dir}</span>
                  <button 
                    className="remove-dir-btn"
                    onClick={() => handleRemoveDirectory(index)}
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
            <button className="add-dir-btn" onClick={handleSelectDirectory}>
              + 添加目录
            </button>
          </div>
          <button 
            className="scan-btn" 
            onClick={handleScanLibrary}
            disabled={isLoading || scanDirectories.length === 0}
          >
            {isLoading ? '扫描中...' : '扫描音乐库'}
          </button>
        </div>

        <div className="library-search">
          <input
            type="text"
            placeholder="搜索歌曲、歌手、专辑..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="library-content">
          <div className="library-sidebar">
            <div className="view-tabs">
              <button 
                className={`view-tab ${viewMode === 'all' ? 'active' : ''}`}
                onClick={() => { setViewMode('all'); setSelectedCategory(null); }}
              >
                全部歌曲
              </button>
              <button 
                className={`view-tab ${viewMode === 'artist' ? 'active' : ''}`}
                onClick={() => { setViewMode('artist'); setSelectedCategory(null); }}
              >
                歌手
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

            {viewMode !== 'all' && (
              <div className="category-list">
                {categories.map(category => (
                  <div
                    key={category}
                    className={`category-item ${selectedCategory === category ? 'active' : ''}`}
                    onClick={() => setSelectedCategory(category)}
                  >
                    <span className="category-name">{category}</span>
                    <span className="category-count">{getCategoryCount(category)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="library-main">
            {!library ? (
              <div className="library-empty">
                <div className="empty-icon">🎵</div>
                <p>音乐库为空</p>
                <p className="empty-hint">添加扫描目录后点击"扫描音乐库"开始</p>
              </div>
            ) : tracks.length === 0 ? (
              <div className="library-empty">
                <div className="empty-icon">🔍</div>
                <p>没有找到匹配的歌曲</p>
              </div>
            ) : (
              <>
                <div className="track-list-header">
                  <span className="col-title">标题</span>
                  <span className="col-artist">歌手</span>
                  <span className="col-album">专辑</span>
                  <span className="col-duration">时长</span>
                </div>
                <div className="track-list-content">
                  {tracks.map((track, index) => (
                    <div
                      key={track.id || index}
                      className="library-track-item"
                      onDoubleClick={() => handlePlayTrack(track)}
                    >
                      <span className="col-title">
                        {track.title || track.name}
                      </span>
                      <span className="col-artist">{track.artist || '未知'}</span>
                      <span className="col-album">{track.album || '未知'}</span>
                      <span className="col-duration">{formatDuration(track.duration)}</span>
                      <div className="track-item-actions">
                        <button
                          className="action-btn"
                          onClick={() => handleAddToQueue([track])}
                          title="添加到播放列表"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {library && (
          <div className="library-footer">
            <span>共 {library.tracks.length} 首歌曲</span>
            <span>|</span>
            <span>{Object.keys(library.byArtist).length} 位歌手</span>
            <span>|</span>
            <span>{Object.keys(library.byAlbum).length} 张专辑</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default MusicLibrary;
