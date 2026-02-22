'use client';

import { useState, useEffect } from 'react';
import NextImage from 'next/image';
import { Play, Music } from 'lucide-react';
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from '@/components/ui/tooltip';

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
// Helpers
// ---------------------------------------------------------------------------

export const REACTION_EMOJI: Record<string, string> = {
  thumbs_up: '👍',
  thumbs_down: '👎',
  fire: '🔥',
  heart: '❤️',
};

export function formatDuration(ms: number | null): string {
  if (ms === null) return '—';
  const minutes = Math.floor(ms / 60000);
  const seconds = String(Math.floor((ms % 60000) / 1000)).padStart(2, '0');
  return `${minutes}:${seconds}`;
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
// NowPlayingBars
// ---------------------------------------------------------------------------

export function NowPlayingBars() {
  return (
    <>
      <style>{`
        @keyframes nowPlaying {
          0%, 100% { transform: scaleY(0.4); }
          50%       { transform: scaleY(1); }
        }
      `}</style>
      <span className="flex items-end gap-0.5 h-4 w-4">
        {(
          [
            [0, 60],
            [0.2, 100],
            [0.4, 40],
          ] as const
        ).map(([delay, height]) => (
          <span
            key={delay}
            className="w-0.75 rounded-sm bg-brand"
            style={{
              height: `${height}%`,
              animation: 'nowPlaying 1.2s ease-in-out infinite',
              animationDelay: `${delay}s`,
              transformOrigin: 'bottom',
            }}
          />
        ))}
      </span>
    </>
  );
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
  const [imgError, setImgError] = useState(false);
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
    <div
      role="button"
      tabIndex={0}
      className="relative grid items-center gap-3 py-2 px-3 rounded-xl hover:bg-white/4 transition-colors cursor-pointer group"
      style={{
        gridTemplateColumns: '40px minmax(0, 2fr) minmax(0, 1fr) 20px auto auto',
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
      {/* Album art */}
      <div className="relative w-10 h-10">
        {track.albumImageUrl && !imgError ? (
          <NextImage
            src={track.albumImageUrl}
            alt={track.trackName}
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

      {/* Track name + artist */}
      <div className="min-w-0">
        <p
          className={`text-sm font-semibold truncate leading-tight ${isPlaying ? 'text-brand' : 'text-text-primary'}`}
        >
          {track.trackName}
        </p>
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
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-center">
              {track.addedByAvatarUrl ? (
                <div className="relative w-5 h-5 rounded-full overflow-hidden">
                  <NextImage
                    src={track.addedByAvatarUrl}
                    alt={track.addedByName}
                    fill
                    className="object-cover"
                  />
                </div>
              ) : track.addedByName ? (
                <div className="w-5 h-5 rounded-full bg-neutral-600 flex items-center justify-center">
                  <span className="text-[9px] font-bold text-white">
                    {track.addedByName.charAt(0).toUpperCase()}
                  </span>
                </div>
              ) : null}
            </div>
          </TooltipTrigger>
          {track.addedByName && (
            <TooltipContent side="top">Added by {track.addedByName}</TooltipContent>
          )}
        </Tooltip>
      </TooltipProvider>

      {/* Reactions or swaplist pill */}
      <div className="flex items-center gap-1.5 justify-end">
        {track.reactions.length > 0 ? (
          track.reactions.slice(0, 2).map(({ reaction, count }) => (
            <span
              key={reaction}
              className="flex items-center gap-0.5 text-[11px] px-1.5 py-0.5 rounded-full bg-white/6 text-text-secondary"
            >
              {REACTION_EMOJI[reaction] ?? reaction}
              {count > 1 && <span className="text-text-tertiary ml-0.5">{count}</span>}
            </span>
          ))
        ) : (
          <a
            href={`/playlist/${track.playlistId}`}
            className="text-xs px-2 py-0.5 rounded-full bg-white/6 text-text-tertiary truncate max-w-20 hover:bg-white/12 hover:text-text-secondary transition-colors"
            onClick={(e) => e.stopPropagation()}
          >
            {track.playlistName}
          </a>
        )}
      </div>

      {/* Duration */}
      <span className="w-10 text-xs text-text-tertiary tabular-nums text-right">
        {formatDuration(track.durationMs)}
      </span>
    </div>
  );
}
