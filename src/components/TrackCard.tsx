'use client';

import { useState } from 'react';
import Image from 'next/image';
import { MessageCircleHeart, Music, Play } from 'lucide-react';
import { formatDuration, NowPlayingBars, REACTION_EMOJI } from '@/components/UnplayedTrackRow';
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from '@/components/ui/tooltip';
import type { ActiveListener } from '@/components/NowPlayingIndicator';

interface TrackCardProps {
  track: {
    id: string;
    spotifyTrackId: string;
    trackName: string;
    artistName: string;
    albumName: string | null;
    albumImageUrl: string | null;
    durationMs: number | null;
    addedBy: {
      id: string;
      displayName: string;
      avatarUrl: string | null;
    };
    addedAt: string;
    progress: Array<{
      id: string;
      displayName: string;
      avatarUrl: string | null;
      hasListened: boolean;
      listenedAt: string | null;
      listenCount: number;
    }>;
    listenedCount: number;
    totalRequired: number;
    reactions: Array<{
      userId: string;
      displayName: string;
      avatarUrl: string | null;
      reaction: string;
      isAuto: boolean;
      createdAt: string;
    }>;
  };
  activeListeners?: ActiveListener[];
  playlistId: string;
  currentUserId: string;
  spotifyTrackUri: string;
  spotifyPlaylistUri: string;
  /** Whether this track is currently playing on the user's Spotify (from player polling) */
  isCurrentlyPlaying?: boolean;
  /** Play handler — called when album art is tapped */
  onPlay?: () => void;
}

function AlbumArtButton({
  albumImageUrl,
  trackName,
  isPlaying,
  onPlay,
}: {
  albumImageUrl: string | null;
  trackName: string;
  isPlaying: boolean;
  onPlay?: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const [imgError, setImgError] = useState(false);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onPlay}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onPlay?.();
      }}
      className="relative w-10 h-10 rounded-lg shrink-0 overflow-hidden cursor-pointer"
      data-play-button
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {albumImageUrl && !imgError ? (
        <Image
          src={albumImageUrl}
          alt={trackName}
          fill
          className="rounded-lg object-cover"
          onError={() => setImgError(true)}
        />
      ) : (
        <div className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center">
          <Music className="w-4 h-4 text-white/30" />
        </div>
      )}

      {hovered && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/60 rounded-lg">
          <Play className="w-4 h-4 text-white fill-white" />
        </div>
      )}

      {!hovered && isPlaying && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/40 rounded-lg">
          <NowPlayingBars />
        </div>
      )}
    </div>
  );
}

function ContributorAvatar({ addedBy }: { addedBy: TrackCardProps['track']['addedBy'] }) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center justify-center">
            {addedBy.avatarUrl ? (
              <div className="relative w-5 h-5 rounded-full overflow-hidden">
                <Image
                  src={addedBy.avatarUrl}
                  alt={addedBy.displayName}
                  fill
                  className="object-cover"
                />
              </div>
            ) : (
              <div className="w-5 h-5 rounded-full bg-neutral-600 flex items-center justify-center">
                <span className="text-[9px] font-bold text-white">
                  {addedBy.displayName.charAt(0).toUpperCase()}
                </span>
              </div>
            )}
          </div>
        </TooltipTrigger>
        <TooltipContent side="top">Added by {addedBy.displayName}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

