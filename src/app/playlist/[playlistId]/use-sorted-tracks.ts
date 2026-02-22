'use client';

import { useState, useMemo, useCallback } from 'react';
import type { ClientSortMode } from '@/components/PlaylistSortControl';
import type { TrackData } from './types';

export interface UseSortedTracksReturn {
  /** Tracks sorted by the current client sort mode. */
  sortedTracks: TrackData[];
  /** Tracks added by others that the current user hasn't listened to. */
  unheardTracks: TrackData[];
  /** Unheard tracks in sorted order. */
  unplayedSorted: TrackData[];
  /** Heard tracks in sorted order. */
  playedSorted: TrackData[];
  /** Current client-side sort mode. */
  clientSort: ClientSortMode;
  /** Change the sort mode (triggers lazy energy fetch if needed). */
  handleSortChange: (mode: ClientSortMode) => void;
  /** Whether energy scores are currently being fetched. */
  loadingEnergy: boolean;
}

/**
 * Manages client-side sorting and filtering of playlist tracks.
 * Includes lazy-loading of energy scores when the user selects energy-based sorts.
 */
export function useSortedTracks(
  tracks: TrackData[],
  currentUserId: string,
  playlistId: string
): UseSortedTracksReturn {
  const [clientSort, setClientSort] = useState<ClientSortMode>('default');
  const [energyScores, setEnergyScores] = useState<Record<string, number> | null>(null);
  const [loadingEnergy, setLoadingEnergy] = useState(false);

  // Fetch energy scores lazily when user selects energy sort
  const fetchEnergyScores = useCallback(async () => {
    if (energyScores || loadingEnergy) return;
    setLoadingEnergy(true);
    try {
      const res = await fetch(`/api/playlists/${playlistId}/audio-features`);
      if (res.ok) {
        const data = await res.json();
        setEnergyScores(data.energyScores);
      }
    } catch {
      // Silently fail
    } finally {
      setLoadingEnergy(false);
    }
  }, [playlistId, energyScores, loadingEnergy]);

  function handleSortChange(mode: ClientSortMode) {
    if ((mode === 'energy_asc' || mode === 'energy_desc') && !energyScores) {
      fetchEnergyScores();
    }
    setClientSort(mode);
  }

  // Client-side sorted tracks (temporary, resets on refresh)
  const sortedTracks = useMemo(() => {
    if (clientSort === 'default') return tracks;
    return sortTracksByMode([...tracks], clientSort, energyScores);
  }, [tracks, clientSort, energyScores]);

  // Tracks added by others that the current user hasn't listened to
  const unheardTracks = useMemo(
    () =>
      tracks.filter((track) => {
        if (track.addedBy.id === currentUserId) return false;
        const myProgress = track.progress.find((p) => p.id === currentUserId);
        return !myProgress?.hasListened;
      }),
    [tracks, currentUserId]
  );

  const unheardIds = useMemo(() => new Set(unheardTracks.map((t) => t.id)), [unheardTracks]);
  const unplayedSorted = useMemo(
    () => sortedTracks.filter((t) => unheardIds.has(t.id)),
    [sortedTracks, unheardIds]
  );
  const playedSorted = useMemo(
    () => sortedTracks.filter((t) => !unheardIds.has(t.id)),
    [sortedTracks, unheardIds]
  );

  return {
    sortedTracks,
    unheardTracks,
    unplayedSorted,
    playedSorted,
    clientSort,
    handleSortChange,
    loadingEnergy,
  };
}

// -- Pure sorting helper --

function sortTracksByMode(
  sorted: TrackData[],
  mode: ClientSortMode,
  energyScores: Record<string, number> | null
): TrackData[] {
  switch (mode) {
    case 'date_asc':
      sorted.sort((a, b) => new Date(a.addedAt).getTime() - new Date(b.addedAt).getTime());
      break;
    case 'date_desc':
      sorted.sort((a, b) => new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime());
      break;
    case 'energy_desc':
      if (energyScores) {
        sorted.sort(
          (a, b) => (energyScores[b.spotifyTrackId] ?? -1) - (energyScores[a.spotifyTrackId] ?? -1)
        );
      }
      break;
    case 'energy_asc':
      if (energyScores) {
        sorted.sort(
          (a, b) => (energyScores[a.spotifyTrackId] ?? 2) - (energyScores[b.spotifyTrackId] ?? 2)
        );
      }
      break;
    case 'creator_asc':
      sorted.sort((a, b) => a.addedBy.displayName.localeCompare(b.addedBy.displayName));
      break;
    case 'creator_desc':
      sorted.sort((a, b) => b.addedBy.displayName.localeCompare(a.addedBy.displayName));
      break;
  }
  return sorted;
}
