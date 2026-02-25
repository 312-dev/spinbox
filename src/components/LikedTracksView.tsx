'use client';

import { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import { motion, AnimatePresence } from 'motion/react';
import { springs, STAGGER_DELAY } from '@/lib/motion';
import {
  MagnifyingGlassIcon,
  ArrowSquareOutIcon,
  LinkBreakIcon,
  ArrowsLeftRightIcon,
  PlusIcon,
} from '@phosphor-icons/react';
import { TrackListRow, TRACK_ROW_GRID_COLUMNS } from '@/components/ui/track-list-row';
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from '@/components/ui/tooltip';
import { toast } from 'sonner';
import GlassDrawer from '@/components/ui/glass-drawer';
import type { LikedSyncMode } from '@/app/playlist/[playlistId]/types';

interface LikedTrack {
  spotifyTrackId: string;
  spotifyTrackUri: string;
  trackName: string;
  artistName: string;
  albumName: string | null;
  albumImageUrl: string | null;
  durationMs: number | null;
  addedBy: { id: string; displayName: string; avatarUrl: string | null };
  addedAt: string;
  removedAt: string | null;
  isActive: boolean;
  memberListenCounts: Array<{
    userId: string;
    displayName: string;
    avatarUrl: string | null;
    listenCount: number;
  }>;
}

interface SpotifyPlaylistOption {
  id: string;
  name: string;
  imageUrl: string | null;
  trackCount: number;
  ownerId: string;
  alreadyImported: boolean;
}

interface LikedTracksViewProps {
  playlistId: string;
  likedTracks: LikedTrack[];
  likedPlaylistId: string | null;
  likedSyncMode: LikedSyncMode;
  likedPlaylistName: string | null;
  onSyncConfigured: (config: {
    spotifyPlaylistId: string;
    mode: LikedSyncMode;
    playlistName?: string;
  }) => void;
  onSyncDisconnected: () => void;
  playingTrackId: string | null;
  onPlay: (spotifyTrackUri: string, spotifyTrackId: string) => void;
}

// ─── Spotify icon SVG (reused) ─────────────────────────────────────────────

function SpotifyIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
    </svg>
  );
}

// ─── Main Component ─────────────────────────────────────────────────────────

