import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { usePlayer } from '../context/PlayerContext';
import './Lyrics.css';

const parseLrc = (content) => {
  const lines = content.split('\n');
  const lyrics = [];
  const timeRegex = /\[(\d{2}):(\d{2})\.(\d{2,3})\]/g;
  
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('[ti:') || trimmed.startsWith('[ar:') || 
        trimmed.startsWith('[al:') || trimmed.startsWith('[by:') || trimmed.startsWith('[offset:')) {
      continue;
    }
    
    const matches = [...trimmed.matchAll(timeRegex)];
    if (matches.length > 0) {
      const text = trimmed.replace(timeRegex, '').trim();
      if (text) {
        for (const match of matches) {
          const minutes = parseInt(match[1], 10);
          const seconds = parseInt(match[2], 10);
          const milliseconds = parseInt(match[3].padEnd(3, '0'), 10);
          const time = minutes * 60 + seconds + milliseconds / 1000;
          
          lyrics.push({ time, text });
        }
      }
    }
  }
  
  return lyrics.sort((a, b) => a.time - b.time);
};

const Lyrics = ({ onClose }) => {
  const { currentTrack, currentTime, seek, isPlaying } = usePlayer();
  const [lyrics, setLyrics] = useState([]);
  const [currentLineIndex, setCurrentLineIndex] = useState(-1);
  const [fontSize, setFontSize] = useState(18);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef(null);
  const listRef = useRef(null);
  const lineRefs = useRef([]);

  useEffect(() => {
    const loadLyrics = async () => {
      if (!currentTrack) {
        setLyrics([]);
        setCurrentLineIndex(-1);
        return;
      }
      
      setIsLoading(true);
      setError(null);
      
      try {
        if (window.electronAPI) {
          const result = await window.electronAPI.readLrcFile(currentTrack.path);
          if (result.success) {
            const parsed = parseLrc(result.content);
            setLyrics(parsed);
            if (parsed.length === 0) {
              setError('歌词文件为空或格式不正确');
            }
          } else {
            setLyrics([]);
            setError('未找到歌词文件');
          }
        }
      } catch (err) {
        console.error('Error loading lyrics:', err);
        setError('加载歌词失败');
      } finally {
        setIsLoading(false);
      }
    };
    
    loadLyrics();
  }, [currentTrack]);

  useEffect(() => {
    if (lyrics.length === 0 || isDragging) return;
    
    let index = -1;
    for (let i = 0; i < lyrics.length; i++) {
      if (currentTime >= lyrics[i].time) {
        index = i;
      } else {
        break;
      }
    }
    
    setCurrentLineIndex(index);
  }, [currentTime, lyrics, isDragging]);

  useEffect(() => {
    if (currentLineIndex >= 0 && lineRefs.current[currentLineIndex] && !isDragging) {
      lineRefs.current[currentLineIndex].scrollIntoView({
        behavior: 'smooth',
        block: 'center'
      });
    }
  }, [currentLineIndex, isDragging]);

  const handleLineClick = useCallback((index) => {
    if (lyrics[index] && seek) {
      seek(lyrics[index].time);
    }
  }, [lyrics, seek]);

  const handleFontSizeChange = (delta) => {
    setFontSize(prev => Math.max(12, Math.min(32, prev + delta)));
  };

  const toggleFullscreen = () => {
    if (!isFullscreen) {
      containerRef.current?.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const handleWheel = useCallback((e) => {
    setIsDragging(true);
    const timeout = setTimeout(() => setIsDragging(false), 1000);
    return () => clearTimeout(timeout);
  }, []);

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const lyricsWithOffset = useMemo(() => {
    return lyrics.map((line, index) => ({
      ...line,
      index,
      isCurrent: index === currentLineIndex,
      isPast: index < currentLineIndex
    }));
  }, [lyrics, currentLineIndex]);

  return (
    <div 
      ref={containerRef}
      className={`lyrics-container ${isFullscreen ? 'fullscreen' : ''}`}
      onWheel={handleWheel}
    >
      <div className="lyrics-header">
        <div className="lyrics-info">
          <h3>{currentTrack ? (currentTrack.title || currentTrack.name) : '未选择曲目'}</h3>
          {currentTrack && <span className="lyrics-artist">{currentTrack.artist || '未知艺术家'}</span>}
        </div>
        <div className="lyrics-controls">
          <div className="font-size-controls">
            <button onClick={() => handleFontSizeChange(-2)} title="减小字体">A-</button>
            <span>{fontSize}px</span>
            <button onClick={() => handleFontSizeChange(2)} title="增大字体">A+</button>
          </div>
          <button className="control-btn" onClick={toggleFullscreen} title={isFullscreen ? '退出全屏' : '全屏显示'}>
            {isFullscreen ? '⤓' : '⤢'}
          </button>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>
      </div>

      <div className="lyrics-content" ref={listRef}>
        {isLoading ? (
          <div className="lyrics-loading">
            <div className="loading-spinner"></div>
            <span>加载歌词中...</span>
          </div>
        ) : error ? (
          <div className="lyrics-error">
            <span className="error-icon">📄</span>
            <span>{error}</span>
            <span className="error-hint">请确保同目录下存在同名 .lrc 文件</span>
          </div>
        ) : lyrics.length === 0 ? (
          <div className="lyrics-empty">
            <span className="empty-icon">🎵</span>
            <span>暂无歌词</span>
          </div>
        ) : (
          <div className="lyrics-lines" style={{ fontSize: `${fontSize}px` }}>
            <div className="lyrics-padding"></div>
            {lyricsWithOffset.map((line) => (
              <div
                key={`${line.time}-${line.index}`}
                ref={el => lineRefs.current[line.index] = el}
                className={`lyrics-line ${line.isCurrent ? 'current' : ''} ${line.isPast ? 'past' : ''}`}
                onClick={() => handleLineClick(line.index)}
              >
                <span className="line-time">{formatTime(line.time)}</span>
                <span className="line-text">{line.text}</span>
              </div>
            ))}
            <div className="lyrics-padding"></div>
          </div>
        )}
      </div>

      {isFullscreen && (
        <div className="fullscreen-progress">
          <div className="progress-bar">
            <div 
              className="progress-fill" 
              style={{ width: `${(currentTime / (currentTrack?.duration || 1)) * 100}%` }}
            ></div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Lyrics;
