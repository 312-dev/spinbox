'use client';

import Image from 'next/image';
import { m } from 'motion/react';
import { springs } from '@/lib/motion';
import { VinylRecordIcon, MusicNoteIcon } from '@phosphor-icons/react';

interface ProfileHeroProps {
  user: {
    displayName: string;
    avatarUrl: string | null;
  };
  stats: {
    jamCount: number;
    trackCount: number;
  };
}

export default function ProfileHero({ user, stats }: ProfileHeroProps) {
  return (
    <div className="relative z-1 px-5 pt-8 pb-7 flex flex-col items-center text-center">
      {/* Avatar with gradient ring */}
      <m.div
        className="relative z-10"
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ ...springs.gentle, delay: 0.05 }}
      >
        <div
          className="absolute -inset-[3px] rounded-full bg-gradient-to-br from-brand via-quaternary to-brand opacity-80"
          style={{
            backgroundSize: '200% 200%',
            animation: 'aurora-drift 12s ease-in-out infinite',
          }}
        />
        {user.avatarUrl ? (
          <Image
            src={user.avatarUrl}
            alt={user.displayName}
            width={80}
            height={80}
            className="relative w-20 h-20 rounded-full ring-2 ring-background object-cover"
          />
        ) : (
          <div className="relative w-20 h-20 rounded-full ring-2 ring-background bg-surface flex items-center justify-center text-2xl font-bold text-text-secondary">
            {user.displayName[0]}
          </div>
        )}
      </m.div>

      {/* Display name */}
      <m.h1
        className="relative z-10 mt-3.5 text-2xl font-display font-semibold text-text-primary"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...springs.gentle, delay: 0.1 }}
      >
        {user.displayName}
      </m.h1>

      {/* Stats row */}
      <m.div
        className="relative z-10 flex items-center gap-5 mt-3.5"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...springs.gentle, delay: 0.15 }}
      >
        <div className="flex flex-col items-center gap-0.5">
          <div className="flex items-center gap-1.5 text-brand">
            <VinylRecordIcon className="w-3.5 h-3.5" />
            <span className="text-xl font-display font-extrabold tabular-nums">
              {stats.jamCount}
            </span>
          </div>
          <span className="font-mono text-[10px] tracking-[0.10em] uppercase text-text-tertiary">
            Playlists
          </span>
        </div>

        <div className="w-px h-8 bg-gradient-to-b from-transparent via-[var(--c-border)] to-transparent" />

        <div className="flex flex-col items-center gap-0.5">
          <div className="flex items-center gap-1.5 text-accent-green">
            <MusicNoteIcon className="w-3.5 h-3.5" />
            <span className="text-xl font-display font-extrabold tabular-nums">
              {stats.trackCount}
            </span>
          </div>
          <span className="font-mono text-[10px] tracking-[0.10em] uppercase text-text-tertiary">
            Tracks Added
          </span>
        </div>
      </m.div>
    </div>
  );
}
