'use client';

import { useState, useCallback } from 'react';
import { m, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import {
  TrayIcon,
  PlaylistIcon,
  MusicNoteIcon,
  ThumbsUpIcon,
  ThumbsDownIcon,
  CheckCircleIcon,
} from '@phosphor-icons/react';
import SwipeableTrackCard from '@/components/SwipeableTrackCard';
import { springs, STAGGER_DELAY } from '@/lib/motion';

interface PendingTrackItem {
  id: string;
  spotifyTrackId: string;
  spotifyTrackUri: string;
  trackName: string;
  artistName: string;
  albumName: string | null;
  albumImageUrl: string | null;
  durationMs: number | null;
  submittedBy: { id: string; displayName: string; avatarUrl: string | null } | null;
  submittedAt: string | null;
  votingDeadlineAt: string | null;
  playlist: { id: string; name: string } | null;
  circleId: string;
  userVote: string | null;
  voteTally: { thumbsUp: number; thumbsDown: number; total: number };
  hasVoted: boolean;
}

interface SpinboxClientProps {
  initialTracks: PendingTrackItem[];
  userId: string;
}

function timeRemaining(deadlineIso: string): string {
  const ms = new Date(deadlineIso).getTime() - Date.now();
  if (ms <= 0) return 'Expired';
  const days = Math.floor(ms / (1000 * 60 * 60 * 24));
  if (days > 0) return `${days}d left`;
  const hours = Math.floor(ms / (1000 * 60 * 60));
  if (hours > 0) return `${hours}h left`;
  return '<1h left';
}

function TrackCardContent({ track }: { track: PendingTrackItem }) {
  return (
    <div className="flex items-center gap-3 p-4">
      {/* Album art */}
      <div className="relative shrink-0 w-16 h-16 rounded-xl overflow-hidden bg-(--c-surface)">
        {track.albumImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={track.albumImageUrl}
            alt={track.albumName ?? track.trackName}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <MusicNoteIcon className="w-7 h-7 text-text-tertiary" />
          </div>
        )}
      </div>

      {/* Track info */}
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-text-primary truncate leading-tight">{track.trackName}</p>
        <p className="text-sm text-text-secondary truncate">{track.artistName}</p>

        {/* Submitter */}
        {track.submittedBy && (
          <div className="flex items-center gap-1.5 mt-1.5">
            {track.submittedBy.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={track.submittedBy.avatarUrl}
                alt=""
                className="w-4 h-4 rounded-full object-cover ring-1 ring-(--c-border)"
              />
            ) : (
              <div className="w-4 h-4 rounded-full bg-(--c-surface) flex items-center justify-center text-[9px] font-bold text-text-tertiary">
                {track.submittedBy.displayName[0]?.toUpperCase()}
              </div>
            )}
            <span className="text-xs text-text-tertiary truncate">
              {track.submittedBy.displayName}
            </span>
          </div>
        )}

        {/* Pills row */}
        <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
          {track.playlist && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-(--c-surface) text-[11px] font-mono text-text-tertiary border border-(--c-border)">
              <PlaylistIcon className="w-3 h-3 shrink-0" />
              <span className="truncate max-w-[100px]">{track.playlist.name}</span>
            </span>
          )}
          {track.votingDeadlineAt && (
            <span className="text-[11px] font-mono text-text-tertiary">
              {timeRemaining(track.votingDeadlineAt)}
            </span>
          )}
        </div>
      </div>

      {/* Vote hint icons */}
      <div className="shrink-0 flex flex-col items-center gap-1 text-text-tertiary/40">
        <ThumbsUpIcon className="w-4 h-4" />
        <ThumbsDownIcon className="w-4 h-4" />
      </div>
    </div>
  );
}

function VotedTrackRow({ track }: { track: PendingTrackItem }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3 opacity-50">
      <div className="w-10 h-10 rounded-lg overflow-hidden bg-(--c-surface) shrink-0">
        {track.albumImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={track.albumImageUrl} alt="" className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <MusicNoteIcon className="w-4 h-4 text-text-tertiary" />
          </div>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm text-text-secondary truncate">{track.trackName}</p>
        <p className="text-xs text-text-tertiary truncate">{track.artistName}</p>
      </div>
      <div className="shrink-0">
        {track.userVote === 'thumbs_up' ? (
          <span className="inline-flex items-center gap-1 text-xs text-accent-green">
            <ThumbsUpIcon className="w-3.5 h-3.5" />
            approved
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs text-text-tertiary">
            <ThumbsDownIcon className="w-3.5 h-3.5" />
            passed
          </span>
        )}
      </div>
    </div>
  );
}

