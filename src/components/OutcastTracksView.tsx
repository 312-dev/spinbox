'use client';

import { useState, useEffect, useMemo } from 'react';
import Image from 'next/image';
import { motion, AnimatePresence } from 'motion/react';
import { springs, STAGGER_DELAY } from '@/lib/motion';
import { Music, Play, Plus, Minus } from 'lucide-react';
import { formatDuration, NowPlayingBars } from '@/components/UnplayedTrackRow';
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from '@/components/ui/tooltip';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface OutcastTrack {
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
  reaction: string | null;
}

interface OutcastTracksViewProps {
  outcastTracks: OutcastTrack[];
  playingTrackId: string | null;
  onPlay: (spotifyTrackUri: string, spotifyTrackId: string) => void;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function OutcastTracksView({
  outcastTracks,
  playingTrackId,
  onPlay,
}: OutcastTracksViewProps) {
  const [savedStatus, setSavedStatus] = useState<Record<string, boolean>>({});
  const [savingTrack, setSavingTrack] = useState<string | null>(null);
  const [hoveredTrackId, setHoveredTrackId] = useState<string | null>(null);

  const trackIds = useMemo(
    () => outcastTracks.map((t) => t.spotifyTrackId).join(','),
    [outcastTracks]
  );

  // Fetch saved status for outcast tracks
  useEffect(() => {
    if (!trackIds) return;
    let stale = false;
    const ids = trackIds.split(',');

    async function fetchSaved() {
      const result: Record<string, boolean> = {};
      for (let i = 0; i < ids.length; i += 50) {
        const batch = ids.slice(i, i + 50);
        try {
          const res = await fetch(`/api/library?ids=${batch.join(',')}`, {
            cache: 'no-store',
          });
          if (res.ok) {
            const data = await res.json();
            Object.assign(result, data);
          }
        } catch {
          return;
        }
      }
      if (!stale) {
        setSavedStatus((prev) => ({ ...prev, ...result }));
      }
    }
    fetchSaved();
    return () => {
      stale = true;
    };
  }, [trackIds]);

  async function toggleSaved(spotifyTrackId: string) {
    const isSaved = savedStatus[spotifyTrackId];
    setSavingTrack(spotifyTrackId);
    try {
      const res = await fetch('/api/library', {
        method: isSaved ? 'DELETE' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: [spotifyTrackId] }),
      });
      if (res.ok) {
        setSavedStatus((prev) => ({ ...prev, [spotifyTrackId]: !isSaved }));
      }
    } catch {
      // Silently fail
    } finally {
      setSavingTrack(null);
    }
  }

  if (outcastTracks.length === 0) {
    return (
      <div className="text-center py-12 px-5 text-text-tertiary">
        <div className="text-4xl mb-3">👻</div>
        <p className="text-base">No outcasts yet.</p>
        <p className="text-sm mt-1">Tracks you skip or dislike will appear here.</p>
      </div>
    );
  }

  return (
    <div className="px-5 mt-4 pb-28">
      <div className="space-y-1">
        <AnimatePresence mode="popLayout">
          {outcastTracks.map((track, index) => {
            const isPlaying = playingTrackId === track.spotifyTrackId;
            const isHovered = hoveredTrackId === track.spotifyTrackId;
            const isSaved = savedStatus[track.spotifyTrackId];
            const isSaving = savingTrack === track.spotifyTrackId;

            return (
              <motion.div
                key={track.spotifyTrackId}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ ...springs.gentle, delay: Math.min(index, 10) * STAGGER_DELAY }}
                className="grid items-center gap-3 py-2 px-3 rounded-xl hover:bg-white/4 transition-colors cursor-pointer group"
                style={{
                  gridTemplateColumns: '40px minmax(0, 2fr) minmax(0, 1fr) 20px auto auto',
                }}
                onClick={() => onPlay(track.spotifyTrackUri, track.spotifyTrackId)}
                onMouseEnter={() => setHoveredTrackId(track.spotifyTrackId)}
                onMouseLeave={() => setHoveredTrackId(null)}
              >
                {/* Album art — always grayscale for outcasts */}
                <div className="relative w-10 h-10">
                  {track.albumImageUrl ? (
                    <Image
                      src={track.albumImageUrl}
                      alt={track.trackName}
                      fill
                      className="rounded-lg object-cover grayscale opacity-60"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center grayscale opacity-60">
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

                {/* Reaction emoji + save button */}
                <div className="flex items-center gap-1.5 justify-end">
                  {track.reaction === 'thumbs_down' && (
                    <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-white/6 text-text-secondary">
                      👎
                    </span>
                  )}
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSaved(track.spotifyTrackId);
                          }}
                          disabled={isSaving}
                          className={`w-6 h-6 rounded-full flex items-center justify-center transition-all ${
                            isSaving
                              ? 'opacity-50'
                              : isSaved
                                ? 'bg-brand/20 text-brand hover:bg-brand/30'
                                : 'bg-white/5 text-text-tertiary hover:bg-white/10 hover:text-text-secondary'
                          }`}
                        >
                          {isSaved ? <Minus className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="top">
                        {isSaved ? 'Remove from library' : 'Save to library'}
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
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
