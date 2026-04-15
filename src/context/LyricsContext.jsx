import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { usePlayer } from './PlayerContext';

const LyricsContext = createContext(null);

export const useLyrics = () => {
  const context = useContext(LyricsContext);
  if (!context) {
    throw new Error('useLyrics must be used within LyricsProvider');
  }
  return context;
};

const parseLRC = (content) => {
  const lines = content.split('\n');
  const lyrics = [];
  const timeRegex = /\[(\d{2}):(\d{2})\.(\d{2,3})\](.*)/;

  for (const line of lines) {
    const match = line.match(timeRegex);
    if (match) {
      const minutes = parseInt(match[1], 10);
      const seconds = parseInt(match[2], 10);
      const milliseconds = parseInt(match[3].padEnd(3, '0'), 10);
      const time = minutes * 60 + seconds + milliseconds / 1000;
      const text = match[4].trim();
      if (text) {
        lyrics.push({ time, text });
      }
    }
  }

  return lyrics.sort((a, b) => a.time - b.time);
};

export const LyricsProvider = ({ children }) => {
  const { currentTrack, currentTime, isPlaying } = usePlayer();
  const [lyrics, setLyrics] = useState([]);
  const [currentLineIndex, setCurrentLineIndex] = useState(-1);
  const [hasLyrics, setHasLyrics] = useState(false);
  const [fontSize, setFontSize] = useState(16);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const lyricsContainerRef = useRef(null);

  useEffect(() => {
    if (currentTrack) {
      loadLyrics(currentTrack.path);
    } else {
      setLyrics([]);
      setCurrentLineIndex(-1);
      setHasLyrics(false);
    }
  }, [currentTrack]);

  useEffect(() => {
    if (lyrics.length > 0) {
      const index = lyrics.findIndex((line, i) => {
        const nextLine = lyrics[i + 1];
        return currentTime >= line.time && (!nextLine || currentTime < nextLine.time);
      });
      if (index !== -1 && index !== currentLineIndex) {
        setCurrentLineIndex(index);
      }
    }
  }, [currentTime, lyrics, currentLineIndex]);

  useEffect(() => {
    if (lyricsContainerRef.current && currentLineIndex >= 0) {
      const container = lyricsContainerRef.current;
      const activeLine = container.children[currentLineIndex];
      if (activeLine) {
        const containerHeight = container.clientHeight;
        const lineHeight = activeLine.clientHeight;
        const lineTop = activeLine.offsetTop;
        container.scrollTo({
          top: lineTop - containerHeight / 2 + lineHeight / 2,
          behavior: 'smooth'
        });
      }
    }
  }, [currentLineIndex]);

  const loadLyrics = async (audioPath) => {
    setIsLoading(true);
    try {
      const result = await window.electronAPI.readLyricsFile(audioPath);
      if (result.success) {
        const parsedLyrics = parseLRC(result.content);
        setLyrics(parsedLyrics);
        setHasLyrics(parsedLyrics.length > 0);
        setCurrentLineIndex(-1);
      } else {
        setLyrics([]);
        setHasLyrics(false);
        setCurrentLineIndex(-1);
      }
    } catch (err) {
      console.error('Error loading lyrics:', err);
      setLyrics([]);
      setHasLyrics(false);
    } finally {
      setIsLoading(false);
    }
  };

  const seekToLine = useCallback((index) => {
    if (lyrics[index]) {
      const time = lyrics[index].time;
      window.dispatchEvent(new CustomEvent('seek-to', { detail: time }));
    }
  }, [lyrics]);

  const increaseFontSize = useCallback(() => {
    setFontSize(prev => Math.min(prev + 2, 32));
  }, []);

  const decreaseFontSize = useCallback(() => {
    setFontSize(prev => Math.max(prev - 2, 12));
  }, []);

  const toggleFullscreen = useCallback(() => {
    setIsFullscreen(prev => !prev);
  }, []);

  const value = {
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
    toggleFullscreen,
    setIsFullscreen
  };

  return (
    <LyricsContext.Provider value={value}>
      {children}
    </LyricsContext.Provider>
  );
};

export default LyricsContext;
