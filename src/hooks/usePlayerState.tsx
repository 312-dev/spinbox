'use client';

import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import { toast } from 'sonner';
import type { UnplayedTrack } from '@/components/UnplayedTrackRow';

interface PlayerState {
  playingTrackId: string | null;
  playTrack: (track: UnplayedTrack) => Promise<void>;
  playAll: () => Promise<void>;
  playingAll: boolean;
}

const PlayerContext = createContext<PlayerState | null>(null);

export function PlayerProvider({ children }: { children: ReactNode }) {
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  const [playingAll, setPlayingAll] = useState(false);

  // ---------------------------------------------------------------------------
  // Poll current player state (15s)
  // ---------------------------------------------------------------------------

  useEffect(() => {
    // Fetch immediately on mount
    fetchCurrentTrack();

    const interval = setInterval(fetchCurrentTrack, 15_000);
    return () => clearInterval(interval);

    async function fetchCurrentTrack() {
      try {
        const res = await fetch('/api/player/current');
        if (!res.ok) return; // Keep existing state on API errors
        const data = await res.json();
        if (data.trackId) {
          setPlayingTrackId(data.trackId);
        } else if (data.trackId === null) {
          setPlayingTrackId(null);
        }
      } catch {
        // Keep existing state on network errors
      }
    }
  }, []);

  // ---------------------------------------------------------------------------
  // Play single track (optimistic)
  // ---------------------------------------------------------------------------

  const playTrack = useCallback(
    async (track: UnplayedTrack) => {
      const previousTrackId = playingTrackId;
      setPlayingTrackId(track.spotifyTrackId);
      try {
        const res = await fetch('/api/player/play-track', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ trackUri: track.spotifyTrackUri }),
        });
        if (!res.ok) {
          setPlayingTrackId(previousTrackId);
          if (res.status === 404) {
            toast.error('Open Spotify on a device first');
          } else if (res.status === 403) {
            toast.error('Spotify Premium required');
          } else {
            toast.error('Failed to start playback');
          }
        }
      } catch {
        setPlayingTrackId(previousTrackId);
        toast.error('Failed to start playback');
      }
    },
    [playingTrackId]
  );

  // ---------------------------------------------------------------------------
  // Play all unplayed tracks
  // ---------------------------------------------------------------------------

  const playAll = useCallback(async () => {
    if (playingAll) return;
    setPlayingAll(true);
    try {
      const res = await fetch('/api/player/play-all', { method: 'POST' });
      if (res.ok) {
        toast.success('Playing all unplayed tracks');
      } else if (res.status === 404) {
        toast.error('Open Spotify on a device first');
      } else if (res.status === 403) {
        toast.error('Spotify Premium required');
      } else {
        toast.error('Failed to start playback');
      }
    } catch {
      toast.error('Failed to start playback');
    } finally {
      setPlayingAll(false);
    }
  }, [playingAll]);

  return (
    <PlayerContext.Provider value={{ playingTrackId, playTrack, playAll, playingAll }}>
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayerState(): PlayerState {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayerState must be used within <PlayerProvider>');
  return ctx;
}
