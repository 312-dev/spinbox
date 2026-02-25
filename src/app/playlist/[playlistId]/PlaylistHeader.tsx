'use client';

import Link from 'next/link';
import Image from 'next/image';
import { CrownIcon, ArrowsClockwiseIcon, UserPlusIcon } from '@phosphor-icons/react';
import type { TrackData, PlaylistMember } from './types';

interface PlaylistHeaderProps {
  playlistId: string;
  currentName: string;
  currentDescription: string | null;
  currentImageUrl: string | null;
  currentVibeName: string | null;
  isOwner: boolean;
  ownerId: string;
  members: PlaylistMember[];
  tracks: TrackData[];
  syncing: boolean;
  onSync: () => void;
  onShowShare: () => void;
  onShowEditDetails: () => void;
  onBack: () => void;
}

function AlbumArt({
  imageUrl,
  name,
  isOwner,
  onEdit,
}: {
  imageUrl: string | null;
  name: string;
  isOwner: boolean;
  onEdit: () => void;
}) {
  const artContent = imageUrl ? (
    <Image src={imageUrl} alt={name} fill className="object-cover" />
  ) : (
    <div className="w-full h-full flex items-center justify-center bg-linear-to-br from-brand/20 to-white/5">
      <svg className="w-10 h-10 text-brand/40" fill="currentColor" viewBox="0 0 24 24">
        <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55C7.79 13 6 14.79 6 17s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z" />
      </svg>
    </div>
  );

  if (isOwner) {
    return (
      <button
        type="button"
        onClick={onEdit}
        className="shrink-0 w-40 h-40 rounded-xl overflow-hidden cursor-pointer bg-transparent border-none p-0 hover:opacity-90 transition-opacity relative"
        style={{ boxShadow: '0 8px 32px rgba(0,0,0,0.5)' }}
        aria-label="Edit playlist details"
      >
        {artContent}
      </button>
    );
  }

  return (
    <div
      className="shrink-0 w-40 h-40 rounded-xl overflow-hidden relative"
      style={{ boxShadow: '0 8px 32px rgba(0,0,0,0.5)' }}
    >
      {artContent}
    </div>
  );
}

function MemberAvatarStack({ members, ownerId }: { members: PlaylistMember[]; ownerId: string }) {
  return (
    <div className="avatar-stack flex">
      {members.slice(0, 4).map((m) => (
        <div
          key={m.id}
          className="relative"
          data-tooltip={m.id === ownerId ? `${m.displayName} (owner)` : m.displayName}
        >
          {m.avatarUrl ? (
            <Image
              src={m.avatarUrl}
              alt={m.displayName}
              width={24}
              height={24}
              className="w-6 h-6 rounded-full"
            />
          ) : (
            <div className="w-6 h-6 rounded-full bg-overlay-hover flex items-center justify-center text-xs text-text-secondary">
              {m.displayName[0]}
            </div>
          )}
          {m.id === ownerId && (
            <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-yellow-400 ring-[1.5px] ring-background flex items-center justify-center">
              <CrownIcon weight="fill" className="w-1.5 h-1.5 text-black" />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export default function PlaylistHeader({
  playlistId,
  currentName,
  currentDescription,
  currentImageUrl,
  currentVibeName,
  isOwner,
  ownerId,
  members,
  tracks,
  syncing,
  onSync,
  onShowShare,
  onShowEditDetails,
  onBack,
}: PlaylistHeaderProps) {
  return (
    <div className="px-5 pt-4 pb-6 relative z-10">
      {/* Top bar: back + settings */}
      <div className="flex items-center justify-between mb-4">
        <button
          onClick={onBack}
          className="text-text-secondary hover:text-text-primary transition-colors"
          aria-label="Go back"
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
        <Link
          href={`/playlist/${playlistId}/settings`}
          className="text-text-secondary hover:text-text-primary transition-colors"
          aria-label="Settings"
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        </Link>
      </div>

      {/* Spotify-style side-by-side header */}
      <div className="flex items-end gap-5">
        <AlbumArt
          imageUrl={currentImageUrl}
          name={currentName}
          isOwner={isOwner}
          onEdit={onShowEditDetails}
        />

        {/* Right column: label, title, description, avatars */}
        <div className="flex-1 min-w-0 flex flex-col justify-end">
          <p className="font-mono text-[10px] tracking-[0.10em] uppercase text-text-tertiary mb-1">
            Playlist
          </p>
          <h1 className="text-2xl font-bold font-display text-text-primary leading-tight">
            {currentName}
          </h1>

          {currentDescription && (
            <p className="text-sm text-text-secondary mt-2 leading-relaxed line-clamp-2">
              {currentDescription}
            </p>
          )}
          {currentVibeName && tracks.length > 3 && (
            <p className="text-sm text-brand italic mt-1">{currentVibeName}</p>
          )}

          {/* Member avatars + stats */}
          <div className="flex items-center gap-2 mt-2.5">
            <MemberAvatarStack members={members} ownerId={ownerId} />
            <span className="font-mono text-xs text-text-tertiary">
              {members.length} member{members.length !== 1 ? 's' : ''} &middot; {tracks.length}{' '}
              track{tracks.length !== 1 ? 's' : ''}
            </span>
          </div>
        </div>
      </div>

      {/* Action icon buttons */}
      <div className="flex items-center gap-5 mt-5">
        <button
          onClick={onSync}
          disabled={syncing}
          className="flex flex-col items-center gap-1.5 disabled:opacity-40 group"
          aria-label="Sync from Spotify"
        >
          <div className="w-10 h-10 rounded-full bg-[var(--c-surface)] ring-1 ring-[var(--c-border)] flex items-center justify-center group-hover:bg-overlay-hover transition-colors">
            <ArrowsClockwiseIcon
              className={`w-4 h-4 text-text-secondary ${syncing ? 'animate-spin' : ''}`}
            />
          </div>
          <span className="font-mono text-[10px] tracking-[0.06em] uppercase text-text-tertiary">
            Sync
          </span>
        </button>
        {isOwner && (
          <button
            onClick={onShowShare}
            className="flex flex-col items-center gap-1.5 group"
            aria-label="Invite members"
          >
            <div className="w-10 h-10 rounded-full bg-[var(--c-surface)] ring-1 ring-[var(--c-border)] flex items-center justify-center group-hover:bg-overlay-hover transition-colors">
              <UserPlusIcon className="w-4 h-4 text-text-secondary" />
            </div>
            <span className="font-mono text-[10px] tracking-[0.06em] uppercase text-text-tertiary">
              Invite
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
