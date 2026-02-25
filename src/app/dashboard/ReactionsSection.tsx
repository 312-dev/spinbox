'use client';

import Link from 'next/link';
import Image from 'next/image';
import { m } from 'motion/react';
import { springs } from '@/lib/motion';

interface ReactionRecap {
  reactorName: string;
  reactorAvatar: string | null;
  reaction: string;
  trackName: string;
  albumImageUrl: string | null;
  playlistId: string;
  createdAt: string;
}

interface ReactionsSectionProps {
  reactionRecap: ReactionRecap[];
}

/** Maps reaction keys to their emoji, background color, and border color. */
const REACTION_MAP: Record<string, { emoji: string; bg: string; border: string }> = {
  fire: { emoji: '\u{1F525}', bg: 'rgba(251,146,60,0.1)', border: 'rgba(251,146,60,0.15)' },
  heart: {
    emoji: '\u{2764}\u{FE0F}',
    bg: 'rgba(217,70,239,0.1)',
    border: 'rgba(217,70,239,0.15)',
  },
  thumbs_up: { emoji: '\u{1F44D}', bg: 'rgba(196,244,65,0.08)', border: 'rgba(196,244,65,0.12)' },
  thumbs_down: {
    emoji: '\u{1F44E}',
    bg: 'rgba(255,255,255,0.04)',
    border: 'rgba(255,255,255,0.08)',
  },
};

const DEFAULT_ACCENT = {
  emoji: '',
  bg: 'rgba(255,255,255,0.04)',
  border: 'rgba(255,255,255,0.08)',
};

export default function ReactionsSection({ reactionRecap }: ReactionsSectionProps) {
  if (reactionRecap.length === 0) return null;

  return (
    <m.section
      className="relative z-1 pt-2 pb-6"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...springs.gentle, delay: 0.15 }}
    >
      <div className="px-5 mb-3">
        <h3 className="text-lg font-bold text-text-primary">Hits Different</h3>
        <p className="text-xs text-text-tertiary mt-0.5">People are feeling your picks rn</p>
      </div>
      <div className="flex gap-3 overflow-x-auto scrollbar-none px-4">
        {reactionRecap.map((recap, i) => {
          const accent = REACTION_MAP[recap.reaction] ?? {
            ...DEFAULT_ACCENT,
            emoji: recap.reaction,
          };
          return (
            <Link
              key={i}
              href={recap.playlistId ? `/playlist/${recap.playlistId}` : '#'}
              className="shrink-0 rounded-2xl p-3.5 flex items-center gap-3 min-w-52 max-w-64 border"
              style={{ background: accent.bg, borderColor: accent.border }}
            >
              <div className="relative shrink-0">
                {recap.albumImageUrl ? (
                  <Image
                    src={recap.albumImageUrl}
                    alt=""
                    width={48}
                    height={48}
                    className="w-12 h-12 rounded-lg shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-lg bg-overlay-hover shrink-0" />
                )}
                <span className="absolute -bottom-1.5 -right-1.5 text-xl leading-none drop-shadow-lg">
                  {accent.emoji}
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-text-primary truncate">
                  {recap.reactorName}
                </p>
                <p className="text-xs text-text-tertiary truncate mt-0.5">{recap.trackName}</p>
              </div>
            </Link>
          );
        })}
      </div>
    </m.section>
  );
}
