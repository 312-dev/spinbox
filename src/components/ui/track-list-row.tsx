'use client';

import { useState, type ReactNode } from 'react';
import Image from 'next/image';
import { MusicNoteIcon, PlayIcon } from '@phosphor-icons/react';
import { cn } from '@/lib/utils';
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from '@/components/ui/tooltip';

// ---------------------------------------------------------------------------
// formatDuration — consolidated from UnplayedTrackRow
// ---------------------------------------------------------------------------

export function formatDuration(ms: number | null): string {
  if (ms === null) return '\u2014';
  const minutes = Math.floor(ms / 60000);
  const seconds = String(Math.floor((ms % 60000) / 1000)).padStart(2, '0');
  return `${minutes}:${seconds}`;
}

// ---------------------------------------------------------------------------
// NowPlayingBars — relocated from UnplayedTrackRow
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
// AlbumArt sub-component
// ---------------------------------------------------------------------------

function AlbumArtCell({
  albumImageUrl,
  trackName,
  isPlaying,
  isHovered: externalHovered,
  selfManagedHover,
  onPlayClick,
  grayscale,
  albumImageClassName,
}: {
  albumImageUrl: string | null;
  trackName: string;
  isPlaying: boolean;
  isHovered: boolean;
  /** When true, the album art cell manages its own hover state (for standalone play buttons) */
  selfManagedHover?: boolean;
  /** Click handler for when selfManagedHover is true */
  onPlayClick?: () => void;
  grayscale?: boolean;
  albumImageClassName?: string;
}) {
  const [imgError, setImgError] = useState(false);
  const [internalHovered, setInternalHovered] = useState(false);
  const isHovered = selfManagedHover ? internalHovered : externalHovered;

  const grayscaleClasses = grayscale ? 'grayscale opacity-60' : '';

  const interactiveProps = selfManagedHover
    ? {
        role: 'button' as const,
        tabIndex: 0,
        'data-play-button': true,
        onClick: onPlayClick,
        onKeyDown: (e: React.KeyboardEvent) => {
          if (e.key === 'Enter' || e.key === ' ') onPlayClick?.();
        },
        onMouseEnter: () => setInternalHovered(true),
        onMouseLeave: () => setInternalHovered(false),
      }
    : {};

  return (
    <div
      className={cn(
        'relative w-10 h-10',
        selfManagedHover && 'rounded-lg shrink-0 overflow-hidden cursor-pointer'
      )}
      {...interactiveProps}
    >
      {albumImageUrl && !imgError ? (
        <Image
          src={albumImageUrl}
          alt={trackName}
          fill
          className={cn('rounded-lg object-cover', grayscaleClasses, albumImageClassName)}
          onError={() => setImgError(true)}
        />
      ) : (
        <div
          className={cn(
            'w-10 h-10 rounded-lg bg-overlay-hover flex items-center justify-center',
            grayscaleClasses
          )}
        >
          <MusicNoteIcon className="w-4 h-4 text-text-muted" />
        </div>
      )}

      {isHovered && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/60 rounded-lg">
          <PlayIcon weight="fill" className="w-4 h-4 text-white" />
        </div>
      )}

      {!isHovered && isPlaying && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/40 rounded-lg">
          <NowPlayingBars />
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// ContributorAvatar sub-component
// ---------------------------------------------------------------------------

function ContributorAvatarCell({
  displayName,
  avatarUrl,
}: {
  displayName: string;
  avatarUrl: string | null;
}) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center justify-center">
            {avatarUrl ? (
              <div className="relative w-5 h-5 rounded-full overflow-hidden">
                <Image src={avatarUrl} alt={displayName} fill className="object-cover" />
              </div>
            ) : displayName ? (
              <div className="w-5 h-5 rounded-full bg-neutral-600 flex items-center justify-center">
                <span className="text-[9px] font-bold text-white">
                  {displayName.charAt(0).toUpperCase()}
                </span>
              </div>
            ) : null}
          </div>
        </TooltipTrigger>
        {displayName && <TooltipContent side="top">Added by {displayName}</TooltipContent>}
      </Tooltip>
    </TooltipProvider>
  );
}

// ---------------------------------------------------------------------------
// TrackListRow
// ---------------------------------------------------------------------------

export interface TrackListRowProps {
  /** Track name */
  trackName: string;
  /** Artist name */
  artistName: string;
  /** Album name (nullable) */
  albumName: string | null;
  /** Album art URL (nullable) */
  albumImageUrl: string | null;
  /** Duration in ms (nullable) */
  durationMs: number | null;

  /** Whether this track is currently playing */
  isPlaying?: boolean;
  /** Whether this row is currently hovered (caller-managed state for rows inside motion.div) */
  isHovered?: boolean;

