'use client';

import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { springs, STAGGER_DELAY } from '@/lib/motion';
import { PlusIcon, MinusIcon } from '@phosphor-icons/react';
import { OutcastsIcon } from '@/components/icons/OutcastsIcon';
import { TrackListRow, TRACK_ROW_GRID_COLUMNS } from '@/components/ui/track-list-row';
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
        <OutcastsIcon className="w-8 h-8 mx-auto mb-3 opacity-30" />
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
                className="grid items-center gap-3 py-2 px-3 rounded-xl hover:bg-overlay-subtle transition-colors cursor-pointer group"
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
                  grayscale
                  contributorName={track.addedBy.displayName}
                  contributorAvatarUrl={track.addedBy.avatarUrl}
                  rightContent={
                    <>
                      {track.reaction === 'thumbs_down' && (
                        <span className="p-1 rounded-full bg-overlay-subtle text-text-secondary flex items-center justify-center">
                          <OutcastsIcon className="w-3 h-3" />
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
                                    : 'bg-overlay-subtle text-text-tertiary hover:bg-overlay-subtle hover:text-text-secondary'
                              }`}
                            >
                              {isSaved ? (
                                <MinusIcon className="w-3 h-3" />
                              ) : (
                                <PlusIcon className="w-3 h-3" />
                              )}
                            </button>
                          </TooltipTrigger>
                          <TooltipContent side="top">
                            {isSaved ? 'Remove from library' : 'Save to library'}
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </>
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
