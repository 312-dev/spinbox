'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { useUnreadActivity } from '@/components/UnreadActivityProvider';
import type { TrackData, LikedTrack, OutcastTrack, PlaylistMember, LikedSyncMode } from './types';

/** Interval for auto-refreshing the track list (ms). */
export const TRACK_REFRESH_INTERVAL_MS = 10_000;

export interface UsePlaylistActionsParams {
  playlistId: string;
  currentUserId: string;
  spotifyPlaylistId: string;
  isOwner: boolean;
  circleMemberCount: number;
  playlistName: string;
  playlistDescription: string | null;
  playlistImageUrl: string | null;
  vibeName: string | null;
  playingTrackId: string | null;
  setPlayingTrackId: (id: string | null) => void;
}

export interface UsePlaylistActionsReturn {
  tracks: TrackData[];
  members: PlaylistMember[];
  likedTracks: LikedTrack[];
  outcastTracks: OutcastTrack[];
  likedPlaylistId: string | null;
  setLikedPlaylistId: (id: string | null) => void;
  likedSyncMode: LikedSyncMode;
  setLikedSyncMode: (mode: LikedSyncMode) => void;
  likedPlaylistName: string | null;
  setLikedPlaylistName: (name: string | null) => void;
  initialLoading: boolean;
  syncing: boolean;
  needsReauth: boolean;
  isDragOver: boolean;
  isFollowing: boolean | null;
  followLoading: boolean;
  showShare: boolean;
  setShowShare: (v: boolean) => void;
  showEditDetails: boolean;
  setShowEditDetails: (v: boolean) => void;
  currentName: string;
  setCurrentName: (v: string) => void;
  currentDescription: string | null;
  setCurrentDescription: (v: string | null) => void;
  currentImageUrl: string | null;
  setCurrentImageUrl: (v: string | null) => void;
  currentVibeName: string | null;
  syncFromSpotify: () => Promise<void>;
  handlePlayTrack: (spotifyTrackUri: string, spotifyTrackId: string) => Promise<void>;
  handleReaction: (spotifyTrackId: string, reaction: string) => Promise<void>;
  handleFollow: () => Promise<void>;
  handleDragOver: (e: React.DragEvent) => void;
  handleDragLeave: (e: React.DragEvent) => void;
  handleDrop: (e: React.DragEvent) => Promise<void>;
  dropRef: React.RefObject<HTMLDivElement | null>;
}

/**
 * Encapsulates all playlist action handlers, data fetching, polling,
 * and drag-and-drop logic for the playlist detail view.
 */