  /** Apply grayscale filter to album art */
  grayscale?: boolean;
  /** Extra className applied to the album art Image element */
  albumImageClassName?: string;
  /** When true, the album art cell manages its own hover for play overlay (e.g. TrackCard) */
  selfManagedAlbumHover?: boolean;
  /** Click handler for play button on album art (used with selfManagedAlbumHover) */
  onPlayClick?: () => void;

  /** Contributor display name for the avatar column */
  contributorName?: string;
  /** Contributor avatar URL for the avatar column */
  contributorAvatarUrl?: string | null;
  /** Override the contributor column with custom content */
  contributorContent?: ReactNode;

  /** Content to render in the right actions area (between contributor and duration) */
  rightContent?: ReactNode;
  /** Extra content to render inside the track name area (e.g. pending reaction icon) */
  trackNameExtra?: ReactNode;
}

export function TrackListRow({
  trackName,
  artistName,
  albumName,
  albumImageUrl,
  durationMs,
  isPlaying = false,
  isHovered = false,
  grayscale,
  albumImageClassName,
  selfManagedAlbumHover,
  onPlayClick,
  contributorName,
  contributorAvatarUrl,
  contributorContent,
  rightContent,
  trackNameExtra,
}: TrackListRowProps) {
  return (
    <>
      {/* Album art */}
      <AlbumArtCell
        albumImageUrl={albumImageUrl}
        trackName={trackName}
        isPlaying={isPlaying}
        isHovered={isHovered}
        selfManagedHover={selfManagedAlbumHover}
        onPlayClick={onPlayClick}
        grayscale={grayscale}
        albumImageClassName={albumImageClassName}
      />

      {/* Track name + artist */}
      <div className="min-w-0">
        <div className={cn('flex items-center gap-1.5', !trackNameExtra && 'gap-0')}>
          <p
            className={`text-sm font-semibold truncate leading-tight ${isPlaying ? 'text-brand' : 'text-text-primary'}`}
          >
            {trackName}
          </p>
          {trackNameExtra}
        </div>
        <p className="text-xs text-text-secondary truncate leading-tight mt-0.5">
          <a
            href={`https://open.spotify.com/search/${encodeURIComponent(artistName)}/artists`}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:underline hover:text-text-primary transition-colors"
            onClick={(e) => e.stopPropagation()}
          >
            {artistName}
          </a>
        </p>
      </div>

      {/* Album name */}
      {albumName ? (
        <a
          href={`https://open.spotify.com/search/${encodeURIComponent(albumName)}/albums`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-text-tertiary truncate hover:underline hover:text-text-secondary transition-colors"
          onClick={(e) => e.stopPropagation()}
        >
          {albumName}
        </a>
      ) : (
        <span className="text-xs text-text-tertiary truncate" />
      )}

      {/* Contributor avatar */}
      {contributorContent ??
        (contributorName ? (
          <ContributorAvatarCell
            displayName={contributorName}
            avatarUrl={contributorAvatarUrl ?? null}
          />
        ) : (
          <div />
        ))}

      {/* Right content / actions */}
      <div className="flex items-center gap-1.5 justify-end">{rightContent}</div>

      {/* Duration */}
      <span className="w-10 text-xs text-text-tertiary tabular-nums text-right">
        {formatDuration(durationMs)}
      </span>
    </>
  );
}

// ---------------------------------------------------------------------------
// TrackListRowContainer — optional wrapper that provides the grid layout
// ---------------------------------------------------------------------------

export const TRACK_ROW_GRID_COLUMNS = '40px minmax(0, 2fr) minmax(0, 1fr) 20px auto auto';

export interface TrackListRowContainerProps {
  children: ReactNode;
  className?: string;
  style?: React.CSSProperties;
  onClick?: (e: React.MouseEvent) => void;
  onKeyDown?: (e: React.KeyboardEvent) => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  role?: string;
  tabIndex?: number;
}

export function TrackListRowContainer({
  children,
  className,
  style,
  onClick,
  onKeyDown,
  onMouseEnter,
  onMouseLeave,
  role,
  tabIndex,
}: TrackListRowContainerProps) {
  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- role is set dynamically based on onClick
    <div
      role={role ?? (onClick ? 'button' : undefined)}
      tabIndex={tabIndex ?? (onClick ? 0 : undefined)}
      className={cn(
        'grid items-center gap-3 py-2 px-3 rounded-xl hover:bg-overlay-subtle transition-colors cursor-pointer group',
        className
      )}
      style={{
        gridTemplateColumns: TRACK_ROW_GRID_COLUMNS,
        ...style,
      }}
      onClick={onClick}
      onKeyDown={onKeyDown}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      {children}
    </div>
  );
}
