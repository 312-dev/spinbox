'use client';

import { useState, useEffect } from 'react';

/** Polling interval for fetching the current player track (ms). */
export const PLAYER_POLL_INTERVAL_MS = 15_000;

/**
 * Polls the current Spotify player state at a fixed interval and returns
 * the currently-playing track ID (or null).
 */
export function useCurrentTrack(): {
  playingTrackId: string | null;
  setPlayingTrackId: (id: string | null) => void;
} {
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);

  useEffect(() => {
    async function fetchCurrentTrack() {
      try {
        const res = await fetch('/api/player/current');
        if (!res.ok) return;
        const data = await res.json();
        setPlayingTrackId(data.trackId ?? null);
      } catch {
        // Keep existing state
      }
    }
    fetchCurrentTrack();
    const interval = setInterval(fetchCurrentTrack, PLAYER_POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, []);

  return { playingTrackId, setPlayingTrackId };
}
