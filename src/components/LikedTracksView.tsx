'use client';

import { useState } from 'react';
import Image from 'next/image';
import { motion, AnimatePresence } from 'motion/react';
import { springs, STAGGER_DELAY } from '@/lib/motion';
import { Music, Play } from 'lucide-react';
import { formatDuration, NowPlayingBars } from '@/components/UnplayedTrackRow';
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from '@/components/ui/tooltip';
import { toast } from 'sonner';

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

interface LikedTracksViewProps {
  playlistId: string;
  likedTracks: LikedTrack[];
  likedPlaylistId: string | null;
  onPlaylistCreated: (spotifyPlaylistId: string) => void;
  playingTrackId: string | null;
  onPlay: (spotifyTrackUri: string, spotifyTrackId: string) => void;
}

export default function LikedTracksView({
  playlistId,
  likedTracks,
  likedPlaylistId,
  onPlaylistCreated,
  playingTrackId,
  onPlay,
}: LikedTracksViewProps) {
  const [creating, setCreating] = useState(false);
  const [hoveredTrackId, setHoveredTrackId] = useState<string | null>(null);

  async function handleOpenInSpotify() {
    if (likedPlaylistId) {
      window.open(`https://open.spotify.com/playlist/${likedPlaylistId}`, '_blank');
      return;
    }

    setCreating(true);
    try {
      const res = await fetch(`/api/playlists/${playlistId}/liked-playlist`, {
        method: 'POST',
      });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || 'Failed to create playlist');
        return;
      }
      const data = await res.json();
      onPlaylistCreated(data.spotifyPlaylistId);
      window.open(data.spotifyPlaylistUrl, '_blank');
      toast.success('Liked playlist created on Spotify!');
    } catch {
      toast.error('Failed to create liked playlist');
    } finally {
      setCreating(false);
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
      {/* Open in Spotify button */}
      <button
        onClick={handleOpenInSpotify}
        disabled={creating}
        className="btn-pill btn-pill-primary w-full mb-4 gap-2 disabled:opacity-50"
      >
        {creating ? (
          'Creating playlist...'
        ) : (
          <>
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
            </svg>
            {likedPlaylistId ? 'Open in Spotify' : 'Save to Spotify'}
          </>
        )}
      </button>

      {likedPlaylistId && (
        <p className="text-xs text-text-tertiary text-center mb-4">
          Your liked playlist syncs automatically
        </p>
      )}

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
                className="relative grid items-center gap-3 py-2 px-3 rounded-xl hover:bg-white/4 transition-colors cursor-pointer group"
                style={{
                  gridTemplateColumns: '40px minmax(0, 2fr) minmax(0, 1fr) 20px auto auto',
                }}
                onClick={() => onPlay(track.spotifyTrackUri, track.spotifyTrackId)}
                onMouseEnter={() => setHoveredTrackId(track.spotifyTrackId)}
                onMouseLeave={() => setHoveredTrackId(null)}
              >
                {/* Album art */}
                <div className="relative w-10 h-10">
                  {track.albumImageUrl ? (
                    <Image
                      src={track.albumImageUrl}
                      alt={track.trackName}
                      fill
                      className={`rounded-lg object-cover ${!track.isActive ? 'grayscale opacity-60' : ''}`}
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center">
                      <Music className="w-4 h-4 text-white/30" />
                    </div>
                  )}

                  {isHovered && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/60 rounded-lg">
                      <Play className="w-4 h-4 text-white fill-white" />
                    </div>
                  )}

                  {!isHovered && isPlaying && (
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
                        {track.addedBy.avatarUrl ? (
                          <div className="relative w-5 h-5 rounded-full overflow-hidden">
                            <Image
                              src={track.addedBy.avatarUrl}
                              alt={track.addedBy.displayName}
                              fill
                              className="object-cover"
                            />
                          </div>
                        ) : track.addedBy.displayName ? (
                          <div className="w-5 h-5 rounded-full bg-neutral-600 flex items-center justify-center">
                            <span className="text-[9px] font-bold text-white">
                              {track.addedBy.displayName.charAt(0).toUpperCase()}
                            </span>
                          </div>
                        ) : null}
                      </div>
                    </TooltipTrigger>
                    {track.addedBy.displayName && (
                      <TooltipContent side="top">
                        Added by {track.addedBy.displayName}
                      </TooltipContent>
                    )}
                  </Tooltip>
                </TooltipProvider>

                {/* Listen count badge */}
                <div className="flex items-center gap-1.5 justify-end">
                  {totalPlays > 0 && (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild onClick={(e) => e.stopPropagation()}>
                          <span className="flex items-center gap-0.5 text-[11px] px-1.5 py-0.5 rounded-full bg-white/6 text-text-secondary">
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
                  )}
                </div>

                {/* Duration */}
                <span className="w-10 text-xs text-text-tertiary tabular-nums text-right">
                  {formatDuration(track.durationMs)}
                </span>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}
