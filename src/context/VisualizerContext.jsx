import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { usePlayer } from './PlayerContext';

const VisualizerContext = createContext(null);

export const useVisualizer = () => {
  const context = useContext(VisualizerContext);
  if (!context) {
    throw new Error('useVisualizer must be used within VisualizerProvider');
  }
  return context;
};

export const VisualizerProvider = ({ children }) => {
  const { isPlaying, audioRef, initAudioContext } = usePlayer();
  const [visualizerType, setVisualizerType] = useState('bars');
  const [isActive, setIsActive] = useState(false);
  const [audioData, setAudioData] = useState(null);
  const canvasRef = useRef(null);
  const animationRef = useRef(null);
  const analyserRef = useRef(null);

  useEffect(() => {
    if (isPlaying && isActive) {
      startVisualization();
    } else {
      stopVisualization();
    }

    return () => {
      stopVisualization();
    };
  }, [isPlaying, isActive]);

  const startVisualization = useCallback(() => {
    if (!canvasRef.current) return;

    const analyser = initAudioContext();
    if (!analyser) return;

    analyserRef.current = analyser;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const draw = () => {
      animationRef.current = requestAnimationFrame(draw);
      analyser.getByteFrequencyData(dataArray);
      setAudioData(new Uint8Array(dataArray));

      ctx.fillStyle = 'rgba(15, 15, 26, 0.3)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      if (visualizerType === 'bars') {
        drawBars(ctx, canvas, dataArray, bufferLength);
      } else if (visualizerType === 'wave') {
        drawWave(ctx, canvas, dataArray, bufferLength);
      }
    };

    draw();
  }, [visualizerType, initAudioContext]);

  const drawBars = (ctx, canvas, dataArray, bufferLength) => {
    const barCount = 64;
    const barWidth = (canvas.width / barCount) * 0.8;
    const barGap = (canvas.width / barCount) * 0.2;

    for (let i = 0; i < barCount; i++) {
      const dataIndex = Math.floor((i / barCount) * (bufferLength / 2));
      const value = dataArray[dataIndex];
      const percent = value / 255;
      const barHeight = percent * canvas.height * 0.9;

      const hue = 250 + (i / barCount) * 60;
      const saturation = 70 + percent * 30;
      const lightness = 50 + percent * 20;

      const gradient = ctx.createLinearGradient(0, canvas.height - barHeight, 0, canvas.height);
      gradient.addColorStop(0, `hsla(${hue}, ${saturation}%, ${lightness + 20}%, 0.9)`);
      gradient.addColorStop(1, `hsla(${hue}, ${saturation}%, ${lightness}%, 0.6)`);

      ctx.fillStyle = gradient;
      ctx.fillRect(
        i * (barWidth + barGap) + barGap / 2,
        canvas.height - barHeight,
        barWidth,
        barHeight
      );

      ctx.fillStyle = `hsla(${hue}, ${saturation}%, ${lightness + 30}%, 0.8)`;
      ctx.fillRect(
        i * (barWidth + barGap) + barGap / 2,
        canvas.height - barHeight,
        barWidth,
        3
      );
    }
  };

  const drawWave = (ctx, canvas, dataArray, bufferLength) => {
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(108, 92, 231, 0.9)';
    ctx.beginPath();

    const sliceWidth = canvas.width / bufferLength;
    let x = 0;

    for (let i = 0; i < bufferLength; i++) {
      const v = dataArray[i] / 128.0;
      const y = (v * canvas.height) / 2;

      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }

      x += sliceWidth;
    }

    ctx.lineTo(canvas.width, canvas.height / 2);
    ctx.stroke();

    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(162, 155, 254, 0.5)';
    ctx.beginPath();

    x = 0;
    for (let i = 0; i < bufferLength; i++) {
      const v = dataArray[i] / 128.0;
      const y = canvas.height - (v * canvas.height) / 2;

      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }

      x += sliceWidth;
    }

    ctx.lineTo(canvas.width, canvas.height / 2);
    ctx.stroke();
  };

  const stopVisualization = useCallback(() => {
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }

    if (canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }, []);

  const toggleVisualizer = useCallback(() => {
    setIsActive(prev => !prev);
  }, []);

  const switchVisualizerType = useCallback(() => {
    setVisualizerType(prev => prev === 'bars' ? 'wave' : 'bars');
  }, []);

  const value = {
    visualizerType,
    isActive,
    audioData,
    canvasRef,
    toggleVisualizer,
    switchVisualizerType,
    setIsActive
  };

  return (
    <VisualizerContext.Provider value={value}>
      {children}
    </VisualizerContext.Provider>
  );
};

export default VisualizerContext;
