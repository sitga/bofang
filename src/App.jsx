import React, { useState, useEffect, useCallback, useRef } from 'react';
import Player from './components/Player';
import Playlist from './components/Playlist';
import Sidebar from './components/Sidebar';
import Library from './components/Library';
import Lyrics from './components/Lyrics';
import Visualizer from './components/Visualizer';
import MetadataEditor from './components/MetadataEditor';
import { PlayerProvider } from './context/PlayerContext';
import { PlaylistProvider } from './context/PlaylistContext';
import { LibraryProvider, useLibrary } from './context/LibraryContext';
import { LyricsProvider } from './context/LyricsContext';
import { VisualizerProvider } from './context/VisualizerContext';
import './styles/App.css';

const SUPPORTED_FORMATS = [
  '.mp3', '.aac', '.wav', '.flac', '.ogg', '.m4a',
  '.dsd', '.dff', '.dsf', '.alac', '.aiff', '.ape', '.wma'
];

const MainContent = () => {
  const [activeTab, setActiveTab] = useState('playlist');
  const [editingTrack, setEditingTrack] = useState(null);
  const { library, updateTrackMetadata } = useLibrary();

  const handleEditTrack = useCallback((track) => {
    setEditingTrack(track);
  }, []);

  const handleCloseEditor = useCallback(() => {
    setEditingTrack(null);
  }, []);

  const renderContent = () => {
    switch (activeTab) {
      case 'playlist':
        return <Playlist onEditTrack={handleEditTrack} />;
      case 'library':
        return <Library />;
      case 'lyrics':
        return <Lyrics />;
      case 'visualizer':
        return <Visualizer />;
      default:
        return <Playlist onEditTrack={handleEditTrack} />;
    }
  };

  return (
    <>
      <Sidebar activeTab={activeTab} onTabChange={setActiveTab} />
      <main className="main-content">
        {renderContent()}
      </main>
      {editingTrack && (
        <MetadataEditor track={editingTrack} onClose={handleCloseEditor} />
      )}
    </>
  );
};

function App() {
  const [isDragOver, setIsDragOver] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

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

  return (
    <PlayerProvider>
      <PlaylistProvider>
        <LibraryProvider>
          <LyricsProvider>
            <VisualizerProvider>
              <div className="app">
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
                  <MainContent />
                </div>
                <Player />
              </div>
            </VisualizerProvider>
          </LyricsProvider>
        </LibraryProvider>
      </PlaylistProvider>
    </PlayerProvider>
  );
}

export default App;
