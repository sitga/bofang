import React, { useState, useEffect, useRef, useCallback } from 'react';
import { usePlayer } from '../context/PlayerContext';
import { usePlaylist } from '../context/PlaylistContext';
import './Player.css';

const Player = ({ onToggleMiniMode, showLyrics, onToggleLyrics, onEditTags }) => {
  const {
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    volume,
    isMuted,
    playMode,
    playModeLabels,
    metadata,
    isLoading,
    togglePlay,
    stop,
    seek,
    changeVolume,
    toggleMute,
    cyclePlayMode,
    playTrack,
    setCurrentTrack,
    audioElement
  } = usePlayer();

  const { playNextTrack, playPrevTrack } = usePlaylist();
  const progressRef = useRef(null);
  const volumeRef = useRef(null);
  const [showVolumeSlider, setShowVolumeSlider] = useState(false);
  const [coverUrl, setCoverUrl] = useState(null);

  useEffect(() => {
    if (metadata && metadata.cover) {
      const base64 = btoa(
        new Uint8Array(metadata.cover.data).reduce((data, byte) => data + String.fromCharCode(byte), '')
      );
      setCoverUrl(`data:${metadata.cover.format};base64,${base64}`);
    } else {
      setCoverUrl(null);
    }
  }, [metadata]);

  useEffect(() => {
    const handleSeekEvent = (e) => {
      seek(e.detail);
    };
    window.addEventListener('seek-to', handleSeekEvent);
    return () => window.removeEventListener('seek-to', handleSeekEvent);
  }, [seek]);

  useEffect(() => {
    if (window.electronAPI) {
      window.electronAPI.onPlayerToggle(() => togglePlay());
      window.electronAPI.onPlayerPrev(() => playPrevTrack());
      window.electronAPI.onPlayerNext(() => playNextTrack(playMode));
      window.electronAPI.onPlayerStop(() => stop());
      window.electronAPI.onPlayerVolume((volume) => changeVolume(volume));
    }
  }, [togglePlay, playPrevTrack, playNextTrack, stop, playMode, changeVolume]);

  const formatTime = (seconds) => {
    if (isNaN(seconds) || seconds === Infinity) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleProgressClick = (e) => {
    if (!progressRef.current || !duration) return;
    const rect = progressRef.current.getBoundingClientRect();
    const percent = (e.clientX - rect.left) / rect.width;
    seek(percent * duration);
  };

  const handleVolumeChange = (e) => {
    const rect = volumeRef.current.getBoundingClientRect();
    const percent = (e.clientX - rect.left) / rect.width;
    changeVolume(Math.max(0, Math.min(1, percent)));
  };

  const progress = duration ? (currentTime / duration) * 100 : 0;

  const getPlayModeIcon = () => {
    switch (playMode) {
      case 'sequence': return '🔁';
      case 'loop': return '🔂';
      case 'single': return '🔃';
      case 'random': return '🔀';
      default: return '🔁';
    }
  };

  return (
    <div className="player">
      <div className="player-track-info">
        <div className="player-cover">
          {coverUrl ? (
            <img src={coverUrl} alt="Album Cover" />
          ) : (
            <div className="cover-placeholder">
              <span>🎵</span>
            </div>
          )}
          {isLoading && <div className="cover-loading"></div>}
        </div>
        <div className="track-details">
          <div className="track-title">
            {currentTrack ? (metadata?.title || currentTrack.name) : '未选择曲目'}
          </div>
          <div className="track-artist">
            {currentTrack ? (metadata?.artist || '未知艺术家') : ''}
          </div>
        </div>
      </div>

      <div className="player-controls">
        <div className="control-buttons">
          <button 
            className="control-btn mode-btn" 
            onClick={cyclePlayMode}
            title={playModeLabels[playMode]}
          >
            {getPlayModeIcon()}
          </button>
          <button 
            className="control-btn" 
            onClick={playPrevTrack}
            disabled={!currentTrack}
            title="上一曲"
          >
            ⏮
          </button>
          <button 
            className="control-btn play-btn" 
            onClick={togglePlay}
            disabled={!currentTrack}
            title={isPlaying ? '暂停' : '播放'}
          >
            {isPlaying ? '⏸' : '▶'}
          </button>
          <button 
            className="control-btn" 
            onClick={() => playNextTrack(playMode)}
            disabled={!currentTrack}
            title="下一曲"
          >
            ⏭
          </button>
          <button 
            className="control-btn" 
            onClick={stop}
            disabled={!currentTrack}
            title="停止"
          >
            ⏹
          </button>
        </div>

        <div className="progress-container">
          <span className="time">{formatTime(currentTime)}</span>
          <div 
            className="progress-bar" 
            ref={progressRef}
            onClick={handleProgressClick}
          >
            <div className="progress-fill" style={{ width: `${progress}%` }}></div>
            <div className="progress-handle" style={{ left: `${progress}%` }}></div>
          </div>
          <span className="time">{formatTime(duration)}</span>
        </div>
      </div>

      <div className="player-volume">
        <button 
          className="control-btn volume-btn" 
          onClick={toggleMute}
          title={isMuted ? '取消静音' : '静音'}
        >
          {isMuted || volume === 0 ? '🔇' : volume < 0.5 ? '🔉' : '🔊'}
        </button>
        <div 
          className="volume-bar-container"
          onMouseEnter={() => setShowVolumeSlider(true)}
          onMouseLeave={() => setShowVolumeSlider(false)}
        >
          <div 
            className="volume-bar" 
            ref={volumeRef}
            onClick={handleVolumeChange}
          >
            <div className="volume-fill" style={{ width: `${(isMuted ? 0 : volume) * 100}%` }}></div>
          </div>
        </div>
        <span className="volume-text">{Math.round((isMuted ? 0 : volume) * 100)}%</span>
      </div>

      <div className="player-extra-controls">
        <button 
          className="control-btn extra-btn" 
          onClick={onToggleLyrics}
          title={showLyrics ? '隐藏歌词' : '显示歌词'}
        >
          {showLyrics ? '📝' : '📄'}
        </button>
        <button 
          className="control-btn extra-btn" 
          onClick={() => currentTrack && onEditTags && onEditTags(currentTrack)}
          title="编辑标签"
          disabled={!currentTrack}
        >
          🏷️
        </button>
        <button 
          className="control-btn extra-btn mini-mode-btn"
          onClick={onToggleMiniMode}
          title="迷你窗口模式"
        >
          🖼️
        </button>
      </div>
    </div>
  );
};

export default Player;