export default function SpinboxClient({ initialTracks, userId: _userId }: SpinboxClientProps) {
  const [tracks, setTracks] = useState<PendingTrackItem[]>(initialTracks);
  const [voting, setVoting] = useState<Set<string>>(new Set());

  const pendingTracks = tracks.filter((t) => !t.hasVoted);
  const votedTracks = tracks.filter((t) => t.hasVoted);

  const castVote = useCallback(
    async (trackId: string, vote: 'thumbs_up' | 'thumbs_down') => {
      if (voting.has(trackId)) return;
      setVoting((v) => new Set(v).add(trackId));

      try {
        const res = await fetch(`/api/spinbox/${trackId}/vote`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ vote }),
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error((data as { error?: string }).error ?? 'Failed to cast vote');
        }

        // Mark as voted and move to voted section
        setTracks((prev) =>
          prev.map((t) => (t.id === trackId ? { ...t, hasVoted: true, userVote: vote } : t))
        );
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Failed to cast vote');
      } finally {
        setVoting((v) => {
          const next = new Set(v);
          next.delete(trackId);
          return next;
        });
      }
    },
    [voting]
  );

  return (
    <div className="min-h-screen pb-24 pt-4 px-4 max-w-2xl mx-auto">
      {/* Header */}
      <m.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={springs.gentle}
        className="mb-6"
      >
        <div className="flex items-center gap-2 mb-1">
          <TrayIcon className="w-6 h-6 text-brand" weight="duotone" />
          <h1 className="text-2xl font-bold text-text-primary">Spinbox</h1>
        </div>
        <p className="text-sm text-text-secondary">
          {pendingTracks.length === 0
            ? 'All caught up'
            : `${pendingTracks.length} track${pendingTracks.length !== 1 ? 's' : ''} waiting for your vote`}
        </p>
      </m.div>

      {/* Pending tracks */}
      <AnimatePresence mode="popLayout">
        {pendingTracks.length === 0 && votedTracks.length === 0 ? (
          /* Empty state */
          <m.div
            key="empty"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ ...springs.gentle, delay: 0.1 }}
            className="flex flex-col items-center justify-center py-24 text-center"
          >
            <div className="w-20 h-20 rounded-full bg-(--c-surface) border border-(--c-border) flex items-center justify-center mb-5">
              <TrayIcon className="w-9 h-9 text-text-tertiary" weight="duotone" />
            </div>
            <p className="text-lg font-semibold text-text-secondary mb-2">Your inbox is empty</p>
            <p className="text-sm text-text-tertiary max-w-xs leading-relaxed">
              Tracks submitted by your circle members will appear here for you to vote on.
            </p>
          </m.div>
        ) : (
          <>
            {pendingTracks.length > 0 && (
              <div className="space-y-3">
                {pendingTracks.map((track, i) => (
                  <m.div
                    key={track.id}
                    layout
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -80, scale: 0.95 }}
                    transition={{ ...springs.snappy, delay: i * STAGGER_DELAY }}
                  >
                    <SwipeableTrackCard
                      onSwipeRight={() => castVote(track.id, 'thumbs_up')}
                      onSwipeLeft={() => castVote(track.id, 'thumbs_down')}
                      disabled={voting.has(track.id)}
                    >
                      <div className="surface-card rounded-2xl overflow-hidden">
                        <TrackCardContent track={track} />
                        {/* Swipe hint */}
                        <div className="flex justify-between px-4 pb-3 text-[11px] text-text-tertiary/50">
                          <span className="flex items-center gap-1">
                            <ThumbsDownIcon className="w-3 h-3" /> swipe left to pass
                          </span>
                          <span className="flex items-center gap-1">
                            swipe right to approve <ThumbsUpIcon className="w-3 h-3" />
                          </span>
                        </div>
                      </div>
                    </SwipeableTrackCard>
                  </m.div>
                ))}
              </div>
            )}

            {/* Voted section */}
            {votedTracks.length > 0 && (
              <m.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ ...springs.gentle, delay: 0.2 }}
                className="mt-8"
              >
                <div className="flex items-center gap-2 mb-3">
                  <CheckCircleIcon className="w-4 h-4 text-text-tertiary" />
                  <span className="text-[10px] font-mono font-medium uppercase tracking-[0.08em] text-text-tertiary">
                    Voted
                  </span>
                </div>
                <div className="surface-card rounded-2xl overflow-hidden divide-y divide-(--c-border)">
                  {votedTracks.map((track) => (
                    <VotedTrackRow key={track.id} track={track} />
                  ))}
                </div>
              </m.div>
            )}
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
