import React, { useEffect, useRef, useCallback } from 'react';
import { usePlayer } from '../context/PlayerContext';
import './SpectrumVisualizer.css';

const SpectrumVisualizer = () => {
  const { audioElement, isPlaying } = usePlayer();
  const canvasRef = useRef(null);
  const animationRef = useRef(null);
  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const sourceRef = useRef(null);
  const isConnectedRef = useRef(false);

  const initAudioContext = useCallback(() => {
    if (!audioElement || isConnectedRef.current) return;

    try {
      const audioContext = new (window.AudioContext || window.webkitAudioContext)();
      const analyser = audioContext.createAnalyser();
      
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.8;
      
      const source = audioContext.createMediaElementSource(audioElement);
      source.connect(analyser);
      analyser.connect(audioContext.destination);
      
      audioContextRef.current = audioContext;
      analyserRef.current = analyser;
      sourceRef.current = source;
      isConnectedRef.current = true;
    } catch (err) {
      console.error('Error initializing audio context:', err);
    }
  }, [audioElement]);

  const drawSpectrum = useCallback(() => {
    if (!canvasRef.current || !analyserRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const analyser = analyserRef.current;
    
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    
    const draw = () => {
      animationRef.current = requestAnimationFrame(draw);
      
      analyser.getByteFrequencyData(dataArray);
      
      const { width, height } = canvas;
      ctx.clearRect(0, 0, width, height);
      
      const barCount = 64;
      const barWidth = width / barCount - 2;
      const barSpacing = 2;
      
      const gradient = ctx.createLinearGradient(0, height, 0, 0);
      gradient.addColorStop(0, '#4a4aff');
      gradient.addColorStop(0.5, '#6a6aff');
      gradient.addColorStop(1, '#8a8aff');
      
      for (let i = 0; i < barCount; i++) {
        const dataIndex = Math.floor(i * bufferLength / barCount);
        const barHeight = (dataArray[dataIndex] / 255) * height * 0.9;
        const x = i * (barWidth + barSpacing);
        const y = height - barHeight;
        
        const radius = 3;
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, [radius, radius, 0, 0]);
        ctx.fill();
        
        const glowGradient = ctx.createRadialGradient(
          x + barWidth / 2, y + barHeight / 2, 0,
          x + barWidth / 2, y + barHeight / 2, barWidth
        );
        glowGradient.addColorStop(0, 'rgba(74, 74, 255, 0.3)');
        glowGradient.addColorStop(1, 'rgba(74, 74, 255, 0)');
        ctx.fillStyle = glowGradient;
        ctx.fillRect(x - 5, y - 5, barWidth + 10, barHeight + 10);
      }
    };
    
    draw();
  }, []);

  useEffect(() => {
    if (audioElement && isPlaying) {
      initAudioContext();
      drawSpectrum();
    }
    
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [audioElement, isPlaying, initAudioContext, drawSpectrum]);

  useEffect(() => {
    const handleResize = () => {
      if (canvasRef.current) {
        const parent = canvasRef.current.parentElement;
        canvasRef.current.width = parent.clientWidth;
        canvasRef.current.height = parent.clientHeight;
      }
    };
    
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div className="spectrum-container">
      <canvas ref={canvasRef} className="spectrum-canvas" />
    </div>
  );
};

export default SpectrumVisualizer;