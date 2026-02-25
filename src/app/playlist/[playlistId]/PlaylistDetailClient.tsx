'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAlbumColors } from '@/hooks/useAlbumColors';
import ShareSheet from '@/components/ShareSheet';
import EditDetailsModal from '@/components/EditDetailsModal';
import PlaylistTabs from '@/components/PlaylistTabs';
import LikedTracksView from '@/components/LikedTracksView';
import OutcastTracksView from '@/components/OutcastTracksView';
import ReauthOverlay from '@/components/ReauthOverlay';
import type { PlaylistDetailClientProps, PendingTrackReview } from './types';
import PlaylistHeader from './PlaylistHeader';
import InReviewTabContent from './InReviewTabContent';
import FollowGateBanner from './FollowGateBanner';
import { useCurrentTrack } from './use-current-track';
import { usePlaylistActions } from './use-playlist-actions';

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
  const [activeTab, setActiveTab] = useState<'liked' | 'review' | 'outcasts'>('liked');

  // Player polling
  const { playingTrackId, setPlayingTrackId } = useCurrentTrack();

  // Playlist data, actions, and UI state
  const {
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
    needsReauth,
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
    syncing,
    syncFromSpotify,
    handlePlayTrack,
    handleFollow,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    dropRef,
  } = usePlaylistActions({
    playlistId,
    currentUserId,
    spotifyPlaylistId,
    isOwner,
    circleMemberCount,
    playlistName,
    playlistDescription,
    playlistImageUrl,
    vibeName,
    playingTrackId,
    setPlayingTrackId,
  });

  // Pending tracks for the "In Review" tab
  const [pendingTracks, setPendingTracks] = useState<PendingTrackReview[]>([]);
  const [pendingLoading, setPendingLoading] = useState(true);

  useEffect(() => {
    let stale = false;
    async function fetchPending() {
      try {
        const res = await fetch(`/api/playlists/${playlistId}/pending`, { cache: 'no-store' });
        if (res.ok && !stale) {
          const data = await res.json();
          setPendingTracks(data.pendingTracks ?? []);
        }
      } catch {
        // silently ignore
      } finally {
        if (!stale) setPendingLoading(false);
      }
    }
    fetchPending();
    return () => {
      stale = true;
    };
  }, [playlistId]);

  const albumColors = useAlbumColors(currentImageUrl);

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
      <div className="mt-4 rounded-t-3xl bg-[var(--c-surface)]/60 pt-4 flex-1">
        <PlaylistTabs
          activeTab={activeTab}
          onTabChange={setActiveTab}
          reviewCount={pendingTracks.length}
          likedCount={likedTracks.length}
          outcastCount={outcastTracks.length}
        />

        <FollowGateBanner
          isFollowing={isFollowing}
          followLoading={followLoading}
          onFollow={handleFollow}
        />

        {activeTab === 'review' && (
          <InReviewTabContent
            pendingTracks={pendingTracks}
            loading={pendingLoading}
            currentUserId={currentUserId}
            circleMemberCount={circleMemberCount}
          />
        )}

        {activeTab === 'liked' && (
          <LikedTracksView
            playlistId={playlistId}
            likedTracks={likedTracks}
            likedPlaylistId={likedPlaylistId}
            likedSyncMode={likedSyncMode}
            likedPlaylistName={likedPlaylistName}
            onSyncConfigured={(config) => {
              setLikedPlaylistId(config.spotifyPlaylistId);
              setLikedSyncMode(config.mode);
              if (config.playlistName) setLikedPlaylistName(config.playlistName);
            }}
            onSyncDisconnected={() => {
              setLikedPlaylistId(null);
              setLikedSyncMode(null);
              setLikedPlaylistName(null);
            }}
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
