'use client';

import { useState, useEffect } from 'react';
import { REACTION_EMOJI } from '@/lib/activity-utils';
import { TrackListRow, TrackListRowContainer } from '@/components/ui/track-list-row';

// ---------------------------------------------------------------------------
// Type
// ---------------------------------------------------------------------------

export interface UnplayedTrack {
  id: string;
  spotifyTrackUri: string;
  spotifyTrackId: string;
  trackName: string;
  artistName: string;
  albumImageUrl: string | null;
  durationMs: number | null;
  addedAt: string;
  playlistId: string;
  playlistName: string;
  albumName: string | null;
  addedByName: string;
  addedByAvatarUrl: string | null;
  reactions: Array<{ reaction: string; count: number }>;
}

// ---------------------------------------------------------------------------
// Dominant color extraction from album art
// ---------------------------------------------------------------------------

const colorCache = new Map<string, [number, number, number] | null>();

function useDominantColor(imageUrl: string | null): [number, number, number] | null {
  const [color, setColor] = useState<[number, number, number] | null>(
    imageUrl ? (colorCache.get(imageUrl) ?? null) : null
  );

  useEffect(() => {
    if (!imageUrl) return;

    // Already initialized from cache in useState — skip
    if (colorCache.has(imageUrl)) return;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = imageUrl;

    let cancelled = false;

    img.onload = () => {
      if (cancelled) return;
      try {
        const canvas = document.createElement('canvas');
        // Sample at tiny size for performance
        const size = 8;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size).data;

        // Average all pixels, skipping very dark/desaturated ones
        let r = 0,
          g = 0,
          b = 0,
          count = 0;
        for (let i = 0; i < data.length; i += 4) {
          const pr = data[i] ?? 0,
            pg = data[i + 1] ?? 0,
            pb = data[i + 2] ?? 0;
          // Skip near-black pixels
          if (pr + pg + pb < 30) continue;
          r += pr;
          g += pg;
          b += pb;
          count++;
        }

        if (count === 0) {
          colorCache.set(imageUrl, null);
          return;
        }

        const result: [number, number, number] = [
          Math.round(r / count),
          Math.round(g / count),
          Math.round(b / count),
        ];
        colorCache.set(imageUrl, result);
        setColor(result);
      } catch {
        // Canvas tainted by CORS — ignore
        colorCache.set(imageUrl, null);
      }
    };

    img.onerror = () => {
      colorCache.set(imageUrl, null);
    };

    return () => {
      cancelled = true;
    };
  }, [imageUrl]);

  return color;
}

// ---------------------------------------------------------------------------
// UnplayedTrackRow
// ---------------------------------------------------------------------------

export interface UnplayedTrackRowProps {
  track: UnplayedTrack;
  isPlaying: boolean;
  /** Index in the list — used to stagger idle pulse animation */
  index?: number;
  /** Whether any track has started playing (disables the idle pulse) */
  hasPlaybackStarted?: boolean;
  onPlay: (track: UnplayedTrack) => void;
}

export function UnplayedTrackRow({
  track,
  isPlaying,
  index = 0,
  hasPlaybackStarted = false,
  onPlay,
}: UnplayedTrackRowProps) {
  const [hovered, setHovered] = useState(false);
  const dominantColor = useDominantColor(track.albumImageUrl);

  // Subtle solid tint from dominant album color
  const rowBg = dominantColor
    ? `rgba(${dominantColor[0]},${dominantColor[1]},${dominantColor[2]},0.08)`
    : undefined;

  // Staggered scale thump: 3.5s cycle, each row offset by 0.2s
  const thumpStyle: React.CSSProperties = hasPlaybackStarted
    ? {}
    : { animation: 'unplayed-thump 3.5s ease-in-out infinite', animationDelay: `${index * 0.2}s` };

  return (
    <TrackListRowContainer
      className="relative"
      role="button"
      tabIndex={0}
      style={{
        backgroundColor: rowBg,
        ...thumpStyle,
      }}
      onClick={() => onPlay(track)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onPlay(track);
        }
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <TrackListRow
        trackName={track.trackName}
        artistName={track.artistName}
        albumName={track.albumName}
        albumImageUrl={track.albumImageUrl}
        durationMs={track.durationMs}
        isPlaying={isPlaying}
        isHovered={hovered}
        contributorName={track.addedByName}
        contributorAvatarUrl={track.addedByAvatarUrl}
        rightContent={
          track.reactions.length > 0 ? (
            track.reactions.slice(0, 2).map(({ reaction, count }) => (
              <span
                key={reaction}
                className="flex items-center gap-0.5 text-[11px] px-1.5 py-0.5 rounded-full bg-overlay-subtle text-text-secondary"
              >
                {REACTION_EMOJI[reaction] ?? reaction}
                {count > 1 && <span className="text-text-tertiary ml-0.5">{count}</span>}
              </span>
            ))
          ) : (
            <a
              href={`/playlist/${track.playlistId}`}
              className="text-xs px-2 py-0.5 rounded-full bg-overlay-subtle text-text-tertiary truncate max-w-20 hover:bg-overlay-hover hover:text-text-secondary transition-colors"
              onClick={(e) => e.stopPropagation()}
            >
              {track.playlistName}
            </a>
          )
        }
      />
    </TrackListRowContainer>
  );
}

// Re-export shared utilities for backward compatibility
export { formatDuration, NowPlayingBars } from '@/components/ui/track-list-row';
export { REACTION_EMOJI } from '@/lib/activity-utils';
