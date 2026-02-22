'use client';

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAlbumColors } from '@/hooks/useAlbumColors';
import ShareSheet from '@/components/ShareSheet';
import EditDetailsModal from '@/components/EditDetailsModal';
import PlaylistTabs from '@/components/PlaylistTabs';
import LikedTracksView from '@/components/LikedTracksView';
import OutcastTracksView from '@/components/OutcastTracksView';
import { toast } from 'sonner';
import ReauthOverlay from '@/components/ReauthOverlay';
import PlaylistSortControl, { type ClientSortMode } from '@/components/PlaylistSortControl';
import { useUnreadActivity } from '@/components/UnreadActivityProvider';
import type {
  PlaylistDetailClientProps,
  TrackData,
  LikedTrack,
  OutcastTrack,
  PlaylistMember,
} from './types';
import PlaylistHeader from './PlaylistHeader';
import InboxTabContent from './InboxTabContent';
import FollowGateBanner from './FollowGateBanner';

export default function PlaylistDetailClient({
  playlistId,
  playlistName,
  playlistDescription,
  playlistImageUrl,
  isOwner,
  ownerId,
  currentUserId,
  spotifyPlaylistId,
  vibeName,
  circleInviteCode,
  circleName,
  circleId,
  spotifyClientId,
  circleMemberCount,
}: PlaylistDetailClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [needsReauth, setNeedsReauth] = useState(false);
  const [tracks, setTracks] = useState<TrackData[]>([]);
  const [members, setMembers] = useState<PlaylistMember[]>([]);
  const [activeTab, setActiveTab] = useState<'inbox' | 'liked' | 'outcasts'>('inbox');
  const [likedTracks, setLikedTracks] = useState<LikedTrack[]>([]);
  const [outcastTracks, setOutcastTracks] = useState<OutcastTrack[]>([]);
  const [likedPlaylistId, setLikedPlaylistId] = useState<string | null>(null);
  const [showShare, setShowShare] = useState(false);
  const [showEditDetails, setShowEditDetails] = useState(false);
  const [currentName, setCurrentName] = useState(playlistName);
  const [currentDescription, setCurrentDescription] = useState(playlistDescription);
  const [currentImageUrl, setCurrentImageUrl] = useState(playlistImageUrl);
  const [currentVibeName, setCurrentVibeName] = useState(vibeName);
  const [syncing, setSyncing] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isFollowing, setIsFollowing] = useState<boolean | null>(null);
  const [followLoading, setFollowLoading] = useState(false);
  const [clientSort, setClientSort] = useState<ClientSortMode>('default');
  const [energyScores, setEnergyScores] = useState<Record<string, number> | null>(null);
  const [loadingEnergy, setLoadingEnergy] = useState(false);
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  const dropRef = useRef<HTMLDivElement>(null);
  const albumColors = useAlbumColors(currentImageUrl);
  const { markRead } = useUnreadActivity();

  // Mark this playlist's activity as read on mount
  useEffect(() => {
    markRead({ playlistId });
  }, [markRead, playlistId]);

  // Poll current player state for play head indicator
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
    const interval = setInterval(fetchCurrentTrack, 15_000);
    return () => clearInterval(interval);
  }, []);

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
      if (data.vibeName !== undefined) setCurrentVibeName(data.vibeName);
    } catch {
      // Silently fail on refresh
    } finally {
      setInitialLoading(false);
    }
  }, [playlistId]);

  // Check Spotify follow status on mount
  useEffect(() => {
    fetch(`/api/playlists/${playlistId}/follow-status`)
      .then((res) => (res.ok ? res.json() : { isFollowing: true }))
      .then((data) => setIsFollowing(data.isFollowing))
      .catch(() => setIsFollowing(true)); // Fail open
  }, [playlistId]);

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

  // Initial fetch + auto-refresh every 10s
  useEffect(() => {
    fetchTracks();
    const interval = setInterval(fetchTracks, 10000);
    return () => clearInterval(interval);
  }, [fetchTracks]);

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
    [playingTrackId, spotifyPlaylistId]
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

  return (
    <main
      className="min-h-screen gradient-bg-radial flex flex-col"
      ref={dropRef}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Full-bleed album color gradient */}
      {albumColors.isExtracted && (
        <div
          className="absolute top-0 bottom-0 left-1/2 w-screen -translate-x-1/2 pointer-events-none z-0"
          aria-hidden="true"
          style={{ backgroundImage: albumColors.backgroundImage }}
        />
      )}

      {needsReauth && <ReauthOverlay spotifyClientId={spotifyClientId} circleId={circleId} />}

      {/* Gradient header */}
      <PlaylistHeader
        playlistId={playlistId}
        currentName={currentName}
        currentDescription={currentDescription}
        currentImageUrl={currentImageUrl}
        currentVibeName={currentVibeName}
        isOwner={isOwner}
        ownerId={ownerId}
        members={members}
        tracks={tracks}
        syncing={syncing}
        onSync={syncFromSpotify}
        onShowShare={() => setShowShare(true)}
        onShowEditDetails={() => setShowEditDetails(true)}
        onBack={() => router.back()}
      />

      {/* Content panel -- tabs + track list */}
      <div className="mt-4 rounded-t-3xl bg-white/4 pt-4 flex-1">
        <PlaylistTabs
          activeTab={activeTab}
          onTabChange={setActiveTab}
          inboxCount={unheardTracks.length}
          likedCount={likedTracks.length}
          outcastCount={outcastTracks.length}
          rightSlot={
            activeTab === 'inbox' && tracks.length > 1 ? (
              <PlaylistSortControl
                sortMode={clientSort}
                onSortChange={handleSortChange}
                loadingEnergy={loadingEnergy}
              />
            ) : undefined
          }
        />

        <FollowGateBanner
          isFollowing={isFollowing}
          followLoading={followLoading}
          onFollow={handleFollow}
        />

        {activeTab === 'inbox' && (
          <InboxTabContent
            tracks={tracks}
            unplayedSorted={unplayedSorted}
            playedSorted={playedSorted}
            initialLoading={initialLoading}
            isDragOver={isDragOver}
            isFollowing={isFollowing}
            playlistId={playlistId}
            currentUserId={currentUserId}
            spotifyPlaylistId={spotifyPlaylistId}
            playingTrackId={playingTrackId}
            onReaction={handleReaction}
            onPlayTrack={handlePlayTrack}
          />
        )}

        {activeTab === 'liked' && (
          <LikedTracksView
            playlistId={playlistId}
            likedTracks={likedTracks}
            likedPlaylistId={likedPlaylistId}
            onPlaylistCreated={(id) => setLikedPlaylistId(id)}
            playingTrackId={playingTrackId}
            onPlay={handlePlayTrack}
          />
        )}

        {activeTab === 'outcasts' && (
          <OutcastTracksView
            outcastTracks={outcastTracks}
            playingTrackId={playingTrackId}
            onPlay={handlePlayTrack}
          />
        )}
      </div>

      {/* Share sheet (host only) */}
      {isOwner && (
        <ShareSheet
          isOpen={showShare}
          onClose={() => setShowShare(false)}
          circleInviteCode={circleInviteCode}
          circleName={circleName}
          circleId={circleId}
        />
      )}

      {/* Edit details modal */}
      {isOwner && (
        <EditDetailsModal
          open={showEditDetails}
          onOpenChange={setShowEditDetails}
          playlistId={playlistId}
          name={currentName}
          description={currentDescription}
          imageUrl={currentImageUrl}
          onSaved={(data) => {
            setCurrentName(data.name);
            setCurrentDescription(data.description);
            setCurrentImageUrl(data.imageUrl);
          }}
        />
      )}
    </main>
  );
}

// -- Helper functions extracted to reduce cognitive complexity --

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
