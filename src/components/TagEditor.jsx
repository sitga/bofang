import React, { useState, useEffect, useCallback, useRef } from 'react';
import { usePlaylist } from '../context/PlaylistContext';
import './TagEditor.css';

const TagEditor = ({ onClose }) => {
  const { queue } = usePlaylist();
  const [selectedTracks, setSelectedTracks] = useState([]);
  const [editMode, setEditMode] = useState('single');
  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const [tags, setTags] = useState({
    title: '',
    artist: '',
    album: '',
    genre: '',
    year: ''
  });
  const [coverUrl, setCoverUrl] = useState(null);
  const [coverData, setCoverData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveResult, setSaveResult] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const fileInputRef = useRef(null);

  const filteredQueue = queue.filter(track => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      (track.title && track.title.toLowerCase().includes(query)) ||
      (track.artist && track.artist.toLowerCase().includes(query)) ||
      (track.name && track.name.toLowerCase().includes(query))
    );
  });

  useEffect(() => {
    if (selectedTracks.length === 1 && editMode === 'single') {
      loadTrackTags(selectedTracks[0]);
    } else if (selectedTracks.length > 1 && editMode === 'batch') {
      setTags({
        title: '',
        artist: '',
        album: '',
        genre: '',
        year: ''
      });
      setCoverUrl(null);
      setCoverData(null);
    }
  }, [selectedTracks, editMode]);

  const loadTrackTags = async (track) => {
    setIsLoading(true);
    setSaveResult(null);
    
    try {
      if (window.electronAPI) {
        const result = await window.electronAPI.readAudioTags(track.path);
        if (result.success) {
          setTags({
            title: result.tags.title || track.name || '',
            artist: result.tags.artist || '',
            album: result.tags.album || '',
            genre: result.tags.genre || '',
            year: result.tags.year ? result.tags.year.toString() : ''
          });
          
          if (result.tags.cover) {
            const base64 = btoa(
              new Uint8Array(result.tags.cover.data).reduce((data, byte) => data + String.fromCharCode(byte), '')
            );
            setCoverUrl(`data:${result.tags.cover.format};base64,${base64}`);
            setCoverData(result.tags.cover);
          } else {
            setCoverUrl(null);
            setCoverData(null);
          }
        }
      }
    } catch (err) {
      console.error('Error loading tags:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleTagChange = (field, value) => {
    setTags(prev => ({ ...prev, [field]: value }));
  };

  const handleCoverSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setCoverUrl(event.target.result);
        const arrayBuffer = file.arrayBuffer();
        arrayBuffer.then(buffer => {
          setCoverData({
            data: Array.from(new Uint8Array(buffer)),
            format: file.type
          });
        });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = async () => {
    if (selectedTracks.length === 0) return;
    
    setIsSaving(true);
    setSaveResult(null);
    
    try {
      if (editMode === 'single' && selectedTracks.length === 1) {
        const tagsToSave = {
          ...tags,
          year: tags.year ? parseInt(tags.year, 10) : null,
          cover: coverData
        };
        
        const result = await window.electronAPI.writeAudioTags(selectedTracks[0].path, tagsToSave);
        setSaveResult({ 
          success: result.success, 
          message: result.success ? '标签保存成功' : (result.error || '保存失败')
        });
      } else if (editMode === 'batch' && selectedTracks.length > 1) {
        const files = selectedTracks.map(track => ({
          path: track.path,
          tags: {
            ...tags,
            year: tags.year ? parseInt(tags.year, 10) : null,
            cover: coverData
          }
        }));
        
        const results = await window.electronAPI.batchWriteAudioTags(files);
        const successCount = results.filter(r => r.success).length;
        setSaveResult({
          success: successCount === results.length,
          message: `成功保存 ${successCount}/${results.length} 个文件`
        });
      }
    } catch (err) {
      console.error('Error saving tags:', err);
      setSaveResult({ success: false, message: err.message || '保存失败' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleTrackSelect = (track) => {
    if (editMode === 'single') {
      setSelectedTracks([track]);
    } else {
      setSelectedTracks(prev => {
        const isSelected = prev.some(t => t.id === track.id);
        if (isSelected) {
          return prev.filter(t => t.id !== track.id);
        } else {
          return [...prev, track];
        }
      });
    }
  };

  const handleSelectAll = () => {
    if (selectedTracks.length === filteredQueue.length) {
      setSelectedTracks([]);
    } else {
      setSelectedTracks([...filteredQueue]);
    }
  };

  const isSelected = (track) => {
    return selectedTracks.some(t => t.id === track.id);
  };

  return (
    <div className="tag-editor-overlay">
      <div className="tag-editor">
        <div className="editor-header">
          <h2>音乐标签编辑器</h2>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>

        <div className="editor-content">
          <div className="track-list-panel">
            <div className="panel-header">
              <input
                type="text"
                placeholder="搜索歌曲..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="search-input"
              />
              <div className="mode-toggle">
                <button 
                  className={`mode-btn ${editMode === 'single' ? 'active' : ''}`}
                  onClick={() => { setEditMode('single'); setSelectedTracks([]); }}
                >
                  单曲编辑
                </button>
                <button 
                  className={`mode-btn ${editMode === 'batch' ? 'active' : ''}`}
                  onClick={() => { setEditMode('batch'); setSelectedTracks([]); }}
                >
                  批量编辑
                </button>
              </div>
              {editMode === 'batch' && (
                <button className="select-all-btn" onClick={handleSelectAll}>
                  {selectedTracks.length === filteredQueue.length ? '取消全选' : '全选'}
                </button>
              )}
            </div>

            <div className="track-list">
              {filteredQueue.length === 0 ? (
                <div className="empty-list">
                  <span>播放列表为空</span>
                </div>
              ) : (
                filteredQueue.map((track, index) => (
                  <div
                    key={track.id}
                    className={`track-item ${isSelected(track) ? 'selected' : ''}`}
                    onClick={() => handleTrackSelect(track)}
                  >
                    <div className="track-checkbox">
                      {isSelected(track) && <span>✓</span>}
                    </div>
                    <div className="track-info">
                      <div className="track-name">{track.title || track.name}</div>
                      <div className="track-artist">{track.artist || '未知艺术家'}</div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="panel-footer">
              已选择 {selectedTracks.length} 首
            </div>
          </div>

          <div className="tag-edit-panel">
            {selectedTracks.length === 0 ? (
              <div className="no-selection">
                <span className="icon">🎵</span>
                <span>请选择要编辑的歌曲</span>
              </div>
            ) : isLoading ? (
              <div className="loading">
                <div className="loading-spinner"></div>
                <span>加载中...</span>
              </div>
            ) : (
              <>
                <div className="cover-section">
                  <div className="cover-preview">
                    {coverUrl ? (
                      <img src={coverUrl} alt="Cover" />
                    ) : (
                      <div className="cover-placeholder">
                        <span>🎵</span>
                      </div>
                    )}
                  </div>
                  <div className="cover-actions">
                    <button 
                      className="change-cover-btn"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      更换封面
                    </button>
                    {coverUrl && (
                      <button 
                        className="remove-cover-btn"
                        onClick={() => { setCoverUrl(null); setCoverData(null); }}
                      >
                        移除封面
                      </button>
                    )}
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={handleCoverSelect}
                  />
                </div>

                <div className="tag-fields">
                  <div className="tag-field">
                    <label>标题</label>
                    <input
                      type="text"
                      value={tags.title}
                      onChange={(e) => handleTagChange('title', e.target.value)}
                      placeholder="歌曲标题"
                    />
                  </div>
                  <div className="tag-field">
                    <label>艺术家</label>
                    <input
                      type="text"
                      value={tags.artist}
                      onChange={(e) => handleTagChange('artist', e.target.value)}
                      placeholder="艺术家名称"
                    />
                  </div>
                  <div className="tag-field">
                    <label>专辑</label>
                    <input
                      type="text"
                      value={tags.album}
                      onChange={(e) => handleTagChange('album', e.target.value)}
                      placeholder="专辑名称"
                    />
                  </div>
                  <div className="tag-field">
                    <label>流派</label>
                    <input
                      type="text"
                      value={tags.genre}
                      onChange={(e) => handleTagChange('genre', e.target.value)}
                      placeholder="音乐流派"
                    />
                  </div>
                  <div className="tag-field">
                    <label>年份</label>
                    <input
                      type="text"
                      value={tags.year}
                      onChange={(e) => handleTagChange('year', e.target.value)}
                      placeholder="发行年份"
                    />
                  </div>
                </div>

                {saveResult && (
                  <div className={`save-result ${saveResult.success ? 'success' : 'error'}`}>
                    {saveResult.message}
                  </div>
                )}

                <div className="action-buttons">
                  <button 
                    className="save-btn"
                    onClick={handleSave}
                    disabled={isSaving}
                  >
                    {isSaving ? '保存中...' : '保存修改'}
                  </button>
                  <button 
                    className="reset-btn"
                    onClick={() => {
                      if (selectedTracks.length === 1) {
                        loadTrackTags(selectedTracks[0]);
                      }
                      setSaveResult(null);
                    }}
                  >
                    重置
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default TagEditor;
