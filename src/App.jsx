import React, { useState, useEffect, useCallback, useRef } from 'react';
import Player from './components/Player';
import Playlist from './components/Playlist';
import Sidebar from './components/Sidebar';
import Library from './components/Library';
import Lyrics from './components/Lyrics';
import SpectrumVisualizer from './components/SpectrumVisualizer';
import TagEditor from './components/TagEditor';
import { PlayerProvider } from './context/PlayerContext';
import { PlaylistProvider } from './context/PlaylistContext';
import './styles/App.css';
import './components/Library.css';
import './components/Lyrics.css';
import './components/SpectrumVisualizer.css';
import './components/TagEditor.css';

const SUPPORTED_FORMATS = [
  '.mp3', '.aac', '.wav', '.flac', '.ogg', '.m4a',
  '.dsd', '.dff', '.dsf', '.alac', '.aiff', '.ape', '.wma'
];

function App() {
  const [isDragOver, setIsDragOver] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [activeView, setActiveView] = useState('playlist');
  const [tagEditorTracks, setTagEditorTracks] = useState(null);
  const [showLyrics, setShowLyrics] = useState(true);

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

  const handleTagEditorSave = (tracks, tags) => {
    console.log('Tags saved:', tracks.length, tags);
  };

  return (
    <PlayerProvider>
      <PlaylistProvider>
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
            <Sidebar activeView={activeView} onViewChange={setActiveView} />
            <main className="main-content">
              <div className="content-wrapper">
                {activeView === 'playlist' && <Playlist onEditTags={setTagEditorTracks} />}
                {activeView === 'library' && <Library onEditTags={setTagEditorTracks} />}
              </div>
              {showLyrics && <Lyrics />}
            </main>
          </div>
          <SpectrumVisualizer />
          <Player 
            onToggleMiniMode={() => window.electronAPI?.miniWindowOpen()}
            showLyrics={showLyrics}
            onToggleLyrics={() => setShowLyrics(!showLyrics)}
            onEditTags={setTagEditorTracks}
          />
          
          {tagEditorTracks && (
            <TagEditor
              tracks={Array.isArray(tagEditorTracks) ? tagEditorTracks : [tagEditorTracks]}
              onClose={() => setTagEditorTracks(null)}
              onSave={handleTagEditorSave}
            />
          )}
        </div>
      </PlaylistProvider>
    </PlayerProvider>
  );
}

export default App;
