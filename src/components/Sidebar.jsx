import React, { useState, useCallback } from 'react';
import { usePlaylist } from '../context/PlaylistContext';
import { usePlayer } from '../context/PlayerContext';
import './Sidebar.css';

const Sidebar = ({ activeTab, onTabChange }) => {
  const {
    playlists,
    activePlaylistId,
    setActivePlaylistId,
    createPlaylist,
    deletePlaylist,
    renamePlaylist,
    queue
  } = usePlaylist();

  const { currentTrack, isPlaying } = usePlayer();

  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [showNewPlaylistInput, setShowNewPlaylistInput] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');

  const handleCreatePlaylist = useCallback(() => {
    if (newPlaylistName.trim()) {
      createPlaylist(newPlaylistName.trim());
      setNewPlaylistName('');
      setShowNewPlaylistInput(false);
    }
  }, [newPlaylistName, createPlaylist]);

  const handleStartRename = (playlist) => {
    setEditingId(playlist.id);
    setEditingName(playlist.name);
  };

  const handleRename = useCallback(() => {
    if (editingName.trim() && editingId) {
      renamePlaylist(editingId, editingName.trim());
    }
    setEditingId(null);
    setEditingName('');
  }, [editingName, editingId, renamePlaylist]);

  const handleKeyDown = (e, action) => {
    if (e.key === 'Enter') {
      action();
    } else if (e.key === 'Escape') {
      if (editingId) {
        setEditingId(null);
        setEditingName('');
      }
      if (showNewPlaylistInput) {
        setShowNewPlaylistInput(false);
        setNewPlaylistName('');
      }
    }
  };

  const handleToggleMiniPlayer = () => {
    if (window.electronAPI) {
      window.electronAPI.toggleMiniPlayer();
    }
  };

  const navItems = [
    { id: 'playlist', icon: '📋', label: '播放列表' },
    { id: 'library', icon: '🎵', label: '音乐库' },
    { id: 'lyrics', icon: '📄', label: '歌词' },
    { id: 'visualizer', icon: '📊', label: '频谱' }
  ];

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <h1 className="app-title">LMusic Player</h1>
      </div>

      <div className="sidebar-section">
        <div className="section-header">
          <h3>导航</h3>
        </div>
        <nav className="nav-menu">
          {navItems.map(item => (
            <button
              key={item.id}
              className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
              onClick={() => onTabChange(item.id)}
            >
              <span className="nav-icon">{item.icon}</span>
              <span className="nav-label">{item.label}</span>
            </button>
          ))}
        </nav>
      </div>

      <div className="sidebar-section">
        <div className="section-header">
          <h3>快捷操作</h3>
        </div>
        <div className="quick-actions">
          <button
            className="quick-action-btn"
            onClick={() => window.electronAPI?.openFileDialog()}
          >
            <span className="action-icon">📂</span>
            <span>打开文件</span>
          </button>
          <button
            className="quick-action-btn"
            onClick={() => window.electronAPI?.openFolderDialog()}
          >
            <span className="action-icon">📁</span>
            <span>打开文件夹</span>
          </button>
          <button
            className="quick-action-btn"
            onClick={handleToggleMiniPlayer}
          >
            <span className="action-icon">🪟</span>
            <span>迷你窗口</span>
          </button>
        </div>
      </div>

      <div className="sidebar-section">
        <div className="section-header">
          <h3>播放列表</h3>
          <button
            className="add-playlist-btn"
            onClick={() => setShowNewPlaylistInput(true)}
            title="新建播放列表"
          >
            +
          </button>
        </div>

        {showNewPlaylistInput && (
          <div className="new-playlist-input">
            <input
              type="text"
              placeholder="输入列表名称"
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              onKeyDown={(e) => handleKeyDown(e, handleCreatePlaylist)}
              autoFocus
            />
            <div className="input-actions">
              <button className="btn-confirm" onClick={handleCreatePlaylist}>✓</button>
              <button
                className="btn-cancel"
                onClick={() => {
                  setShowNewPlaylistInput(false);
                  setNewPlaylistName('');
                }}
              >
                ✕
              </button>
            </div>
          </div>
        )}

        <div className="playlist-list">
          {playlists.map((playlist) => (
            <div
              key={playlist.id}
              className={`playlist-item ${activePlaylistId === playlist.id ? 'active' : ''}`}
              onClick={() => setActivePlaylistId(playlist.id)}
            >
              {editingId === playlist.id ? (
                <input
                  type="text"
                  value={editingName}
                  onChange={(e) => setEditingName(e.target.value)}
                  onBlur={handleRename}
                  onKeyDown={(e) => handleKeyDown(e, handleRename)}
                  autoFocus
                  onClick={(e) => e.stopPropagation()}
                />
              ) : (
                <>
                  <div className="playlist-info">
                    <span className="playlist-icon">🎵</span>
                    <span className="playlist-name">{playlist.name}</span>
                    <span className="playlist-count">{playlist.tracks?.length || 0}</span>
                  </div>
                  {playlist.id !== 'default' && (
                    <div className="playlist-actions">
                      <button
                        className="playlist-action"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleStartRename(playlist);
                        }}
                        title="重命名"
                      >
                        ✎
                      </button>
                      <button
                        className="playlist-action delete"
                        onClick={(e) => {
                          e.stopPropagation();
                          deletePlaylist(playlist.id);
                        }}
                        title="删除"
                      >
                        🗑
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          ))}
        </div>
      </div>

      {currentTrack && (
        <div className="sidebar-now-playing">
          <div className="now-playing-label">正在播放</div>
          <div className="now-playing-track">
            <div className={`now-playing-indicator ${isPlaying ? 'playing' : ''}`}>
              <span></span>
              <span></span>
              <span></span>
            </div>
            <div className="now-playing-info">
              <div className="now-playing-title">{currentTrack.title || currentTrack.name}</div>
              <div className="now-playing-artist">{currentTrack.artist || '未知艺术家'}</div>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};

export default Sidebar;
