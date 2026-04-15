import React, { useState, useEffect, useRef, useCallback } from 'react';
import { usePlayer } from '../context/PlayerContext';
import './Lyrics.css';

const Lyrics = () => {
  const { currentTrack, currentTime } = usePlayer();
  const [lyrics, setLyrics] = useState([]);
  const [currentLineIndex, setCurrentLineIndex] = useState(0);
  const [fontSize, setFontSize] = useState(18);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const lyricsRef = useRef(null);
  const containerRef = useRef(null);

  const parseLRC = useCallback((lrcText) => {
    const lines = lrcText.split('\n');
    const result = [];
    
    for (const line of lines) {
      const match = line.match(/\[(\d{2}):(\d{2})\.(\d{2,3})\](.*)/);
      if (match) {
        const minutes = parseInt(match[1]);
        const seconds = parseInt(match[2]);
        const milliseconds = parseInt(match[3].padEnd(3, '0'));
        const time = minutes * 60 + seconds + milliseconds / 1000;
        const text = match[4].trim();
        
        if (text) {
          result.push({ time, text });
        }
      }
    }
    
    return result.sort((a, b) => a.time - b.time);
  }, []);

  useEffect(() => {
    const loadLyrics = async () => {
      if (currentTrack && window.electronAPI) {
        const lrcText = await window.electronAPI.lrcRead(currentTrack.path);
        if (lrcText) {
          setLyrics(parseLRC(lrcText));
        } else {
          setLyrics([]);
        }
      } else {
        setLyrics([]);
      }
      setCurrentLineIndex(0);
    };
    
    loadLyrics();
  }, [currentTrack, parseLRC]);

  useEffect(() => {
    if (lyrics.length === 0) return;
    
    let index = 0;
    for (let i = lyrics.length - 1; i >= 0; i--) {
      if (currentTime >= lyrics[i].time) {
        index = i;
        break;
      }
    }
    
    setCurrentLineIndex(index);
  }, [currentTime, lyrics]);

  useEffect(() => {
    if (lyricsRef.current && lyrics.length > 0) {
      const activeLine = lyricsRef.current.children[currentLineIndex];
      if (activeLine) {
        const container = containerRef.current;
        const containerHeight = container.clientHeight;
        const lineTop = activeLine.offsetTop;
        const lineHeight = activeLine.clientHeight;
        
        container.scrollTo({
          top: lineTop - containerHeight / 2 + lineHeight / 2,
          behavior: 'smooth'
        });
      }
    }
  }, [currentLineIndex, lyrics.length]);

  const handleLineClick = (time) => {
    window.dispatchEvent(new CustomEvent('seek-to', { detail: time }));
  };

  const adjustFontSize = (delta) => {
    setFontSize(prev => Math.max(12, Math.min(36, prev + delta)));
  };

  const toggleFullscreen = () => {
    setIsFullscreen(!isFullscreen);
  };

  const exitFullscreen = (e) => {
    if (e.key === 'Escape' && isFullscreen) {
      setIsFullscreen(false);
    }
  };

  useEffect(() => {
    window.addEventListener('keydown', exitFullscreen);
    return () => window.removeEventListener('keydown', exitFullscreen);
  }, [isFullscreen]);

  const containerClass = isFullscreen 
    ? 'lyrics-container lyrics-fullscreen' 
    : 'lyrics-container';

  return (
    <div className={containerClass}>
      <div className="lyrics-header">
        <span className="lyrics-title">歌词</span>
        <div className="lyrics-controls">
          <button 
            className="lyrics-btn" 
            onClick={() => adjustFontSize(-2)}
            title="减小字体"
          >
            A-
          </button>
          <button 
            className="lyrics-btn" 
            onClick={() => adjustFontSize(2)}
            title="增大字体"
          >
            A+
          </button>
          <button 
            className="lyrics-btn" 
            onClick={toggleFullscreen}
            title={isFullscreen ? "退出全屏 (ESC)" : "全屏显示"}
          >
            {isFullscreen ? '🗗' : '⛶'}
          </button>
        </div>
      </div>
      
      <div 
        className="lyrics-scroll-container" 
        ref={containerRef}
        style={{ fontSize: `${fontSize}px` }}
      >
        {lyrics.length === 0 ? (
          <div className="no-lyrics">
            <span>暂无歌词</span>
            <p className="no-lyrics-hint">请在同目录下放置同名 .lrc 文件</p>
          </div>
        ) : (
          <div className="lyrics-lines" ref={lyricsRef}>
            {lyrics.map((line, index) => (
              <div
                key={index}
                className={`lyrics-line ${index === currentLineIndex ? 'active' : ''}`}
                onClick={() => handleLineClick(line.time)}
                title="点击跳转到此处"
              >
                {line.text}
              </div>
            ))}
          </div>
        )}
      </div>
      
      {isFullscreen && (
        <button 
          className="close-fullscreen"
          onClick={toggleFullscreen}
        >
          ✕ 退出全屏
        </button>
      )}
    </div>
  );
};

export default Lyrics;