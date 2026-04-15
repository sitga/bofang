import React, { useState, useCallback, useRef } from 'react';
import { usePlayer } from '../context/PlayerContext';
import { usePlaylist } from '../context/PlaylistContext';
import './Playlist.css';

const Playlist = ({ onEditTags }) => {
  const { currentTrack, isPlaying, playTrack, metadata } = usePlayer();
  const {
    queue,
    currentIndex,
    playAtIndex,
    removeTrackFromQueue,
    reorderQueue,
    clearQueue
  } = usePlaylist();

  const [draggedIndex, setDraggedIndex] = useState(null);
  const [dragOverIndex, setDragOverIndex] = useState(null);
  const [contextMenu, setContextMenu] = useState(null);
  const listRef = useRef(null);

  const handleDragStart = (e, index) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', index.toString());
  };

  const handleDragOver = (e, index) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverIndex(index);
  };

  const handleDragLeave = () => {
    setDragOverIndex(null);
  };

  const handleDrop = (e, dropIndex) => {
    e.preventDefault();
    if (draggedIndex !== null && draggedIndex !== dropIndex) {
      reorderQueue(draggedIndex, dropIndex);
    }
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleContextMenu = (e, track, index) => {
    e.preventDefault();
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      track,
      index
    });
  };

  const closeContextMenu = () => {
    setContextMenu(null);
  };

  const handleRemoveTrack = (index) => {
    removeTrackFromQueue(queue[index].id);
    closeContextMenu();
  };

  const formatDuration = (seconds) => {
    if (!seconds || isNaN(seconds)) return '--:--';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getFileExtension = (filename) => {
    return filename.substring(filename.lastIndexOf('.')).toUpperCase().slice(1);
  };

  return (
    <div className="playlist-container" onClick={closeContextMenu}>
      <div className="playlist-header">
        <h2>播放队列</h2>
        <div className="playlist-actions">
          <span className="track-count">{queue.length} 首曲目</span>
          {queue.length > 0 && (
            <button className="clear-btn" onClick={clearQueue}>
              清空列表
            </button>
          )}
        </div>
      </div>

      <div className="playlist-content" ref={listRef}>
        {queue.length === 0 ? (
          <div className="empty-playlist">
            <div className="empty-icon">🎵</div>
            <p>播放列表为空</p>
            <p className="empty-hint">拖放音乐文件或点击"文件"菜单添加音乐</p>
          </div>
        ) : (
          <div className="track-list">
            {queue.map((track, index) => (
              <div
                key={track.id}
                className={`track-item ${index === currentIndex ? 'active' : ''} ${
                  dragOverIndex === index ? 'drag-over' : ''
                } ${draggedIndex === index ? 'dragging' : ''}`}
                draggable
                onDragStart={(e) => handleDragStart(e, index)}
                onDragOver={(e) => handleDragOver(e, index)}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, index)}
                onDragEnd={handleDragEnd}
                onDoubleClick={() => playAtIndex(index)}
                onContextMenu={(e) => handleContextMenu(e, track, index)}
              >
                <div className="track-index">
                  {index === currentIndex && isPlaying ? (
                    <span className="playing-indicator">▶</span>
                  ) : (
                    <span>{index + 1}</span>
                  )}
                </div>
                <div className="track-info">
                  <div className="track-name">{track.name}</div>
                  <div className="track-meta">
                    <span className="track-format">{getFileExtension(track.filename)}</span>
                  </div>
                </div>
                <div className="track-actions">
                  <button
                    className="action-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRemoveTrack(index);
                    }}
                    title="移除"
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {contextMenu && (
        <div
          className="context-menu"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="context-menu-item" onClick={() => playAtIndex(contextMenu.index)}>
            播放
          </div>
          <div className="context-menu-item" onClick={() => handleRemoveTrack(contextMenu.index)}>
            从列表中移除
          </div>
          <div className="context-menu-item" onClick={() => {
            onEditTags && onEditTags(contextMenu.track);
            closeContextMenu();
          }}>
            编辑标签信息
          </div>
          <div className="context-menu-divider"></div>
          <div className="context-menu-item">
            文件位置: {contextMenu.track.path}
          </div>
        </div>
      )}
    </div>
  );
};

export default Playlist;
