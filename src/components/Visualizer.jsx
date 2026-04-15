import React, { useRef, useEffect, useCallback, useState } from 'react';
import { usePlayer } from '../context/PlayerContext';
import './Visualizer.css';

const Visualizer = ({ onClose }) => {
  const { currentTrack, isPlaying, audioRef, initAudioContext, analyserRef } = usePlayer();
  const canvasRef = useRef(null);
  const animationRef = useRef(null);
  const [visualizerType, setVisualizerType] = useState('bars');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [colorScheme, setColorScheme] = useState('purple');
  const containerRef = useRef(null);

  const colorSchemes = {
    purple: {
      primary: '#6c5ce7',
      secondary: '#a29bfe',
      gradient: ['#6c5ce7', '#a29bfe', '#fd79a8']
    },
    blue: {
      primary: '#0984e3',
      secondary: '#74b9ff',
      gradient: ['#0984e3', '#74b9ff', '#00cec9']
    },
    green: {
      primary: '#00b894',
      secondary: '#55efc4',
      gradient: ['#00b894', '#55efc4', '#fdcb6e']
    },
    red: {
      primary: '#e74c3c',
      secondary: '#fd79a8',
      gradient: ['#e74c3c', '#fd79a8', '#f39c12']
    }
  };

  const drawBars = useCallback((analyser, canvas, ctx) => {
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    analyser.getByteFrequencyData(dataArray);

    const width = canvas.width;
    const height = canvas.height;
    const barCount = 64;
    const barWidth = width / barCount - 2;
    const colors = colorSchemes[colorScheme].gradient;

    ctx.clearRect(0, 0, width, height);

    for (let i = 0; i < barCount; i++) {
      const dataIndex = Math.floor(i * bufferLength / barCount);
      const value = dataArray[dataIndex];
      const barHeight = (value / 255) * height * 0.85;
      
      const x = i * (barWidth + 2);
      const y = height - barHeight;

      const gradient = ctx.createLinearGradient(x, height, x, y);
      gradient.addColorStop(0, colors[0]);
      gradient.addColorStop(0.5, colors[1]);
      gradient.addColorStop(1, colors[2]);

      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.roundRect(x, y, barWidth, barHeight, 2);
      ctx.fill();

      ctx.fillStyle = `${colors[2]}40`;
      ctx.fillRect(x, y - 4, barWidth, 2);
    }
  }, [colorScheme]);

  const drawWave = useCallback((analyser, canvas, ctx) => {
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    analyser.getByteTimeDomainData(dataArray);

    const width = canvas.width;
    const height = canvas.height;
    const colors = colorSchemes[colorScheme].gradient;

    ctx.clearRect(0, 0, width, height);

    ctx.lineWidth = 3;
    ctx.strokeStyle = colors[1];
    ctx.beginPath();

    const sliceWidth = width / bufferLength;
    let x = 0;

    for (let i = 0; i < bufferLength; i++) {
      const v = dataArray[i] / 128.0;
      const y = (v * height) / 2;

      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }

      x += sliceWidth;
    }

    ctx.lineTo(width, height / 2);
    ctx.stroke();

    ctx.lineWidth = 1;
    ctx.strokeStyle = `${colors[0]}60`;
    ctx.beginPath();
    x = 0;

    for (let i = 0; i < bufferLength; i++) {
      const v = dataArray[i] / 128.0;
      const y = (v * height) / 2;

      if (i === 0) {
        ctx.moveTo(x, y + 20);
      } else {
        ctx.lineTo(x, y + 20);
      }

      x += sliceWidth;
    }

    ctx.lineTo(width, height / 2 + 20);
    ctx.stroke();
  }, [colorScheme]);

  const drawCircular = useCallback((analyser, canvas, ctx) => {
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    analyser.getByteFrequencyData(dataArray);

    const width = canvas.width;
    const height = canvas.height;
    const centerX = width / 2;
    const centerY = height / 2;
    const radius = Math.min(width, height) * 0.25;
    const colors = colorSchemes[colorScheme].gradient;

    ctx.clearRect(0, 0, width, height);

    const barCount = 180;
    const angleStep = (Math.PI * 2) / barCount;

    for (let i = 0; i < barCount; i++) {
      const dataIndex = Math.floor(i * bufferLength / barCount);
      const value = dataArray[dataIndex];
      const barHeight = (value / 255) * radius * 0.8;

      const angle = i * angleStep - Math.PI / 2;
      const x1 = centerX + Math.cos(angle) * radius;
      const y1 = centerY + Math.sin(angle) * radius;
      const x2 = centerX + Math.cos(angle) * (radius + barHeight);
      const y2 = centerY + Math.sin(angle) * (radius + barHeight);

      const gradient = ctx.createLinearGradient(x1, y1, x2, y2);
      gradient.addColorStop(0, colors[0]);
      gradient.addColorStop(1, colors[2]);

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = gradient;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(centerX, centerY, radius - 5, 0, Math.PI * 2);
    ctx.strokeStyle = `${colors[1]}40`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }, [colorScheme]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const analyser = analyserRef.current;
    
    if (!canvas || !analyser) {
      animationRef.current = requestAnimationFrame(draw);
      return;
    }

    const ctx = canvas.getContext('2d');

    switch (visualizerType) {
      case 'wave':
        drawWave(analyser, canvas, ctx);
        break;
      case 'circular':
        drawCircular(analyser, canvas, ctx);
        break;
      case 'bars':
      default:
        drawBars(analyser, canvas, ctx);
        break;
    }

    animationRef.current = requestAnimationFrame(draw);
  }, [visualizerType, drawBars, drawWave, drawCircular, analyserRef]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const resizeCanvas = () => {
      const container = canvas.parentElement;
      if (container) {
        canvas.width = container.clientWidth;
        canvas.height = container.clientHeight;
      }
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    return () => {
      window.removeEventListener('resize', resizeCanvas);
    };
  }, []);

  useEffect(() => {
    if (isPlaying && currentTrack) {
      initAudioContext();
      animationRef.current = requestAnimationFrame(draw);
    }

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [isPlaying, currentTrack, draw, initAudioContext]);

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

  return (
    <div ref={containerRef} className={`visualizer-container ${isFullscreen ? 'fullscreen' : ''}`}>
      <div className="visualizer-header">
        <div className="visualizer-info">
          <h3>音频可视化</h3>
          {currentTrack && (
            <span className="visualizer-track">
              {currentTrack.title || currentTrack.name} - {currentTrack.artist || '未知艺术家'}
            </span>
          )}
        </div>
        <div className="visualizer-controls">
          <div className="type-selector">
            <button 
              className={`type-btn ${visualizerType === 'bars' ? 'active' : ''}`}
              onClick={() => setVisualizerType('bars')}
            >
              柱状
            </button>
            <button 
              className={`type-btn ${visualizerType === 'wave' ? 'active' : ''}`}
              onClick={() => setVisualizerType('wave')}
            >
              波形
            </button>
            <button 
              className={`type-btn ${visualizerType === 'circular' ? 'active' : ''}`}
              onClick={() => setVisualizerType('circular')}
            >
              环形
            </button>
          </div>
          <div className="color-selector">
            {Object.keys(colorSchemes).map(scheme => (
              <button
                key={scheme}
                className={`color-btn ${colorScheme === scheme ? 'active' : ''}`}
                style={{ backgroundColor: colorSchemes[scheme].primary }}
                onClick={() => setColorScheme(scheme)}
                title={scheme}
              />
            ))}
          </div>
          <button className="control-btn" onClick={toggleFullscreen} title={isFullscreen ? '退出全屏' : '全屏显示'}>
            {isFullscreen ? '⤓' : '⤢'}
          </button>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>
      </div>

      <div className="visualizer-canvas-container">
        {!currentTrack ? (
          <div className="visualizer-empty">
            <span className="empty-icon">🎵</span>
            <span>播放音乐以查看可视化效果</span>
          </div>
        ) : !isPlaying ? (
          <div className="visualizer-paused">
            <span className="paused-icon">⏸</span>
            <span>已暂停</span>
          </div>
        ) : null}
        <canvas ref={canvasRef} className="visualizer-canvas" />
      </div>
    </div>
  );
};

export default Visualizer;
