import React, { useState, useEffect } from 'react';
import './TagEditor.css';

const TagEditor = ({ tracks, onClose, onSave }) => {
  const isBatch = tracks.length > 1;
  const firstTrack = tracks[0];
  
  const [tags, setTags] = useState({
    title: isBatch ? '' : (firstTrack.title || firstTrack.name || ''),
    artist: isBatch ? '' : (firstTrack.artist || ''),
    album: isBatch ? '' : (firstTrack.album || ''),
    genre: isBatch ? '' : (firstTrack.genre || ''),
    year: isBatch ? '' : (firstTrack.year || '')
  });
  const [saving, setSaving] = useState(false);
  const [saveProgress, setSaveProgress] = useState(0);

  const handleChange = (field, value) => {
    setTags(prev => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    setSaving(true);
    
    for (let i = 0; i < tracks.length; i++) {
      const track = tracks[i];
      const trackTags = { ...tags };
      
      if (isBatch) {
        if (!tags.title) trackTags.title = track.title || track.name;
        if (!tags.artist) trackTags.artist = track.artist;
        if (!tags.album) trackTags.album = track.album;
        if (!tags.genre) trackTags.genre = track.genre;
        if (!tags.year) trackTags.year = track.year;
      }
      
      if (window.electronAPI) {
        await window.electronAPI.id3Save(track.path, trackTags);
      }
      
      setSaveProgress(Math.round(((i + 1) / tracks.length) * 100));
    }
    
    setTimeout(() => {
      onSave && onSave(tracks, tags);
      onClose();
    }, 500);
  };

  return (
    <div className="tag-editor-overlay">
      <div className="tag-editor-modal">
        <div className="tag-editor-header">
          <h3>
            {isBatch ? `批量编辑标签 (${tracks.length} 首)` : '编辑标签'}
          </h3>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>
        
        <div className="tag-editor-content">
          <div className="form-group">
            <label>歌曲名</label>
            <input
              type="text"
              value={tags.title}
              onChange={(e) => handleChange('title', e.target.value)}
              placeholder={isBatch ? '留空则保留原信息' : '输入歌曲名'}
              disabled={saving}
            />
          </div>
          
          <div className="form-group">
            <label>艺术家</label>
            <input
              type="text"
              value={tags.artist}
              onChange={(e) => handleChange('artist', e.target.value)}
              placeholder={isBatch ? '留空则保留原信息' : '输入艺术家'}
              disabled={saving}
            />
          </div>
          
          <div className="form-group">
            <label>专辑</label>
            <input
              type="text"
              value={tags.album}
              onChange={(e) => handleChange('album', e.target.value)}
              placeholder={isBatch ? '留空则保留原信息' : '输入专辑'}
              disabled={saving}
            />
          </div>
          
          <div className="form-group">
            <label>流派</label>
            <input
              type="text"
              value={tags.genre}
              onChange={(e) => handleChange('genre', e.target.value)}
              placeholder={isBatch ? '留空则保留原信息' : '输入流派，多个用逗号分隔'}
              disabled={saving}
            />
          </div>
          
          <div className="form-group">
            <label>年份</label>
            <input
              type="number"
              value={tags.year}
              onChange={(e) => handleChange('year', e.target.value)}
              placeholder={isBatch ? '留空则保留原信息' : '输入年份'}
              disabled={saving}
            />
          </div>
          
          {saving && (
            <div className="progress-bar-container">
              <div className="progress-bar">
                <div 
                  className="progress-fill" 
                  style={{ width: `${saveProgress}%` }}
                ></div>
              </div>
              <span className="progress-text">{saveProgress}%</span>
            </div>
          )}
        </div>
        
        <div className="tag-editor-footer">
          <button 
            className="btn btn-secondary" 
            onClick={onClose}
            disabled={saving}
          >
            取消
          </button>
          <button 
            className="btn btn-primary" 
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? '保存中...' : '保存'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default TagEditor;