import React, { useEffect, useRef } from 'react';
import { useVisualizer } from '../context/VisualizerContext';
import { usePlayer } from '../context/PlayerContext';
import './Visualizer.css';

const Visualizer = () => {
  const { visualizerType, isActive, canvasRef, toggleVisualizer, switchVisualizerType } = useVisualizer();
  const { isPlaying } = usePlayer();
  const containerRef = useRef(null);

  useEffect(() => {
    const handleResize = () => {
      if (canvasRef.current && containerRef.current) {
        const canvas = canvasRef.current;
        const container = containerRef.current;
        canvas.width = container.clientWidth;
        canvas.height = container.clientHeight;
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [canvasRef]);

  return (
    <div className="visualizer-container">
      <div className="visualizer-header">
        <span className="visualizer-title">频谱可视化</span>
        <div className="visualizer-actions">
          <button
            className={`visualizer-btn ${visualizerType === 'bars' ? 'active' : ''}`}
            onClick={() => visualizerType !== 'bars' && switchVisualizerType()}
          >
            柱状图
          </button>
          <button
            className={`visualizer-btn ${visualizerType === 'wave' ? 'active' : ''}`}
            onClick={() => visualizerType !== 'wave' && switchVisualizerType()}
          >
            波形图
          </button>
          <button
            className={`visualizer-btn ${isActive ? 'active' : ''}`}
            onClick={toggleVisualizer}
          >
            {isActive ? '停止' : '开始'}
          </button>
        </div>
      </div>

      <div className="visualizer-canvas-container" ref={containerRef}>
        <canvas
          ref={canvasRef}
          className="visualizer-canvas"
          width={600}
          height={300}
        />

        {(!isActive || !isPlaying) && (
          <div className="visualizer-placeholder">
            <div className="visualizer-placeholder-icon">🎵</div>
            <div className="visualizer-placeholder-text">
              {!isActive ? '点击"开始"按钮启动可视化' : '播放音乐以查看频谱'}
            </div>
          </div>
        )}

        {isActive && (
          <div className="visualizer-info">
            <div className="visualizer-info-item">
              <div className="visualizer-info-dot"></div>
              <span>{visualizerType === 'bars' ? '柱状频谱' : '波形频谱'}</span>
            </div>
            <div className="visualizer-info-item">
              <span>Web Audio API</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Visualizer;
