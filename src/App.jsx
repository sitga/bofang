import React, { useState, useEffect, useCallback, useRef } from 'react';
import Player from './components/Player';
import Playlist from './components/Playlist';
import Sidebar from './components/Sidebar';
import MusicLibrary from './components/MusicLibrary';
import Lyrics from './components/Lyrics';
import Visualizer from './components/Visualizer';
import TagEditor from './components/TagEditor';
import { PlayerProvider, usePlayer } from './context/PlayerContext';
import { PlaylistProvider } from './context/PlaylistContext';
import './styles/App.css';

const SUPPORTED_FORMATS = [
  '.mp3', '.aac', '.wav', '.flac', '.ogg', '.m4a',
  '.dsd', '.dff', '.dsf', '.alac', '.aiff', '.ape', '.wma'
];

const MiniPlayerSync = () => {
  const { currentTrack, isPlaying, currentTime, duration, volume, metadata } = usePlayer();

  useEffect(() => {
    if (window.electronAPI) {
      const progress = duration ? (currentTime / duration) * 100 : 0;
      window.electronAPI.updateMiniPlayer({
        title: metadata?.title || currentTrack?.name,
        artist: metadata?.artist || currentTrack?.artist || '未知艺术家',
        cover: metadata?.cover,
        progress,
        isPlaying,
        volume
      });
    }
  }, [currentTrack, isPlaying, currentTime, duration, volume, metadata]);

  return null;
};

function App() {
  const [isDragOver, setIsDragOver] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showMusicLibrary, setShowMusicLibrary] = useState(false);
  const [showLyrics, setShowLyrics] = useState(false);
  const [showVisualizer, setShowVisualizer] = useState(false);
  const [showTagEditor, setShowTagEditor] = useState(false);
  const [miniPlayerOpen, setMiniPlayerOpen] = useState(false);

  useEffect(() => {
    const handleDragOver = (e) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragOver(true);
    };

    const handleDragLeave = (e) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragOver(false);
    };

    const handleDrop = async (e) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragOver(false);

      const files = [];
      const items = e.dataTransfer.files;

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.path) {
          files.push(item.path);
        }
      }

      if (files.length > 0) {
        processDroppedFiles(files);
      }
    };

    document.addEventListener('dragover', handleDragOver);
    document.addEventListener('dragleave', handleDragLeave);
    document.addEventListener('drop', handleDrop);

    return () => {
      document.removeEventListener('dragover', handleDragOver);
      document.removeEventListener('dragleave', handleDragLeave);
      document.removeEventListener('drop', handleDrop);
    };
  }, []);

  const processDroppedFiles = async (filePaths) => {
    setIsLoading(true);
    const validFiles = filePaths.filter(fp => {
      const ext = fp.substring(fp.lastIndexOf('.')).toLowerCase();
      return SUPPORTED_FORMATS.includes(ext);
    });

    if (validFiles.length > 0) {
      const tracks = validFiles.map(fp => ({
        id: Date.now().toString(36) + Math.random().toString(36).substr(2),
        path: fp,
        name: fp.substring(fp.lastIndexOf('\\') + 1, fp.lastIndexOf('.')),
        filename: fp.substring(fp.lastIndexOf('\\') + 1),
        ext: fp.substring(fp.lastIndexOf('.')).toLowerCase(),
        size: 0,
        addedAt: Date.now()
      }));

      window.dispatchEvent(new CustomEvent('tracks-added', { detail: tracks }));
    }
    setIsLoading(false);
  };

  const handleToggleMiniPlayer = async () => {
    if (window.electronAPI) {
      const isOpen = await window.electronAPI.toggleMiniPlayer();
      setMiniPlayerOpen(isOpen);
    }
  };

  useEffect(() => {
    const handleOpenMusicLibrary = () => setShowMusicLibrary(true);
    const handleOpenLyrics = () => setShowLyrics(true);
    const handleOpenVisualizer = () => setShowVisualizer(true);
    const handleOpenTagEditor = () => setShowTagEditor(true);

    window.addEventListener('open-music-library', handleOpenMusicLibrary);
    window.addEventListener('open-lyrics', handleOpenLyrics);
    window.addEventListener('open-visualizer', handleOpenVisualizer);
    window.addEventListener('open-tag-editor', handleOpenTagEditor);

    return () => {
      window.removeEventListener('open-music-library', handleOpenMusicLibrary);
      window.removeEventListener('open-lyrics', handleOpenLyrics);
      window.removeEventListener('open-visualizer', handleOpenVisualizer);
      window.removeEventListener('open-tag-editor', handleOpenTagEditor);
    };
  }, []);

  return (
    <PlayerProvider>
      <PlaylistProvider>
        <div className="app">
          <MiniPlayerSync />
          {isDragOver && (
            <div className="drag-overlay">
              <div className="drag-content">
                <span className="drag-icon">🎵</span>
                <span className="drag-text">拖放音乐文件到这里</span>
              </div>
            </div>
          )}
          {isLoading && (
            <div className="loading-overlay">
              <div className="loading-spinner"></div>
            </div>
          )}
          <div className="app-container">
            <Sidebar 
              onOpenMusicLibrary={() => setShowMusicLibrary(true)}
              onOpenLyrics={() => setShowLyrics(true)}
              onOpenVisualizer={() => setShowVisualizer(true)}
              onOpenTagEditor={() => setShowTagEditor(true)}
              onToggleMiniPlayer={handleToggleMiniPlayer}
              miniPlayerOpen={miniPlayerOpen}
            />
            <main className="main-content">
              <Playlist />
            </main>
          </div>
          <Player />

          {showMusicLibrary && (
            <MusicLibrary onClose={() => setShowMusicLibrary(false)} />
          )}
          {showLyrics && (
            <Lyrics onClose={() => setShowLyrics(false)} />
          )}
          {showVisualizer && (
            <Visualizer onClose={() => setShowVisualizer(false)} />
          )}
          {showTagEditor && (
            <TagEditor onClose={() => setShowTagEditor(false)} />
          )}
        </div>
      </PlaylistProvider>
    </PlayerProvider>
  );
}

export default App;
