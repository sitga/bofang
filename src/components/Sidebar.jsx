import React, { useState, useCallback } from 'react';
import { usePlaylist } from '../context/PlaylistContext';
import './Sidebar.css';

const Sidebar = ({ activeView, onViewChange }) => {
  const {
    playlists,
    activePlaylistId,
    setActivePlaylistId,
    createPlaylist,
    deletePlaylist,
    renamePlaylist,
    queue,
    exportPlaylist
  } = usePlaylist();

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

  const handleExportCurrentQueue = () => {
    if (queue.length > 0 && window.electronAPI) {
      window.electronAPI.openFileDialog();
    }
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <h1 className="app-title">LMusic Player</h1>
      </div>

      <div className="sidebar-section">
        <div className="section-header">
          <h3>导航</h3>
        </div>
        <div className="nav-actions">
          <button 
            className={`nav-action-btn ${activeView === 'playlist' ? 'active' : ''}`}
            onClick={() => onViewChange('playlist')}
          >
            <span className="action-icon">📋</span>
            <span>播放队列</span>
          </button>
          <button 
            className={`nav-action-btn ${activeView === 'library' ? 'active' : ''}`}
            onClick={() => onViewChange('library')}
          >
            <span className="action-icon">📚</span>
            <span>音乐库</span>
          </button>
        </div>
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
            className="quick-action-btn mini-window-btn"
            onClick={() => window.electronAPI?.miniWindowOpen()}
            title="切换到迷你窗口模式"
          >
            <span className="action-icon">🖼️</span>
            <span>迷你模式</span>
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
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              onKeyDown={(e) => handleKeyDown(e, handleCreatePlaylist)}
              placeholder="输入播放列表名称"
              autoFocus
            />
            <div className="input-actions">
              <button onClick={handleCreatePlaylist}>确定</button>
              <button onClick={() => {
                setShowNewPlaylistInput(false);
                setNewPlaylistName('');
              }}>取消</button>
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
                  onClick={(e) => e.stopPropagation()}
                  autoFocus
                />
              ) : (
                <>
                  <span className="playlist-icon">🎵</span>
                  <span className="playlist-name">{playlist.name}</span>
                  <span className="playlist-count">{playlist.tracks.length}</span>
                </>
              )}
              {playlist.id !== 'default' && editingId !== playlist.id && (
                <div className="playlist-item-actions">
                  <button
                    className="item-action-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleStartRename(playlist);
                    }}
                    title="重命名"
                  >
                    ✏️
                  </button>
                  <button
                    className="item-action-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      deletePlaylist(playlist.id);
                    }}
                    title="删除"
                  >
                    🗑️
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="sidebar-section">
        <div className="section-header">
          <h3>导入/导出</h3>
        </div>
        <div className="import-export-actions">
          <button 
            className="import-export-btn"
            onClick={() => window.electronAPI?.openFileDialog()}
          >
            导入播放列表
          </button>
          <button 
            className="import-export-btn"
            onClick={() => {
              if (queue.length > 0) {
                window.electronAPI?.exportPlaylist('', queue);
              }
            }}
            disabled={queue.length === 0}
          >
            导出当前列表
          </button>
        </div>
      </div>

      <div className="sidebar-footer">
        <div className="supported-formats">
          <span>支持格式: MP3, AAC, WAV, FLAC, OGG, M4A, DSD, ALAC</span>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
