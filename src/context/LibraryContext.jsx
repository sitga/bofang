import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';

const LibraryContext = createContext(null);

export const useLibrary = () => {
  const context = useContext(LibraryContext);
  if (!context) {
    throw new Error('useLibrary must be used within LibraryProvider');
  }
  return context;
};

export const LibraryProvider = ({ children }) => {
  const [library, setLibrary] = useState([]);
  const [scanDirectories, setScanDirectories] = useState([]);
  const [isScanning, setIsScanning] = useState(false);
  const [viewMode, setViewMode] = useState('all');
  const [selectedArtist, setSelectedArtist] = useState(null);
  const [selectedAlbum, setSelectedAlbum] = useState(null);
  const [selectedGenre, setSelectedGenre] = useState(null);

  useEffect(() => {
    loadLibraryConfig();
  }, []);

  const loadLibraryConfig = async () => {
    try {
      const config = await window.electronAPI.getLibraryConfig();
      if (config.library) {
        setLibrary(config.library);
      }
      if (config.scanDirectories) {
        setScanDirectories(config.scanDirectories);
      }
    } catch (err) {
      console.error('Error loading library config:', err);
    }
  };

  const scanLibrary = useCallback(async () => {
    setIsScanning(true);
    try {
      const newLibrary = await window.electronAPI.scanLibraryDirectories();
      setLibrary(newLibrary);
    } catch (err) {
      console.error('Error scanning library:', err);
    } finally {
      setIsScanning(false);
    }
  }, []);

  const addScanDirectory = useCallback(async () => {
    try {
      const dirs = await window.electronAPI.addScanDirectory();
      if (dirs) {
        setScanDirectories(dirs);
      }
    } catch (err) {
      console.error('Error adding scan directory:', err);
    }
  }, []);

  const removeScanDirectory = useCallback(async (dirPath) => {
    try {
      const dirs = await window.electronAPI.removeScanDirectory(dirPath);
      setScanDirectories(dirs);
    } catch (err) {
      console.error('Error removing scan directory:', err);
    }
  }, []);

  const getArtists = useCallback(() => {
    const artists = new Map();
    library.forEach(track => {
      const artist = track.artist || '未知艺术家';
      if (!artists.has(artist)) {
        artists.set(artist, { name: artist, count: 0, tracks: [] });
      }
      artists.get(artist).count++;
      artists.get(artist).tracks.push(track);
    });
    return Array.from(artists.values()).sort((a, b) => a.name.localeCompare(b.name, 'zh'));
  }, [library]);

  const getAlbums = useCallback(() => {
    const albums = new Map();
    library.forEach(track => {
      const album = track.album || '未知专辑';
      const key = `${track.artist || '未知艺术家'}|${album}`;
      if (!albums.has(key)) {
        albums.set(key, { 
          name: album, 
          artist: track.artist || '未知艺术家',
          count: 0, 
          tracks: [],
          year: track.year
        });
      }
      albums.get(key).count++;
      albums.get(key).tracks.push(track);
    });
    return Array.from(albums.values()).sort((a, b) => a.name.localeCompare(b.name, 'zh'));
  }, [library]);

  const getGenres = useCallback(() => {
    const genres = new Map();
    library.forEach(track => {
      const genre = track.genre || '未知流派';
      if (!genres.has(genre)) {
        genres.set(genre, { name: genre, count: 0, tracks: [] });
      }
      genres.get(genre).count++;
      genres.get(genre).tracks.push(track);
    });
    return Array.from(genres.values()).sort((a, b) => a.name.localeCompare(b.name, 'zh'));
  }, [library]);

  const getFilteredTracks = useCallback(() => {
    if (viewMode === 'all') return library;
    if (viewMode === 'artist' && selectedArtist) {
      return library.filter(t => (t.artist || '未知艺术家') === selectedArtist);
    }
    if (viewMode === 'album' && selectedAlbum) {
      return library.filter(t => (t.album || '未知专辑') === selectedAlbum.name && 
        (t.artist || '未知艺术家') === selectedAlbum.artist);
    }
    if (viewMode === 'genre' && selectedGenre) {
      return library.filter(t => (t.genre || '未知流派') === selectedGenre);
    }
    return library;
  }, [library, viewMode, selectedArtist, selectedAlbum, selectedGenre]);

  const updateTrackMetadata = useCallback(async (track, newMetadata) => {
    try {
      const result = await window.electronAPI.updateAudioMetadata(track.path, newMetadata);
      if (result.success) {
        setLibrary(prev => prev.map(t => 
          t.id === track.id ? { ...t, ...result.metadata } : t
        ));
      }
      return result;
    } catch (err) {
      console.error('Error updating track metadata:', err);
      return { success: false, error: err.message };
    }
  }, []);

  const value = {
    library,
    scanDirectories,
    isScanning,
    viewMode,
    selectedArtist,
    selectedAlbum,
    selectedGenre,
    setViewMode,
    setSelectedArtist,
    setSelectedAlbum,
    setSelectedGenre,
    scanLibrary,
    addScanDirectory,
    removeScanDirectory,
    getArtists,
    getAlbums,
    getGenres,
    getFilteredTracks,
    updateTrackMetadata
  };

  return (
    <LibraryContext.Provider value={value}>
      {children}
    </LibraryContext.Provider>
  );
};

export default LibraryContext;
