import React, { useState, useCallback } from 'react';
import { useLibrary } from '../context/LibraryContext';
import { usePlaylist } from '../context/PlaylistContext';
import { usePlayer } from '../context/PlayerContext';
import './Library.css';

const formatDuration = (seconds) => {
  if (!seconds || isNaN(seconds)) return '--:--';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
};

const Library = () => {
  const {
    library,
    scanDirectories,
    isScanning,
    viewMode,
    selectedArtist,
    selectedAlbum,
    selectedGenre,
    setViewMode,
    setSelectedArtist,
    setSelectedAlbum,
    setSelectedGenre,
    scanLibrary,
    addScanDirectory,
    removeScanDirectory,
    getArtists,
    getAlbums,
    getGenres,
    getFilteredTracks
  } = useLibrary();

  const { addTracksToQueue, playAtIndex, queue } = usePlaylist();
  const { currentTrack, playTrack } = usePlayer();
  const [showMetadataEditor, setShowMetadataEditor] = useState(false);
  const [editingTrack, setEditingTrack] = useState(null);

  const artists = getArtists();
  const albums = getAlbums();
  const genres = getGenres();
  const filteredTracks = getFilteredTracks();

  const handlePlayTrack = useCallback((track) => {
    playTrack(track);
  }, [playTrack]);

  const handleAddToQueue = useCallback((track) => {
    addTracksToQueue([track]);
  }, [addTracksToQueue]);

  const handleAddAllToQueue = useCallback(() => {
    addTracksToQueue(filteredTracks);
  }, [addTracksToQueue, filteredTracks]);

  const handleEditMetadata = useCallback((track) => {
    setEditingTrack(track);
    setShowMetadataEditor(true);
  }, []);

  const renderCategoryPanel = () => {
    if (viewMode === 'all') return null;

    let items = [];
    let title = '';
    let onSelect = () => {};
    let selected = null;

    if (viewMode === 'artist') {
      items = artists;
      title = '歌手';
      onSelect = setSelectedArtist;
      selected = selectedArtist;
    } else if (viewMode === 'album') {
      items = albums;
      title = '专辑';
      onSelect = setSelectedAlbum;
      selected = selectedAlbum;
    } else if (viewMode === 'genre') {
      items = genres;
      title = '流派';
      onSelect = setSelectedGenre;
      selected = selectedGenre;
    }

    return (
      <div className="category-panel">
        <div className="category-header">{title}</div>
        <div className="category-list">
          {items.map((item) => (
            <div
              key={item.name}
              className={`category-item ${selected === item.name || selected?.name === item.name ? 'active' : ''}`}
              onClick={() => onSelect(item.name === selected ? null : item)}
            >
              <span className="category-name">{item.name}</span>
              <span className="category-count">{item.count}</span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="library-container">
      <div className="library-header">
        <span className="library-title">音乐库 ({library.length} 首)</span>
        <div className="library-actions">
          {isScanning ? (
            <div className="scanning-indicator">
              <div className="scanning-spinner"></div>
              <span>扫描中...</span>
            </div>
          ) : null}
          <button className="library-btn" onClick={addScanDirectory}>
            <span>+</span>
            <span>添加目录</span>
          </button>
          <button className="library-btn primary" onClick={scanLibrary} disabled={isScanning}>
            <span>⟳</span>
            <span>扫描</span>
          </button>
          <button className="library-btn" onClick={handleAddAllToQueue} disabled={filteredTracks.length === 0}>
            <span>▶</span>
            <span>全部播放</span>
          </button>
        </div>
      </div>

      <div className="library-content">
        <div className="library-sidebar">
          <div className="view-tabs">
            <div
              className={`view-tab ${viewMode === 'all' ? 'active' : ''}`}
              onClick={() => { setViewMode('all'); setSelectedArtist(null); setSelectedAlbum(null); setSelectedGenre(null); }}
            >
              <span className="view-tab-icon">🎵</span>
              <span>全部歌曲</span>
            </div>
            <div
              className={`view-tab ${viewMode === 'artist' ? 'active' : ''}`}
              onClick={() => { setViewMode('artist'); setSelectedAlbum(null); setSelectedGenre(null); }}
            >
              <span className="view-tab-icon">🎤</span>
              <span>歌手</span>
            </div>
            <div
              className={`view-tab ${viewMode === 'album' ? 'active' : ''}`}
              onClick={() => { setViewMode('album'); setSelectedArtist(null); setSelectedGenre(null); }}
            >
              <span className="view-tab-icon">💿</span>
              <span>专辑</span>
            </div>
            <div
              className={`view-tab ${viewMode === 'genre' ? 'active' : ''}`}
              onClick={() => { setViewMode('genre'); setSelectedArtist(null); setSelectedAlbum(null); }}
            >
              <span className="view-tab-icon">🎸</span>
              <span>流派</span>
            </div>
          </div>

          <div className="scan-directories">
            <div className="scan-directories-title">扫描目录</div>
            <div className="scan-directory-list">
              {scanDirectories.length === 0 ? (
                <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>默认: 系统音乐文件夹</span>
              ) : (
                scanDirectories.map((dir) => (
                  <div key={dir} className="scan-directory-item">
                    <span className="scan-directory-path" title={dir}>{dir}</span>
                    <button
                      className="scan-directory-remove"
                      onClick={() => removeScanDirectory(dir)}
                      title="移除"
                    >
                      ×
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="library-main">
          {renderCategoryPanel()}

          <div className="tracks-panel">
            <div className="tracks-header">
              <span className="tracks-header-title">歌曲</span>
              <span className="tracks-header-artist">歌手</span>
              <span className="tracks-header-album">专辑</span>
              <span className="tracks-header-duration">时长</span>
            </div>

            <div className="tracks-list">
              {filteredTracks.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-icon">🎵</div>
                  <div className="empty-state-text">
                    {library.length === 0 ? '点击"扫描"按钮添加音乐' : '该分类下没有歌曲'}
                  </div>
                </div>
              ) : (
                filteredTracks.map((track, index) => (
                  <div
                    key={track.id}
                    className={`track-item ${currentTrack?.id === track.id ? 'playing' : ''}`}
                    onDoubleClick={() => handlePlayTrack(track)}
                  >
                    <span className="track-number">{index + 1}</span>
                    <div className="track-info">
                      <div className="track-cover-placeholder">🎵</div>
                      <div className="track-details">
                        <div className="track-title">{track.title}</div>
                        <div className="track-artist">{track.artist}</div>
                      </div>
                    </div>
                    <span className="track-artist-cell">{track.artist}</span>
                    <span className="track-album-cell">{track.album}</span>
                    <span className="track-duration">{formatDuration(track.duration)}</span>
                    <div className="track-actions">
                      <button
                        className="track-action-btn"
                        onClick={() => handlePlayTrack(track)}
                        title="播放"
                      >
                        ▶
                      </button>
                      <button
                        className="track-action-btn"
                        onClick={() => handleAddToQueue(track)}
                        title="添加到队列"
                      >
                        +
                      </button>
                      <button
                        className="track-action-btn"
                        onClick={() => handleEditMetadata(track)}
                        title="编辑信息"
                      >
                        ✎
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Library;
