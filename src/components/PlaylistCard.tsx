'use client';

import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'motion/react';
import { springs } from '@/lib/motion';
import { useCardTint } from '@/hooks/useAlbumColors';
import { cn } from '@/lib/utils';

function timeAgo(dateStr: string): string {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diff = now - then;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(days / 365)}y ago`;
}

function MusicIcon({ className }: { className?: string }) {
  return (
    <svg className={cn('w-8 h-8 text-brand/50', className)} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6ZM10 19a2 2 0 1 1 0-4 2 2 0 0 1 0 4Z" />
    </svg>
  );
}

export interface PlaylistData {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  vibeName: string | null;
  memberCount: number;
  activeTrackCount: number;
  totalTrackCount: number;
  likedTrackCount: number;
  unplayedCount: number;
  lastUpdatedAt: string | null;
  createdAt?: string;
  creatorName?: string | null;
  isMember?: boolean;
  members: Array<{
    id: string;
    displayName: string;
    avatarUrl: string | null;
  }>;
}

interface PlaylistCardProps {
  playlist: PlaylistData;
  variant?: 'list' | 'carousel' | 'grid';
  onJoin?: (playlistId: string) => void;
  joiningId?: string | null;
}

// ─── Shared tile inner ────────────────────────────────────────────────────────
// Used by both CarouselCard and GridCard. Controls avatar + text sizing.
function PlaylistTileInner({
  playlist,
  avatarSize,
  onJoin,
  joiningId,
}: {
  playlist: PlaylistData;
  avatarSize: 'sm' | 'md';
  onJoin?: (id: string) => void;
  joiningId?: string | null;
}) {
  const tint = useCardTint(playlist.imageUrl);
  const creatorName = playlist.creatorName ?? playlist.members[0]?.displayName;
  const isJoining = joiningId === playlist.id;

  const av =
    avatarSize === 'sm'
      ? { size: 'w-5 h-5', text: 'text-[8px]', ring: 'ring-[1.5px]', gap: '-space-x-1.5' }
      : { size: 'w-6 h-6', text: 'text-[10px]', ring: 'ring-[1.5px]', gap: '-space-x-1.5' };

  return (
    <>
      {/* Square thumbnail */}
      <div className="relative">
        <div className="aspect-square rounded-lg overflow-hidden relative">
          {playlist.imageUrl ? (
            <Image src={playlist.imageUrl} alt={playlist.name} fill className="object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-linear-to-br from-brand/20 to-brand/5">
              <MusicIcon />
            </div>
          )}

          {/* Color tint */}
          {tint.background && (
            <div
              className="absolute inset-0 pointer-events-none opacity-20"
              style={{ background: tint.background }}
            />
          )}

          {/* Gradient scrim + member avatars — bottom-right */}
          {playlist.members.length > 0 && (
            <>
              <div className="absolute bottom-0 inset-x-0 h-10 bg-linear-to-t from-black/65 to-transparent pointer-events-none" />
              <div className={cn('absolute bottom-1.5 right-1.5 flex', av.gap)}>
                {playlist.members.slice(0, 3).map((member) =>
                  member.avatarUrl ? (
                    <Image
                      key={member.id}
                      src={member.avatarUrl}
                      alt={member.displayName}
                      width={avatarSize === 'sm' ? 20 : 24}
                      height={avatarSize === 'sm' ? 20 : 24}
                      className={cn(
                        av.size,
                        av.ring,
                        'rounded-full object-cover ring-black/70 shadow-sm'
                      )}
                    />
                  ) : (
                    <div
                      key={member.id}
                      className={cn(
                        av.size,
                        av.ring,
                        av.text,
                        'rounded-full bg-black/70 flex items-center justify-center font-semibold text-white ring-black/60'
                      )}
                    >
                      {member.displayName[0]}
                    </div>
                  )
                )}
                {playlist.memberCount > 3 && (
                  <div
                    className={cn(
                      av.size,
                      av.ring,
                      av.text,
                      'rounded-full bg-black/70 flex items-center justify-center font-semibold text-white/70 ring-black/60'
                    )}
                  >
                    +{playlist.memberCount - 3}
                  </div>
                )}
              </div>
            </>
          )}

          {/* Join button for non-members */}
          {playlist.isMember === false && onJoin && (
            <div className="absolute bottom-1.5 right-1.5">
              <button
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onJoin(playlist.id);
                }}
                disabled={isJoining}
                className="btn-pill btn-pill-primary text-[10px] px-2.5 py-1 disabled:opacity-50 shadow-lg"
              >
                {isJoining ? (
                  <svg className="w-3 h-3 animate-spin" viewBox="0 0 24 24" fill="none">
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="3"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                    />
                  </svg>
                ) : (
                  'Join'
                )}
              </button>
            </div>
          )}
        </div>

        {/* Unplayed badge — hovering over top-right corner */}
        {playlist.isMember !== false && playlist.unplayedCount > 0 && (
          <span
            className="absolute -top-1 -right-1 min-w-4 h-4 px-1 flex items-center justify-center rounded-full bg-accent-lime text-[10px] font-bold text-black leading-none"
            style={{ boxShadow: '0 0 8px rgba(196, 244, 65, 0.4)' }}
          >
            {playlist.unplayedCount}
          </span>
        )}
      </div>

      {/* Text below image */}
      <div className="pt-2 pb-1">
        <p className="text-sm font-semibold text-text-primary truncate leading-tight">
          {playlist.name}
        </p>
        {creatorName && (
          <p className="text-xs text-text-secondary truncate mt-0.5 leading-snug">{creatorName}</p>
        )}
        <p className="text-xs text-text-tertiary truncate mt-0.5 leading-snug">
          {playlist.activeTrackCount} track{playlist.activeTrackCount === 1 ? '' : 's'}
        </p>
      </div>
    </>
  );
}

// ─── Carousel card (home page horizontal scroll — slightly smaller) ────────────
function CarouselCard({ playlist }: { playlist: PlaylistData }) {
  const inner = (
    <div className="w-44 shrink-0 snap-start rounded-2xl p-2 transition-colors duration-150 hover:bg-white/6 cursor-pointer">
      <PlaylistTileInner playlist={playlist} avatarSize="sm" />
    </div>
  );

  if (playlist.isMember === false) return inner;

  return (
    <motion.div whileTap={{ scale: 0.97 }} transition={springs.snappy}>
      <Link href={`/playlist/${playlist.id}`}>{inner}</Link>
    </motion.div>
  );
}

// ─── Grid card (swaplists page 2-col grid) ────────────────────────────────────
function GridCard({
  playlist,
  onJoin,
  joiningId,
}: {
  playlist: PlaylistData;
  onJoin?: (id: string) => void;
  joiningId?: string | null;
}) {
  const inner = (
    <div className="rounded-2xl p-2 transition-colors duration-150 hover:bg-white/6 cursor-pointer">
      <PlaylistTileInner
        playlist={playlist}
        avatarSize="md"
        onJoin={onJoin}
        joiningId={joiningId}
      />
    </div>
  );

  if (playlist.isMember === false) return inner;

  return (
    <motion.div whileTap={{ scale: 0.97 }} transition={springs.snappy}>
      <Link href={`/playlist/${playlist.id}`}>{inner}</Link>
    </motion.div>
  );
}

// ─── List card (swaplists page list view) ────────────────────────────────────
function CardContent({
  playlist,
  tint,
}: {
  playlist: PlaylistCardProps['playlist'];
  tint: ReturnType<typeof useCardTint>;
}) {
  return (
    <>
      {tint.background && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: tint.background }}
        />
      )}
      <div className="flex items-center gap-3.5 relative">
        <div className="relative w-16 h-16 shrink-0">
          <div className="w-16 h-16 rounded-xl overflow-hidden relative">
            {playlist.imageUrl ? (
              <Image src={playlist.imageUrl} alt={playlist.name} fill className="object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-linear-to-br from-brand/20 to-brand/5">
                <MusicIcon className="w-6 h-6" />
              </div>
            )}
            {playlist.members.length > 0 && (
              <div className="absolute bottom-0 inset-x-0 h-8 bg-linear-to-t from-black/70 to-transparent pointer-events-none" />
            )}
            {playlist.members.length > 0 && (
              <div className="absolute bottom-1 right-1 flex -space-x-1.5">
                {playlist.members.slice(0, 2).map((member) =>
                  member.avatarUrl ? (
                    <Image
                      key={member.id}
                      src={member.avatarUrl}
                      alt={member.displayName}
                      width={20}
                      height={20}
                      className="w-5 h-5 rounded-full object-cover ring-[1.5px] ring-black/60 shadow-sm"
                    />
                  ) : (
                    <div
                      key={member.id}
                      className="w-5 h-5 rounded-full bg-black/70 flex items-center justify-center text-[8px] font-semibold text-white ring-[1.5px] ring-black/60"
                    >
                      {member.displayName[0]}
                    </div>
                  )
                )}
                {playlist.memberCount > 2 && (
                  <div className="w-5 h-5 rounded-full bg-black/70 flex items-center justify-center text-[8px] font-semibold text-white/80 ring-[1.5px] ring-black/60">
                    +{playlist.memberCount - 2}
                  </div>
                )}
              </div>
            )}
          </div>
          {playlist.isMember !== false && playlist.unplayedCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-4.5 h-4.5 px-1 flex items-center justify-center rounded-full bg-accent-lime text-[10px] font-bold text-black leading-none">
              {playlist.unplayedCount}
            </span>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold truncate text-text-primary leading-tight">
            {playlist.name}
          </p>

          {playlist.vibeName && playlist.activeTrackCount > 3 && (
            <p
              className="text-xs italic truncate mt-0.5"
              style={tint.vibeColor ? { color: tint.vibeColor } : undefined}
            >
              {playlist.vibeName}
            </p>
          )}

          <p className="text-xs text-text-tertiary mt-0.5 truncate">
            {playlist.activeTrackCount} track{playlist.activeTrackCount === 1 ? '' : 's'}
            {playlist.isMember !== false && playlist.unplayedCount > 0 && (
              <span className="text-accent-lime font-medium">
                {' '}
                &middot; {playlist.unplayedCount} unheard
              </span>
            )}
            {playlist.lastUpdatedAt && <span> &middot; {timeAgo(playlist.lastUpdatedAt)}</span>}
          </p>
        </div>
      </div>
    </>
  );
}

// ─── Default export ────────────────────────────────────────────────────────────
export default function PlaylistCard({
  playlist,
  variant = 'list',
  onJoin,
  joiningId,
}: PlaylistCardProps) {
  const tint = useCardTint(playlist.imageUrl);
  const isJoining = joiningId === playlist.id;

  if (variant === 'carousel') {
    return <CarouselCard playlist={playlist} />;
  }

  if (variant === 'grid') {
    return <GridCard playlist={playlist} onJoin={onJoin} joiningId={joiningId} />;
  }

  // List variant — non-member
  if (playlist.isMember === false) {
    return (
      <motion.div whileTap={{ scale: 0.98 }} transition={springs.snappy}>
        <div className="glass rounded-2xl p-3.5 block overflow-hidden relative opacity-75">
          <CardContent playlist={playlist} tint={tint} />
          <div className="absolute right-3.5 top-1/2 -translate-y-1/2">
            <button
              onClick={() => onJoin?.(playlist.id)}
              disabled={isJoining}
              className="btn-pill btn-pill-primary text-xs px-3.5 py-1.5 disabled:opacity-50"
            >
              {isJoining ? (
                <svg className="w-3.5 h-3.5 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="3"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                  />
                </svg>
              ) : (
                'Join'
              )}
            </button>
          </div>
        </div>
      </motion.div>
    );
  }

  // List variant — member
  return (
    <motion.div whileTap={{ scale: 0.98 }} transition={springs.snappy}>
      <Link
        href={`/playlist/${playlist.id}`}
        className="glass rounded-2xl p-3.5 block active:bg-white/6 transition-colors overflow-hidden relative"
      >
        <CardContent playlist={playlist} tint={tint} />
        <div className="absolute right-3.5 top-1/2 -translate-y-1/2">
          <svg
            className="w-4 h-4 text-text-tertiary shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m9 18 6-6-6-6" />
          </svg>
        </div>
      </Link>
    </motion.div>
  );
}
