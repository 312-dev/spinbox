'use client';

import Image from 'next/image';
import Link from 'next/link';
import { motion, AnimatePresence } from 'motion/react';
import { springs, STAGGER_DELAY } from '@/lib/motion';
import { ThumbsUpIcon, ThumbsDownIcon, HourglassIcon, ArrowRightIcon } from '@phosphor-icons/react';
import type { PendingTrackReview } from './types';

interface InReviewTabContentProps {
  pendingTracks: PendingTrackReview[];
  loading: boolean;
  currentUserId: string;
  circleMemberCount: number;
}

function timeRemaining(deadlineAt: string | null): string {
  if (!deadlineAt) return '';
  const ms = new Date(deadlineAt).getTime() - Date.now();
  if (ms <= 0) return 'expired';
  const days = Math.floor(ms / 86_400_000);
  const hours = Math.floor((ms % 86_400_000) / 3_600_000);
  if (days > 0) return `${days}d left`;
  if (hours > 0) return `${hours}h left`;
  return 'ending soon';
}

function LoadingSkeleton() {
  return (
    <div className="space-y-2 loading-delayed px-4 mt-4">
      {[...Array(3)].map((_, i) => (
        <div key={i} className="rounded-xl py-2 px-3 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg skeleton shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-4 skeleton w-3/5" />
            <div className="h-3 skeleton w-2/5" />
          </div>
          <div className="w-12 h-6 skeleton rounded-full" />
        </div>
      ))}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="text-center py-14 px-5 text-text-tertiary">
      <HourglassIcon className="w-8 h-8 mx-auto mb-3 opacity-30" />
      <p className="text-base">Nothing in review.</p>
      <p className="text-sm mt-1 opacity-70">Submitted tracks appear here while the crew votes.</p>
    </div>
  );
}

function AlbumArt({ url, albumName }: { url: string | null; albumName: string | null }) {
  if (url) {
    return (
      <Image
        src={url}
        alt={albumName ?? ''}
        width={40}
        height={40}
        className="w-full h-full object-cover"
      />
    );
  }
  return (
    <div className="w-full h-full flex items-center justify-center">
      <HourglassIcon className="w-4 h-4 text-text-muted" />
    </div>
  );
}

function SubmitterAvatar({ track }: { track: PendingTrackReview }) {
  return (
    <div className="flex items-center gap-1 mt-1">
      {track.submittedBy.avatarUrl ? (
        <Image
          src={track.submittedBy.avatarUrl}
          alt={track.submittedBy.displayName}
          width={12}
          height={12}
          className="w-3 h-3 rounded-full object-cover"
        />
      ) : (
        <div className="w-3 h-3 rounded-full bg-overlay-hover shrink-0" />
      )}
      <span className="text-[10px] text-text-tertiary truncate">
        {track.isSubmitter ? 'you' : track.submittedBy.displayName}
      </span>
    </div>
  );
}

function VoteBadge({ track }: { track: PendingTrackReview }) {
  if (track.isSubmitter) {
    return (
      <span className="text-[10px] px-2 py-0.5 rounded-full bg-overlay-subtle text-text-tertiary">
        you
      </span>
    );
  }
  if (track.hasVoted) {
    const isUp = track.userVote === 'thumbs_up';
    return (
      <span
        className={`text-[10px] px-2 py-0.5 rounded-full ${
          isUp ? 'bg-accent-green/15 text-accent-green' : 'bg-red-500/15 text-red-400'
        }`}
      >
        {isUp ? '👍' : '👎'}
      </span>
    );
  }
  // Needs vote (not submitter, hasn't voted)
  return (
    <Link
      href="/spinbox"
      className="flex items-center gap-0.5 text-[10px] text-brand hover:text-brand-hover transition-colors"
    >
      Vote
      <ArrowRightIcon className="w-3 h-3" />
    </Link>
  );
}

function VoteTally({ track, votesNeeded }: { track: PendingTrackReview; votesNeeded: number }) {
  return (
    <div className="flex items-center gap-1">
      <ThumbsUpIcon
        className={`w-3.5 h-3.5 ${track.voteTally.thumbsUp > 0 ? 'text-accent-green' : 'text-text-muted'}`}
        weight={track.voteTally.thumbsUp > 0 ? 'fill' : 'regular'}
      />
      <span className="text-[11px] text-text-secondary">
        {track.voteTally.thumbsUp}/{votesNeeded}
      </span>
      {track.voteTally.thumbsDown > 0 && (
        <ThumbsDownIcon className="w-3.5 h-3.5 text-red-400 ml-1" weight="fill" />
      )}
    </div>
  );
}

export default function InReviewTabContent({
  pendingTracks,
  loading,
  currentUserId: _currentUserId,
  circleMemberCount,
}: InReviewTabContentProps) {
  if (loading) return <LoadingSkeleton />;
  if (pendingTracks.length === 0) return <EmptyState />;

  // Votes needed = all non-submitter members
  const votesNeeded = Math.max(circleMemberCount - 1, 1);

  return (
    <div className="px-4 mt-4 pb-28 space-y-2">
      <AnimatePresence mode="popLayout">
        {pendingTracks.map((track, index) => {
          const deadline = timeRemaining(track.votingDeadlineAt);

          return (
            <motion.div
              key={track.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ ...springs.gentle, delay: Math.min(index, 10) * STAGGER_DELAY }}
              className="flex items-center gap-3 py-2 px-3 rounded-xl bg-overlay-subtle hover:bg-overlay-subtle transition-colors"
            >
              {/* Album art */}
              <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 bg-overlay-hover">
                <AlbumArt url={track.albumImageUrl} albumName={track.albumName} />
              </div>

              {/* Track info */}
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-medium text-foreground truncate">
                  {track.trackName}
                </p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <p className="text-[11px] text-text-secondary truncate">{track.artistName}</p>
                  {deadline && (
                    <>
                      <span className="text-text-muted text-[10px]">·</span>
                      <span className="text-[10px] text-text-tertiary shrink-0">{deadline}</span>
                    </>
                  )}
                </div>
                <SubmitterAvatar track={track} />
              </div>

              {/* Vote tally + action */}
              <div className="flex items-center gap-2 shrink-0">
                <VoteTally track={track} votesNeeded={votesNeeded} />
                <VoteBadge track={track} />
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
