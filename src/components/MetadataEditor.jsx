import React, { useState, useEffect, useCallback } from 'react';
import { useLibrary } from '../context/LibraryContext';
import './MetadataEditor.css';

const formatFileSize = (bytes) => {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

const MetadataEditor = ({ track, onClose }) => {
  const { updateTrackMetadata } = useLibrary();
  const [formData, setFormData] = useState({
    title: '',
    artist: '',
    album: '',
    genre: ''
  });
  const [coverUrl, setCoverUrl] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  useEffect(() => {
    if (track) {
      setFormData({
        title: track.title || '',
        artist: track.artist || '',
        album: track.album || '',
        genre: track.genre || ''
      });

      if (track.cover && track.cover.data) {
        const base64 = btoa(
          new Uint8Array(track.cover.data).reduce((data, byte) => data + String.fromCharCode(byte), '')
        );
        setCoverUrl(`data:${track.cover.format};base64,${base64}`);
      } else {
        setCoverUrl(null);
      }
    }
  }, [track]);

  const handleChange = useCallback((e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  }, []);

  const handleSave = useCallback(async () => {
    if (!track) return;

    setIsSaving(true);
    const result = await updateTrackMetadata(track, {
      ...formData,
      cover: track.cover
    });
    setIsSaving(false);

    if (result.success) {
      setShowSuccess(true);
      setTimeout(() => {
        setShowSuccess(false);
        onClose();
      }, 1500);
    }
  }, [track, formData, updateTrackMetadata, onClose]);

  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Escape') {
      onClose();
    }
  }, [onClose]);

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  if (!track) return null;

  return (
    <div className="metadata-editor-overlay" onClick={onClose}>
      <div className="metadata-editor" onClick={e => e.stopPropagation()}>
        <div className="metadata-editor-header">
          <span className="metadata-editor-title">编辑歌曲信息</span>
          <button className="metadata-editor-close" onClick={onClose}>×</button>
        </div>

        <div className="metadata-editor-content">
          <div className="metadata-cover-section">
            {coverUrl ? (
              <img src={coverUrl} alt="Cover" className="metadata-cover" />
            ) : (
              <div className="metadata-cover-placeholder">
                <span className="metadata-cover-placeholder-icon">🎵</span>
                <span className="metadata-cover-placeholder-text">无封面</span>
              </div>
            )}
          </div>

          <div className="metadata-form">
            <div className="metadata-field">
              <label className="metadata-label">歌曲名称</label>
              <input
                type="text"
                name="title"
                className="metadata-input"
                value={formData.title}
                onChange={handleChange}
                placeholder="输入歌曲名称"
              />
            </div>

            <div className="metadata-field">
              <label className="metadata-label">歌手</label>
              <input
                type="text"
                name="artist"
                className="metadata-input"
                value={formData.artist}
                onChange={handleChange}
                placeholder="输入歌手名称"
              />
            </div>

            <div className="metadata-field">
              <label className="metadata-label">专辑</label>
              <input
                type="text"
                name="album"
                className="metadata-input"
                value={formData.album}
                onChange={handleChange}
                placeholder="输入专辑名称"
              />
            </div>

            <div className="metadata-field">
              <label className="metadata-label">流派</label>
              <input
                type="text"
                name="genre"
                className="metadata-input"
                value={formData.genre}
                onChange={handleChange}
                placeholder="输入流派"
              />
            </div>
          </div>

          <div className="metadata-file-info">
            <div className="metadata-file-info-title">文件信息</div>
            <div className="metadata-file-info-item">
              <span className="metadata-file-info-label">文件名</span>
              <span className="metadata-file-info-value" title={track.path}>
                {track.path?.split('\\').pop()}
              </span>
            </div>
            <div className="metadata-file-info-item">
              <span className="metadata-file-info-label">文件大小</span>
              <span className="metadata-file-info-value">
                {formatFileSize(track.size || 0)}
              </span>
            </div>
            <div className="metadata-file-info-item">
              <span className="metadata-file-info-label">时长</span>
              <span className="metadata-file-info-value">
                {track.duration ? `${Math.floor(track.duration / 60)}:${Math.floor(track.duration % 60).toString().padStart(2, '0')}` : '--:--'}
              </span>
            </div>
          </div>
        </div>

        <div className="metadata-editor-footer">
          <button className="metadata-btn secondary" onClick={onClose}>
            取消
          </button>
          <button
            className="metadata-btn primary"
            onClick={handleSave}
            disabled={isSaving}
          >
            {isSaving ? '保存中...' : '保存'}
          </button>
        </div>
      </div>

      {showSuccess && (
        <div className="metadata-success-message">
          ✓ 保存成功
        </div>
      )}
    </div>
  );
};

export default MetadataEditor;