export function usePlaylistActions({
  playlistId,
  spotifyPlaylistId,
  isOwner,
  circleMemberCount,
  playlistName,
  playlistDescription,
  playlistImageUrl,
  vibeName,
  playingTrackId,
  setPlayingTrackId,
}: UsePlaylistActionsParams): UsePlaylistActionsReturn {
  const searchParams = useSearchParams();
  const { markRead } = useUnreadActivity();

  const [tracks, setTracks] = useState<TrackData[]>([]);
  const [members, setMembers] = useState<PlaylistMember[]>([]);
  const [likedTracks, setLikedTracks] = useState<LikedTrack[]>([]);
  const [outcastTracks, setOutcastTracks] = useState<OutcastTrack[]>([]);
  const [likedPlaylistId, setLikedPlaylistId] = useState<string | null>(null);
  const [likedSyncMode, setLikedSyncMode] = useState<'created' | 'funnel' | null>(null);
  const [likedPlaylistName, setLikedPlaylistName] = useState<string | null>(null);
  const [needsReauth, setNeedsReauth] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [showEditDetails, setShowEditDetails] = useState(false);
  const [currentName, setCurrentName] = useState(playlistName);
  const [currentDescription, setCurrentDescription] = useState<string | null>(playlistDescription);
  const [currentImageUrl, setCurrentImageUrl] = useState<string | null>(playlistImageUrl);
  const [currentVibeName, setCurrentVibeName] = useState<string | null>(vibeName);
  const [syncing, setSyncing] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isFollowing, setIsFollowing] = useState<boolean | null>(null);
  const [followLoading, setFollowLoading] = useState(false);
  const dropRef = useRef<HTMLDivElement>(null);

  // Mark this playlist's activity as read on mount
  useEffect(() => {
    markRead({ playlistId });
  }, [markRead, playlistId]);

  // Fetch tracks
  const fetchTracks = useCallback(async () => {
    try {
      const res = await fetch(`/api/playlists/${playlistId}/tracks`);
      if (!res.ok) {
        handleApiError(res, setNeedsReauth);
        return;
      }
      const data = await res.json();
      setTracks(data.tracks);
      setMembers(data.members);
      setLikedTracks(data.likedTracks ?? []);
      setOutcastTracks(data.outcastTracks ?? []);
      setLikedPlaylistId(data.likedPlaylistId ?? null);
      setLikedSyncMode(data.likedSyncMode ?? null);
      setLikedPlaylistName(data.likedPlaylistName ?? null);
      if (data.vibeName !== undefined) setCurrentVibeName(data.vibeName);
    } catch {
      // Silently fail on refresh
    } finally {
      setInitialLoading(false);
    }
  }, [playlistId]);

  // Initial fetch + auto-refresh
  useEffect(() => {
    fetchTracks();
    const interval = setInterval(fetchTracks, TRACK_REFRESH_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [fetchTracks]);

  // Check Spotify follow status on mount
  useEffect(() => {
    fetch(`/api/playlists/${playlistId}/follow-status`)
      .then((res) => (res.ok ? res.json() : { isFollowing: true }))
      .then((data) => setIsFollowing(data.isFollowing))
      .catch(() => setIsFollowing(true)); // Fail open
  }, [playlistId]);

  // Auto-open share sheet when arriving from playlist creation (host only, solo circle)
  const shareTriggered = useRef(false);
  useEffect(() => {
    if (isOwner && searchParams.get('share') === '1' && !shareTriggered.current) {
      shareTriggered.current = true;
      window.history.replaceState({}, '', `/playlist/${playlistId}`);
      if (circleMemberCount <= 1) {
        setShowShare(true);
      }
    }
  }, [searchParams, playlistId, isOwner, circleMemberCount]);

  async function handleFollow() {
    setFollowLoading(true);
    try {
      const res = await fetch(`/api/playlists/${playlistId}/follow`, { method: 'POST' });
      if (!res.ok) throw new Error();
      setIsFollowing(true);
      toast.success('Playlist followed on Spotify!');
    } catch {
      toast.error('Failed to follow playlist');
    } finally {
      setFollowLoading(false);
    }
  }

  async function syncFromSpotify() {
    setSyncing(true);
    try {
      const res = await fetch(`/api/playlists/${playlistId}/tracks/sync`, { method: 'POST' });
      if (!res.ok) {
        handleApiError(res, setNeedsReauth);
        return;
      }
      const data = await res.json();
      applySyncMetadata(data.metadata, setCurrentName, setCurrentDescription, setCurrentImageUrl);
      await fetchTracks();
    } catch {
      // Silently fail
    } finally {
      setSyncing(false);
    }
  }

  // Play a track on Spotify (optimistic playingTrackId update)
  const handlePlayTrack = useCallback(
    async (spotifyTrackUri: string, spotifyTrackId: string) => {
      const prev = playingTrackId;
      setPlayingTrackId(spotifyTrackId);
      try {
        const res = await fetch('/api/spotify/play', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            trackUri: spotifyTrackUri,
            contextUri: `spotify:playlist:${spotifyPlaylistId}`,
          }),
        });
        if (!res.ok) {
          setPlayingTrackId(prev);
          handlePlaybackError(res);
        }
      } catch {
        setPlayingTrackId(prev);
        toast.error('Could not reach server');
      }
    },
    [playingTrackId, spotifyPlaylistId, setPlayingTrackId]
  );

  async function handleReaction(spotifyTrackId: string, reaction: string) {
    try {
      await fetch(`/api/playlists/${playlistId}/reactions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ spotifyTrackId, reaction }),
      });
      fetchTracks();
    } catch {
      // Silently fail
    }
  }

  // Drag and drop from Spotify
  function handleDragOver(e: React.DragEvent) {
    e.preventDefault();
    setIsDragOver(true);
  }

  function handleDragLeave(e: React.DragEvent) {
    e.preventDefault();
    setIsDragOver(false);
  }

  async function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragOver(false);

    const text = e.dataTransfer.getData('text/plain') || e.dataTransfer.getData('text/uri-list');
    if (!text) return;

    const match = text.match(/open\.spotify\.com\/track\/([a-zA-Z0-9]+)/);
    if (!match) {
      toast.info('Drop a Spotify track link to add it.');
      return;
    }

    await addDroppedTrack(match[1]!);
  }

  async function addDroppedTrack(trackId: string) {
    try {
      const searchRes = await fetch(`/api/spotify/search?q=track:${trackId}`);
      if (!searchRes.ok) {
        const searchErr = await searchRes.json().catch(() => null);
        throw new Error(searchErr?.error || 'Search failed');
      }
      const searchData = await searchRes.json();
      const track = searchData.tracks?.find((t: { id: string }) => t.id === trackId);
      if (!track) {
        toast.error('Could not find that track on Spotify.');
        return;
      }

      const res = await fetch(`/api/playlists/${playlistId}/tracks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          spotifyTrackUri: track.uri,
          spotifyTrackId: track.id,
          trackName: track.name,
          artistName: track.artists.map((a: { name: string }) => a.name).join(', '),
          albumName: track.album.name,
          albumImageUrl: track.album.images[0]?.url || null,
          durationMs: track.duration_ms,
        }),
      });

      if (res.ok) {
        fetchTracks();
      } else {
        const data = await res.json();
        toast.error(data.error || 'Failed to add track');
      }
    } catch {
      toast.error('Failed to add the dropped track.');
    }
  }

  return {
    tracks,
    members,
    likedTracks,
    outcastTracks,
    likedPlaylistId,
    setLikedPlaylistId,
    likedSyncMode,
    setLikedSyncMode,
    likedPlaylistName,
    setLikedPlaylistName,
    initialLoading,
    syncing,
    needsReauth,
    isDragOver,
    isFollowing,
    followLoading,
    showShare,
    setShowShare,
    showEditDetails,
    setShowEditDetails,
    currentName,
    setCurrentName,
    currentDescription,
    setCurrentDescription,
    currentImageUrl,
    setCurrentImageUrl,
    currentVibeName,
    syncFromSpotify,
    handlePlayTrack,
    handleReaction,
    handleFollow,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    dropRef,
  };
}

// -- Helper functions --

async function handlePlaybackError(res: Response) {
  const data = await res.json().catch(() => null);
  if (res.status === 404) {
    toast.error('Open Spotify on a device first');
  } else if (res.status === 403) {
    toast.error('Spotify Premium required');
  } else {
    toast.error(data?.error || 'Playback failed');
  }
}

/** Parse error responses from our API and trigger reauth or toast as needed. */
async function handleApiError(res: Response, setNeedsReauth: (v: boolean) => void) {
  const data = await res.json().catch(() => null);
  if (data?.needsReauth) setNeedsReauth(true);
  else if (data?.rateLimited) toast.error(data.error);
}

/** Apply sync metadata updates from the sync response. */
function applySyncMetadata(
  metadata: Record<string, unknown> | undefined,
  setName: (v: string) => void,
  setDescription: (v: string | null) => void,
  setImageUrl: (v: string | null) => void
) {
  if (!metadata) return;
  if (metadata.name !== undefined) setName(metadata.name as string);
  if (metadata.description !== undefined) setDescription(metadata.description as string | null);
  if (metadata.imageUrl !== undefined) setImageUrl(metadata.imageUrl as string | null);
}
