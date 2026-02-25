'use client';

import { ChatCircleIcon } from '@phosphor-icons/react';
import { REACTION_EMOJI } from '@/lib/activity-utils';
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from '@/components/ui/tooltip';
import { UserAvatar } from '@/components/ui/user-avatar';
import {
  TrackListRow,
  TrackListRowContainer,
  formatDuration,
} from '@/components/ui/track-list-row';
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

function ContributorAvatar({ addedBy }: { addedBy: TrackCardProps['track']['addedBy'] }) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center justify-center">
            <UserAvatar
              src={addedBy.avatarUrl}
              name={addedBy.displayName}
              size={20}
              className={addedBy.avatarUrl ? '' : 'bg-neutral-600 text-[9px] font-bold text-white'}
            />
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
            className="flex items-center gap-0.5 text-[11px] px-1.5 py-0.5 rounded-full bg-overlay-subtle text-text-secondary"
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
            className="text-border"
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
    <TrackListRowContainer className={`relative ${isComplete ? 'opacity-50' : ''}`}>
      <TrackListRow
        trackName={track.trackName}
        artistName={track.artistName}
        albumName={track.albumName}
        albumImageUrl={track.albumImageUrl}
        durationMs={track.durationMs}
        isPlaying={isPlaying}
        selfManagedAlbumHover
        onPlayClick={onPlay}
        contributorContent={<ContributorAvatar addedBy={track.addedBy} />}
        trackNameExtra={
          isPendingReaction ? (
            <ChatCircleIcon
              className="w-4 h-4 shrink-0 text-accent-lime pending-reaction-pulse cursor-pointer"
              data-reaction-trigger
              data-tooltip="Tap to react"
            />
          ) : undefined
        }
        rightContent={
          <ReactionPillsOrProgress
            reactionGroups={reactionGroups}
            totalRequired={track.totalRequired}
            listenedCount={track.listenedCount}
            isComplete={isComplete}
          />
        }
      />
    </TrackListRowContainer>
  );
}

// Re-export formatDuration for any remaining consumers
export { formatDuration };
