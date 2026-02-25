'use client';

import { m } from 'motion/react';
import { springs, STAGGER_DELAY } from '@/lib/motion';
import type { ChartAlbum } from '@/lib/charts';
import AlbumMosaic from './AlbumMosaic';
import SpotifyIcon from './SpotifyIcon';
import FilmGrain from '@/components/FilmGrain';

interface HeroSectionProps {
  albums: ChartAlbum[];
  onGetStarted: () => void;
  onSignIn: () => void;
}

export default function HeroSection({ albums, onGetStarted, onSignIn }: HeroSectionProps) {
  const stagger = (i: number) => ({
    initial: { opacity: 0, y: 18 },
    animate: { opacity: 1, y: 0 },
    transition: { ...springs.gentle, delay: 0.1 + i * STAGGER_DELAY * 3 },
  });

  return (
    <section
      className="relative flex-1 overflow-clip pt-20 md:pt-0"
      style={{
        background:
          'linear-gradient(180deg, color-mix(in srgb, var(--c-primary) 12%, var(--c-surface-raised)) 0%, var(--c-surface-raised) 80%)',
      }}
    >
      <FilmGrain />
      <div className="mx-auto flex h-full w-full max-w-[1100px] flex-col items-center gap-7 px-5 py-8 md:flex-row md:items-center md:gap-10 md:px-12 md:py-16">
        {/* Left column — text content */}
        <div className="relative z-10 flex flex-1 flex-col items-center text-center md:items-start md:text-left">
          {/* Eyebrow */}
          <m.p
            {...stagger(0)}
            className="font-mono text-xs uppercase"
            style={{
              letterSpacing: '.12em',
              color: 'var(--c-text-subtle)',
            }}
          >
            Collaborative Playlists
          </m.p>

          {/* Headline — oversized retro music magazine style */}
          <m.h1 {...stagger(1)} className="mt-4">
            <span
              className="font-display block text-foreground"
              style={{
                fontSize: 'clamp(64px, 8vw, 110px)',
                fontWeight: 800,
                letterSpacing: '-.05em',
                lineHeight: 0.95,
              }}
            >
              share the
            </span>
            <span
              className="font-display text-outline block"
              style={{
                fontSize: 'clamp(64px, 8vw, 110px)',
                fontWeight: 800,
                letterSpacing: '-.05em',
                lineHeight: 0.95,
              }}
            >
              aux.
            </span>
          </m.h1>

          {/* Body copy */}
          <m.p
            {...stagger(2)}
            className="font-display mt-4 max-w-[340px] text-[17px] font-normal"
            style={{
              lineHeight: 1.65,
              color: 'var(--c-text-muted)',
            }}
          >
            Drop tracks, let your crew vote, and only the heat survives. Your friends are the
            algorithm.
          </m.p>

          {/* Buttons */}
          <m.div {...stagger(3)} className="mt-5 flex items-center gap-2.5">
            {/* Primary CTA */}
            <button
              onClick={onGetStarted}
              className="btn-3d font-display inline-flex items-center gap-2 rounded-lg text-base font-[800] text-text-on-accent"
              style={
                {
                  background: 'var(--c-primary)',
                  padding: '12px 26px',
                  '--btn-3d-shadow': '#1e3a52',
                } as React.CSSProperties
              }
            >
              <SpotifyIcon className="h-4 w-4" />
              get started
            </button>

            {/* Ghost / Sign in */}
            <button
              onClick={onSignIn}
              className="btn-3d font-display rounded-lg text-base font-semibold"
              style={
                {
                  background: 'var(--c-surface-raised)',
                  border: '1px solid var(--c-border)',
                  color: 'var(--c-text-muted)',
                  padding: '12px 26px',
                  '--btn-3d-shadow': 'var(--shadow-heavy)',
                } as React.CSSProperties
              }
              onMouseEnter={(e) => {
                e.currentTarget.style.color = 'var(--c-text)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = 'var(--c-text-muted)';
              }}
            >
              sign in
            </button>
          </m.div>
        </div>
      </div>

      {/* Album mosaic — fills section height, bleeds past right edge */}
      <div className="pointer-events-none absolute inset-y-0 -right-16 hidden md:block md:left-[55%] lg:left-[50%]">
        <AlbumMosaic albums={albums} />
      </div>
    </section>
  );
}