function ReactionPillsOrProgress({
  reactionGroups,
  totalRequired,
  listenedCount,
  isComplete,
}: {
  reactionGroups: Record<string, number>;
  totalRequired: number;
  listenedCount: number;
  isComplete: boolean;
}) {
  const entries = Object.entries(reactionGroups);
  const percentage = totalRequired > 0 ? (listenedCount / totalRequired) * 100 : 0;

  if (entries.length > 0) {
    return (
      <>
        {entries.slice(0, 2).map(([reaction, count]) => (
          <span
            key={reaction}
            className="flex items-center gap-0.5 text-[11px] px-1.5 py-0.5 rounded-full bg-white/6 text-text-secondary"
          >
            {REACTION_EMOJI[reaction] ?? reaction}
            {count > 1 && <span className="text-text-tertiary ml-0.5">{count}</span>}
          </span>
        ))}
      </>
    );
  }

  if (totalRequired > 0) {
    return (
      <div className="relative w-6 h-6 shrink-0">
        <svg className="w-6 h-6 -rotate-90" viewBox="0 0 24 24">
          <circle
            cx="12"
            cy="12"
            r="9"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="text-white/10"
          />
          <circle
            cx="12"
            cy="12"
            r="9"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeDasharray={`${2 * Math.PI * 9}`}
            strokeDashoffset={`${2 * Math.PI * 9 * (1 - percentage / 100)}`}
            strokeLinecap="round"
            className={isComplete ? 'text-accent-lime' : 'text-brand/60'}
            style={{ transition: 'stroke-dashoffset 0.5s ease-out' }}
          />
        </svg>
        <span
          className={`absolute inset-0 flex items-center justify-center text-[8px] font-semibold ${isComplete ? 'text-accent-lime' : 'text-text-tertiary'}`}
        >
          {isComplete ? '\u2713' : `${listenedCount}/${totalRequired}`}
        </span>
      </div>
    );
  }

  return null;
}

export default function TrackCard({
  track,
  activeListeners = [],
  currentUserId,
  isCurrentlyPlaying = false,
  onPlay,
}: TrackCardProps) {
  const isComplete = track.listenedCount >= track.totalRequired && track.totalRequired > 0;

  const isOwnTrack = track.addedBy.id === currentUserId;
  const hasReacted = track.reactions.some((r) => r.userId === currentUserId);
  const isPendingReaction = !isOwnTrack && !hasReacted && !isComplete;
  const isPlaying = isCurrentlyPlaying || activeListeners.length > 0;

  // Group reactions for pill display (matching UnplayedTrackRow style)
  const reactionGroups = track.reactions.reduce<Record<string, number>>((acc, r) => {
    const key = r.reaction;
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  return (
    <div
      className={`relative grid items-center gap-3 py-2 px-3 rounded-xl hover:bg-white/4 transition-colors cursor-pointer group ${isComplete ? 'opacity-50' : ''}`}
      style={{
        gridTemplateColumns: '40px minmax(0, 2fr) minmax(0, 1fr) 20px auto auto',
      }}
    >
      {/* Album art with play overlay + NowPlayingBars */}
      <AlbumArtButton
        albumImageUrl={track.albumImageUrl}
        trackName={track.trackName}
        isPlaying={isPlaying}
        onPlay={onPlay}
      />

      {/* Track name + artist */}
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <p
            className={`text-sm font-semibold truncate leading-tight ${isPlaying ? 'text-brand' : 'text-text-primary'}`}
          >
            {track.trackName}
          </p>
          {isPendingReaction && (
            <MessageCircleHeart
              className="w-4 h-4 shrink-0 text-accent-lime pending-reaction-pulse cursor-pointer"
              data-reaction-trigger
              data-tooltip="Tap to react"
            />
          )}
        </div>
        <p className="text-xs text-text-secondary truncate leading-tight mt-0.5">
          <a
            href={`https://open.spotify.com/search/${encodeURIComponent(track.artistName)}/artists`}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:underline hover:text-text-primary transition-colors"
            onClick={(e) => e.stopPropagation()}
          >
            {track.artistName}
          </a>
        </p>
      </div>

      {/* Album name */}
      {track.albumName ? (
        <a
          href={`https://open.spotify.com/search/${encodeURIComponent(track.albumName)}/albums`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-text-tertiary truncate hover:underline hover:text-text-secondary transition-colors"
          onClick={(e) => e.stopPropagation()}
        >
          {track.albumName}
        </a>
      ) : (
        <span className="text-xs text-text-tertiary truncate" />
      )}

      {/* Contributor avatar */}
      <ContributorAvatar addedBy={track.addedBy} />

      {/* Reaction pills + progress */}
      <div className="flex items-center gap-1.5 justify-end">
        <ReactionPillsOrProgress
          reactionGroups={reactionGroups}
          totalRequired={track.totalRequired}
          listenedCount={track.listenedCount}
          isComplete={isComplete}
        />
      </div>

      {/* Duration */}
      <span className="w-10 text-xs text-text-tertiary tabular-nums text-right">
        {formatDuration(track.durationMs)}
      </span>
    </div>
  );
}