export default function LikedTracksView({
  playlistId,
  likedTracks,
  likedPlaylistId,
  likedSyncMode,
  likedPlaylistName,
  onSyncConfigured,
  onSyncDisconnected,
  playingTrackId,
  onPlay,
}: LikedTracksViewProps) {
  const [creating, setCreating] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [showFunnelPicker, setShowFunnelPicker] = useState(false);
  const [hoveredTrackId, setHoveredTrackId] = useState<string | null>(null);

  const hasSync = !!likedPlaylistId;
  const effectiveMode = likedSyncMode ?? (hasSync ? 'created' : null);

  async function handleSaveToSpotify() {
    setCreating(true);
    try {
      const res = await fetch(`/api/playlists/${playlistId}/liked-playlist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'created' }),
      });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || 'Failed to create playlist');
        return;
      }
      const data = await res.json();
      onSyncConfigured({
        spotifyPlaylistId: data.spotifyPlaylistId,
        mode: 'created',
        playlistName: data.playlistName,
      });
      window.open(data.spotifyPlaylistUrl, '_blank');
      toast.success('Liked playlist created on Spotify!');
    } catch {
      toast.error('Failed to create liked playlist');
    } finally {
      setCreating(false);
    }
  }

  async function handleFunnelSelected(playlist: SpotifyPlaylistOption) {
    setShowFunnelPicker(false);
    setCreating(true);
    try {
      const res = await fetch(`/api/playlists/${playlistId}/liked-playlist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'funnel',
          funnelPlaylistId: playlist.id,
          funnelPlaylistName: playlist.name,
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || 'Failed to set up funnel');
        return;
      }
      const data = await res.json();
      onSyncConfigured({
        spotifyPlaylistId: data.spotifyPlaylistId,
        mode: 'funnel',
        playlistName: data.playlistName,
      });
      toast.success(`Liked tracks will funnel to "${playlist.name}"`);
    } catch {
      toast.error('Failed to set up funnel');
    } finally {
      setCreating(false);
    }
  }

  async function handleDisconnect() {
    setDisconnecting(true);
    try {
      const res = await fetch(`/api/playlists/${playlistId}/liked-playlist`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        toast.error('Failed to disconnect');
        return;
      }
      onSyncDisconnected();
      toast.success('Sync disconnected');
    } catch {
      toast.error('Failed to disconnect');
    } finally {
      setDisconnecting(false);
    }
  }

  function handleOpenInSpotify() {
    if (likedPlaylistId) {
      window.open(`https://open.spotify.com/playlist/${likedPlaylistId}`, '_blank');
    }
  }

  if (likedTracks.length === 0) {
    return (
      <div className="text-center py-12 px-5 text-text-tertiary">
        <div className="text-4xl mb-3">👍</div>
        <p className="text-base">No liked tracks yet.</p>
        <p className="text-sm mt-1">Swipe right on tracks you enjoy!</p>
      </div>
    );
  }

  return (
    <div className="px-5 mt-4 pb-28">
      {/* Sync configuration area */}
      {!hasSync && !creating && (
        <SyncModeSelector
          onSaveToSpotify={handleSaveToSpotify}
          onFunnel={() => setShowFunnelPicker(true)}
        />
      )}

      {creating && (
        <div className="flex items-center justify-center gap-2 py-4 mb-4 text-text-secondary">
          <div className="w-4 h-4 border-2 border-brand border-t-transparent rounded-full animate-spin" />
          <span className="text-sm">Setting up sync...</span>
        </div>
      )}

      {hasSync && !creating && (
        <SyncStatusBanner
          mode={effectiveMode!}
          playlistName={likedPlaylistName}
          disconnecting={disconnecting}
          onOpenInSpotify={handleOpenInSpotify}
          onChange={() => {
            handleDisconnect();
          }}
          onDisconnect={handleDisconnect}
        />
      )}

      {/* Funnel playlist picker drawer */}
      <FunnelPlaylistPicker
        open={showFunnelPicker}
        onClose={() => setShowFunnelPicker(false)}
        onSelect={handleFunnelSelected}
      />

      {/* Track list */}
      <div className="space-y-1">
        <AnimatePresence mode="popLayout">
          {likedTracks.map((track, index) => {
            const isPlaying = playingTrackId === track.spotifyTrackId;
            const isHovered = hoveredTrackId === track.spotifyTrackId;
            const totalPlays =
              track.memberListenCounts?.reduce((sum, m) => sum + m.listenCount, 0) ?? 0;

            return (
              <motion.div
                key={track.spotifyTrackId}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ ...springs.gentle, delay: Math.min(index, 10) * STAGGER_DELAY }}
                className="relative grid items-center gap-3 py-2 px-3 rounded-xl hover:bg-overlay-subtle transition-colors cursor-pointer group"
                style={{
                  gridTemplateColumns: TRACK_ROW_GRID_COLUMNS,
                }}
                onClick={() => onPlay(track.spotifyTrackUri, track.spotifyTrackId)}
                onMouseEnter={() => setHoveredTrackId(track.spotifyTrackId)}
                onMouseLeave={() => setHoveredTrackId(null)}
              >
                <TrackListRow
                  trackName={track.trackName}
                  artistName={track.artistName}
                  albumName={track.albumName}
                  albumImageUrl={track.albumImageUrl}
                  durationMs={track.durationMs}
                  isPlaying={isPlaying}
                  isHovered={isHovered}
                  albumImageClassName={!track.isActive ? 'grayscale opacity-60' : ''}
                  contributorName={track.addedBy.displayName}
                  contributorAvatarUrl={track.addedBy.avatarUrl}
                  rightContent={
                    totalPlays > 0 ? (
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild onClick={(e) => e.stopPropagation()}>
                            <span className="flex items-center gap-0.5 text-[11px] px-1.5 py-0.5 rounded-full bg-overlay-subtle text-text-secondary">
                              {totalPlays}x
                            </span>
                          </TooltipTrigger>
                          <TooltipContent side="top">
                            {track.memberListenCounts
                              .filter((m) => m.listenCount > 0)
                              .map((m) => `${m.displayName}: ${m.listenCount}x`)
                              .join(', ')}
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    ) : undefined
                  }
                />
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}

// ─── Sync Mode Selector (no sync configured) ───────────────────────────────

function SyncModeSelector({
  onSaveToSpotify,
  onFunnel,
}: {
  onSaveToSpotify: () => void;
  onFunnel: () => void;
}) {
  return (
    <div className="space-y-2 mb-6">
      <button
        onClick={onSaveToSpotify}
        className="w-full glass rounded-xl p-4 flex items-center gap-3 text-left hover:bg-overlay-subtle transition-colors"
      >
        <div className="w-10 h-10 rounded-lg bg-[#1DB954]/15 flex items-center justify-center shrink-0">
          <PlusIcon className="w-5 h-5 text-[#1DB954]" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-text-primary">Save to Spotify</p>
          <p className="text-xs text-text-tertiary">Create a new playlist with your likes</p>
        </div>
      </button>

      <button
        onClick={onFunnel}
        className="w-full glass rounded-xl p-4 flex items-center gap-3 text-left hover:bg-overlay-subtle transition-colors"
      >
        <div className="w-10 h-10 rounded-lg bg-brand/15 flex items-center justify-center shrink-0">
          <ArrowsLeftRightIcon className="w-5 h-5 text-brand" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-text-primary">Funnel to playlist</p>
          <p className="text-xs text-text-tertiary">
            Send liked tracks to an existing Spotify playlist
          </p>
        </div>
      </button>
    </div>
  );
}

// ─── Sync Status Banner (sync active) ──────────────────────────────────────

function SyncStatusBanner({
  mode,
  playlistName,
  disconnecting,
  onOpenInSpotify,
  onChange,
  onDisconnect,
}: {
  mode: 'created' | 'funnel';
  playlistName: string | null;
  disconnecting: boolean;
  onOpenInSpotify: () => void;
  onChange: () => void;
  onDisconnect: () => void;
}) {
  return (
    <div className="glass rounded-xl p-4 mb-4 space-y-3">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-[#1DB954]/15 flex items-center justify-center shrink-0">
          {mode === 'funnel' ? (
            <ArrowsLeftRightIcon className="w-4 h-4 text-brand" />
          ) : (
            <SpotifyIcon className="w-4 h-4 text-[#1DB954]" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-text-primary truncate">
            {mode === 'funnel' ? playlistName || 'Funneling' : playlistName || 'Liked playlist'}
          </p>
          <p className="text-xs text-text-tertiary">
            {mode === 'funnel' ? 'New likes funnel here automatically' : 'Syncs automatically'}
          </p>
        </div>
        <button
          onClick={onOpenInSpotify}
          className="shrink-0 p-2 rounded-lg hover:bg-overlay-subtle transition-colors"
          title="Open in Spotify"
        >
          <ArrowSquareOutIcon className="w-4 h-4 text-text-secondary" />
        </button>
      </div>

      <div className="flex items-center gap-2 pt-1 border-t border-border">
        {mode === 'funnel' && (
          <button
            onClick={onChange}
            disabled={disconnecting}
            className="text-xs text-text-tertiary hover:text-text-secondary transition-colors disabled:opacity-50"
          >
            Change destination
          </button>
        )}
        {mode === 'funnel' && <span className="text-xs text-text-muted">|</span>}
        <button
          onClick={onDisconnect}
          disabled={disconnecting}
          className="text-xs text-text-tertiary hover:text-red-400 transition-colors flex items-center gap-1 disabled:opacity-50"
        >
          <LinkBreakIcon className="w-3 h-3" />
          Disconnect
        </button>
      </div>
    </div>
  );
}

// ─── Funnel Playlist Picker Drawer ─────────────────────────────────────────

function FunnelPlaylistPicker({
  open,
  onClose,
  onSelect,
}: {
  open: boolean;
  onClose: () => void;
  onSelect: (playlist: SpotifyPlaylistOption) => void;
}) {
  const [playlists, setPlaylists] = useState<SpotifyPlaylistOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState('');
  const fetchingRef = useRef(false);

  useEffect(() => {
    if (open && playlists.length === 0 && !fetchingRef.current) {
      fetchingRef.current = true;
      queueMicrotask(() => setLoading(true));
      fetch('/api/spotify/playlists')
        .then(async (res) => {
          if (!res.ok) {
            const data = await res.json().catch(() => null);
            if (data?.rateLimited) {
              toast.error(data.error || 'Spotify is busy. Try again soon.');
              onClose();
              return;
            }
            toast.error(data?.error || 'Failed to load playlists');
            return;
          }
          const data = await res.json();
          setPlaylists(data.playlists ?? []);
        })
        .catch(() => toast.error('Could not reach the server.'))
        .finally(() => {
          fetchingRef.current = false;
          setLoading(false);
        });
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // Filter out Spinboxes (marked as alreadyImported) and apply search
  const available = playlists
    .filter((p) => !p.alreadyImported)
    .filter((p) => p.name.toLowerCase().includes(filter.toLowerCase()));

  function handleClose() {
    onClose();
    setFilter('');
  }

  return (
    <GlassDrawer isOpen={open} onClose={handleClose} title="Funnel to playlist" snapPoint="full">
      <div className="flex flex-col">
        {/* Search */}
        <div className="sticky top-0 z-10 pb-3">
          <div className="relative">
            <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-tertiary pointer-events-none" />
            <input
              type="search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter playlists..."
              className="w-full input-glass backdrop-blur-xl"
              style={{ paddingLeft: '2.5rem' }}
              enterKeyHint="search"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
            />
          </div>
        </div>

        {loading ? (
          <PickerSkeleton />
        ) : available.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-text-tertiary">
              {filter ? 'No playlists match your search' : 'No eligible playlists found'}
            </p>
          </div>
        ) : (
          <div className="space-y-1">
            {available.map((playlist) => (
              <button
                key={playlist.id}
                onClick={() => onSelect(playlist)}
                className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-overlay-subtle transition-colors text-left"
              >
                <div className="w-12 h-12 rounded-lg bg-overlay-subtle overflow-hidden shrink-0 relative">
                  {playlist.imageUrl ? (
                    <Image src={playlist.imageUrl} alt="" fill className="object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <svg
                        className="w-5 h-5 text-text-tertiary"
                        viewBox="0 0 24 24"
                        fill="currentColor"
                      >
                        <path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6ZM10 19a2 2 0 1 1 0-4 2 2 0 0 1 0 4Z" />
                      </svg>
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-base font-medium text-text-primary truncate">
                    {playlist.name}
                  </p>
                  <p className="text-xs text-text-tertiary">
                    {playlist.trackCount} {playlist.trackCount === 1 ? 'track' : 'tracks'}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </GlassDrawer>
  );
}

function PickerSkeleton() {
  return (
    <div className="space-y-2">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 p-3 animate-pulse">
          <div className="w-12 h-12 rounded-lg bg-overlay-subtle" />
          <div className="flex-1 space-y-2">
            <div className="h-4 bg-overlay-subtle rounded w-3/4" />
            <div className="h-3 bg-overlay-subtle rounded w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}
