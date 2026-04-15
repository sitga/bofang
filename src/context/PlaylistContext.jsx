import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { usePlayer } from './PlayerContext';

const PlaylistContext = createContext(null);

export const usePlaylist = () => {
  const context = useContext(PlaylistContext);
  if (!context) {
    throw new Error('usePlaylist must be used within PlaylistProvider');
  }
  return context;
};

export const PlaylistProvider = ({ children }) => {
  const { playMode, playTrack, currentTrack, currentTime, setCurrentTrack, setIsPlaying } = usePlayer();
  const shuffleRef = useRef([]);
  const currentTrackRef = useRef(currentTrack);
  const playTrackRef = useRef(playTrack);
  
  const [queue, setQueue] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [playlists, setPlaylists] = useState([
    { id: 'default', name: '默认列表', tracks: [], createdAt: Date.now() }
  ]);
  const [activePlaylistId, setActivePlaylistId] = useState('default');

  useEffect(() => {
    currentTrackRef.current = currentTrack;
  }, [currentTrack]);

  useEffect(() => {
    playTrackRef.current = playTrack;
  }, [playTrack]);

  const activePlaylist = playlists.find(p => p.id === activePlaylistId) || playlists[0];

  useEffect(() => {
    const handleTracksAddedEvent = (event) => {
      const tracks = event.detail;
      setQueue(prev => {
        const newQueue = [...prev, ...tracks];
        if (!currentTrackRef.current && tracks.length > 0) {
          setTimeout(() => {
            playTrackRef.current(tracks[0]);
          }, 0);
          setCurrentIndex(0);
        }
        return newQueue;
      });
    };

    window.addEventListener('tracks-added', handleTracksAddedEvent);
    
    if (window.electronAPI) {
      window.electronAPI.onFilesAdded((tracks) => {
        setQueue(prev => {
          const newQueue = [...prev, ...tracks];
          if (!currentTrackRef.current && tracks.length > 0) {
            setTimeout(() => {
              playTrackRef.current(tracks[0]);
            }, 0);
            setCurrentIndex(0);
          }
          return newQueue;
        });
      });
    }

    return () => {
      window.removeEventListener('tracks-added', handleTracksAddedEvent);
    };
  }, []);

  useEffect(() => {
    const handleTrackEnded = (event) => {
      const { playMode: mode } = event.detail;
      playNextTrack(mode);
    };

    window.addEventListener('track-ended', handleTrackEnded);
    return () => window.removeEventListener('track-ended', handleTrackEnded);
  }, [playMode, currentIndex, queue, currentTrack]);

  const addTracksToQueue = useCallback((tracks) => {
    setQueue(prev => {
      const newQueue = [...prev, ...tracks];
      if (!currentTrackRef.current && tracks.length > 0) {
        setTimeout(() => {
          playTrackRef.current(tracks[0]);
        }, 0);
        setCurrentIndex(0);
      }
      return newQueue;
    });
  }, []);

  const clearQueue = useCallback(() => {
    setQueue([]);
    setCurrentIndex(-1);
    setCurrentTrack(null);
    setIsPlaying(false);
  }, [setCurrentTrack, setIsPlaying]);

  const removeTrackFromQueue = useCallback((trackId) => {
    setQueue(prev => {
      const newQueue = prev.filter(t => t.id !== trackId);
      return newQueue;
    });
  }, []);

  const reorderQueue = useCallback((dragIndex, hoverIndex) => {
    setQueue(prev => {
      const newQueue = [...prev];
      const [removed] = newQueue.splice(dragIndex, 1);
      newQueue.splice(hoverIndex, 0, removed);
      return newQueue;
    });
  }, []);

  const playAtIndex = useCallback((index) => {
    if (index >= 0 && index < queue.length) {
      const track = queue[index];
      playTrack(track);
      setCurrentIndex(index);
    }
  }, [queue, playTrack]);

  const playNextTrack = useCallback((mode = playMode) => {
    let nextIndex;
    const queueLength = queue.length;

    if (queueLength === 0) return;

    switch (mode) {
      case 'single':
        if (currentTrack) {
          playTrack(currentTrack);
        }
        break;
        
      case 'random':
        if (shuffleRef.current.length === 0) {
          shuffleRef.current = [...Array(queueLength).keys()].filter(i => i !== currentIndex);
          for (let i = shuffleRef.current.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffleRef.current[i], shuffleRef.current[j]] = [shuffleRef.current[j], shuffleRef.current[i]];
          }
        }
        
        if (shuffleRef.current.length > 0) {
          nextIndex = shuffleRef.current.shift();
          playAtIndex(nextIndex);
        }
        break;
        
      case 'loop':
        nextIndex = (currentIndex + 1) % queueLength;
        playAtIndex(nextIndex);
        break;
        
      case 'sequence':
      default:
        nextIndex = currentIndex + 1;
        if (nextIndex < queueLength) {
          playAtIndex(nextIndex);
        }
        break;
    }
  }, [currentIndex, queue, currentTrack, playMode, playAtIndex, playTrack]);

  const playPrevTrack = useCallback(() => {
    if (queue.length === 0) return;
    
    if (currentTime > 3) {
      window.dispatchEvent(new CustomEvent('seek-to', { detail: 0 }));
      return;
    }

    let prevIndex;
    if (playMode === 'random') {
      prevIndex = currentIndex > 0 ? currentIndex - 1 : queue.length - 1;
    } else {
      prevIndex = currentIndex > 0 ? currentIndex - 1 : queue.length - 1;
    }
    
    playAtIndex(prevIndex);
  }, [currentIndex, queue, playMode, playAtIndex, currentTime]);

  const createPlaylist = useCallback((name) => {
    const newPlaylist = {
      id: Date.now().toString(36) + Math.random().toString(36).substr(2),
      name,
      tracks: [],
      createdAt: Date.now()
    };
    setPlaylists(prev => [...prev, newPlaylist]);
    return newPlaylist;
  }, []);

  const deletePlaylist = useCallback((playlistId) => {
    if (playlistId === 'default') return;
    setPlaylists(prev => prev.filter(p => p.id !== playlistId));
    if (activePlaylistId === playlistId) {
      setActivePlaylistId('default');
    }
  }, [activePlaylistId]);

  const renamePlaylist = useCallback((playlistId, newName) => {
    setPlaylists(prev => prev.map(p => 
      p.id === playlistId ? { ...p, name: newName } : p
    ));
  }, []);

  const addTracksToPlaylist = useCallback((playlistId, tracks) => {
    setPlaylists(prev => prev.map(p => 
      p.id === playlistId ? { ...p, tracks: [...p.tracks, ...tracks] } : p
    ));
  }, []);

  const removeTrackFromPlaylist = useCallback((playlistId, trackId) => {
    setPlaylists(prev => prev.map(p => 
      p.id === playlistId ? { ...p, tracks: p.tracks.filter(t => t.id !== trackId) } : p
    ));
  }, []);

  const getAllTracks = useCallback(() => {
    return queue;
  }, [queue]);

  const exportPlaylist = useCallback((tracks) => {
    if (window.electronAPI) {
      window.electronAPI.onExportPlaylistRequest((filePath) => {
        window.electronAPI.exportPlaylist(filePath, tracks);
      });
    }
  }, []);

  const value = {
    queue,
    setQueue,
    currentIndex,
    activePlaylist,
    playlists,
    activePlaylistId,
    setActivePlaylistId,
    addTracksToQueue,
    clearQueue,
    removeTrackFromQueue,
    reorderQueue,
    playAtIndex,
    playNextTrack,
    playPrevTrack,
    createPlaylist,
    deletePlaylist,
    renamePlaylist,
    addTracksToPlaylist,
    removeTrackFromPlaylist,
    getAllTracks,
    exportPlaylist
  };

  return (
    <PlaylistContext.Provider value={value}>
      {children}
    </PlaylistContext.Provider>
  );
};

export default PlaylistContext;
