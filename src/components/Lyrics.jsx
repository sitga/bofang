import React from 'react';
import { useLyrics } from '../context/LyricsContext';
import './Lyrics.css';

const Lyrics = () => {
  const {
    lyrics,
    currentLineIndex,
    hasLyrics,
    fontSize,
    isFullscreen,
    isLoading,
    lyricsContainerRef,
    seekToLine,
    increaseFontSize,
    decreaseFontSize,
    toggleFullscreen
  } = useLyrics();

  if (isLoading) {
    return (
      <div className="lyrics-container">
        <div className="lyrics-loading">
          <div className="lyrics-loading-spinner"></div>
          <span>正在加载歌词...</span>
        </div>
      </div>
    );
  }

  if (!hasLyrics) {
    return (
      <div className="lyrics-container">
        <div className="lyrics-empty">
          <div className="lyrics-empty-icon">📄</div>
          <div className="lyrics-empty-text">未找到本地歌词文件</div>
          <div style={{ fontSize: '12px', marginTop: '8px', opacity: 0.7 }}>
            将 .lrc 文件放在音频文件同目录下，并保持同名
          </div>
        </div>
      </div>
    );
  }

  const content = (
    <>
      <div className="lyrics-header">
        <span className="lyrics-title">歌词</span>
        <div className="lyrics-actions">
          <button className="lyrics-btn" onClick={decreaseFontSize} title="减小字体">A-</button>
          <button className="lyrics-btn" onClick={increaseFontSize} title="增大字体">A+</button>
          <button className="lyrics-btn" onClick={toggleFullscreen} title="全屏">
            {isFullscreen ? '✕' : '⛶'}
          </button>
        </div>
      </div>

      <div
        className="lyrics-content"
        ref={lyricsContainerRef}
        style={{ fontSize: `${fontSize}px` }}
      >
        {lyrics.map((line, index) => (
          <div
            key={index}
            className={`lyrics-line ${index === currentLineIndex ? 'active' : ''}`}
            onClick={() => seekToLine(index)}
          >
            {line.text}
          </div>
        ))}
      </div>
    </>
  );

  if (isFullscreen) {
    return (
      <div className="lyrics-container lyrics-fullscreen" onClick={toggleFullscreen}>
        {content}
      </div>
    );
  }

  return <div className="lyrics-container">{content}</div>;
};

export default Lyrics;
