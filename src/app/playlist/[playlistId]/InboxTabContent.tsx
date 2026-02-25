'use client';

import { motion, AnimatePresence } from 'motion/react';
import { springs } from '@/lib/motion';
import TrackCard from '@/components/TrackCard';
import SwipeableTrackCard from '@/components/SwipeableTrackCard';
import TrackSearch from '@/components/TrackSearch';
import type { TrackData } from './types';

interface InboxTabContentProps {
  tracks: TrackData[];
  unplayedSorted: TrackData[];
  playedSorted: TrackData[];
  initialLoading: boolean;
  isDragOver: boolean;
  isFollowing: boolean | null;
  playlistId: string;
  currentUserId: string;
  spotifyPlaylistId: string;
  playingTrackId: string | null;
  onReaction: (spotifyTrackId: string, reaction: string) => void;
  onPlayTrack: (spotifyTrackUri: string, spotifyTrackId: string) => void;
}

function LoadingSkeleton() {
  return (
    <div className="space-y-2 loading-delayed">
      {[...Array(3)].map((_, i) => (
        <div key={i} className="rounded-xl py-2 px-3 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg skeleton shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-4 skeleton w-3/5" />
            <div className="h-3 skeleton w-2/5" />
          </div>
        </div>
      ))}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="text-center py-12 text-text-tertiary">
      <p className="text-base">No tracks yet. Add songs from Spotify to get started.</p>
    </div>
  );
}

function TrackItem({
  track,
  currentUserId,
  playlistId,
  spotifyPlaylistId,
  playingTrackId,
  isFollowing,
  disabled,
  onReaction,
  onPlayTrack,
}: {
  track: TrackData;
  currentUserId: string;
  playlistId: string;
  spotifyPlaylistId: string;
  playingTrackId: string | null;
  isFollowing: boolean | null;
  disabled: boolean;
  onReaction: (spotifyTrackId: string, reaction: string) => void;
  onPlayTrack: (spotifyTrackUri: string, spotifyTrackId: string) => void;
}) {
  return (
    <motion.div
      key={track.id}
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={springs.gentle}
    >
      <SwipeableTrackCard
        onSwipeRight={() => onReaction(track.spotifyTrackId, 'thumbs_up')}
        onSwipeLeft={() => onReaction(track.spotifyTrackId, 'thumbs_down')}
        onReaction={(reaction) => onReaction(track.spotifyTrackId, reaction)}
        onSingleTap={() => onPlayTrack(track.spotifyTrackUri, track.spotifyTrackId)}
        disabled={disabled || isFollowing === false}
        currentReaction={track.reactions.find((r) => r.userId === currentUserId)?.reaction ?? null}
      >
        <TrackCard
          track={track}
          activeListeners={track.activeListeners}
          playlistId={playlistId}
          currentUserId={currentUserId}
          spotifyTrackUri={track.spotifyTrackUri}
          spotifyPlaylistUri={`spotify:playlist:${spotifyPlaylistId}`}
          isCurrentlyPlaying={playingTrackId === track.spotifyTrackId}
          onPlay={() => onPlayTrack(track.spotifyTrackUri, track.spotifyTrackId)}
        />
      </SwipeableTrackCard>
    </motion.div>
  );
}

export default function InboxTabContent({
  tracks,
  unplayedSorted,
  playedSorted,
  initialLoading,
  isDragOver,
  isFollowing,
  playlistId,
  currentUserId,
  spotifyPlaylistId,
  playingTrackId,
  onReaction,
  onPlayTrack,
}: InboxTabContentProps) {
  return (
    <>
      {/* Drag & drop hint */}
      {isDragOver && isFollowing !== false && (
        <div className="mx-5 mt-4 border-2 border-dashed border-brand rounded-xl p-8 text-center bg-brand/5">
          <p className="text-brand font-medium">Drop a Spotify track link here</p>
        </div>
      )}

      {/* Track search */}
      {isFollowing !== false && (
        <div className="px-5 mt-4 mb-4 relative z-10">
          <TrackSearch spotifyPlaylistId={spotifyPlaylistId} />
        </div>
      )}

      {/* Track list: unplayed first, then played/self-added */}
      <div className="px-4 space-y-2 pb-24">
        {initialLoading ? (
          <LoadingSkeleton />
        ) : tracks.length === 0 ? (
          <EmptyState />
        ) : (
          <AnimatePresence mode="popLayout">
            {/* Unplayed tracks (added by others, not yet listened) */}
            {unplayedSorted.map((track) => (
              <TrackItem
                key={track.id}
                track={track}
                currentUserId={currentUserId}
                playlistId={playlistId}
                spotifyPlaylistId={spotifyPlaylistId}
                playingTrackId={playingTrackId}
                isFollowing={isFollowing}
                disabled={false}
                onReaction={onReaction}
                onPlayTrack={onPlayTrack}
              />
            ))}

            {/* Divider between unplayed and played/self-added */}
            {unplayedSorted.length > 0 && playedSorted.length > 0 && (
              <motion.div
                key="played-divider"
                layout
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex items-center gap-3 py-1"
              >
                <div className="flex-1 h-px bg-overlay-hover" />
                <span className="text-xs text-text-tertiary shrink-0">already heard</span>
                <div className="flex-1 h-px bg-overlay-hover" />
              </motion.div>
            )}

            {/* Played / self-added tracks (muted) */}
            {playedSorted.length > 0 && (
              <motion.div key="played-section" layout className="opacity-45">
                <div className="space-y-2">
                  {playedSorted.map((track) => (
                    <TrackItem
                      key={track.id}
                      track={track}
                      currentUserId={currentUserId}
                      playlistId={playlistId}
                      spotifyPlaylistId={spotifyPlaylistId}
                      playingTrackId={playingTrackId}
                      isFollowing={isFollowing}
                      disabled={track.addedBy.id === currentUserId}
                      onReaction={onReaction}
                      onPlayTrack={onPlayTrack}
                    />
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </div>
    </>
  );
}
