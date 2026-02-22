'use client';

import { useState, useEffect, useCallback } from 'react';
import { m, AnimatePresence } from 'motion/react';
import { Play, ChevronRight } from 'lucide-react';
import { springs } from '@/lib/motion';
import { UnplayedTrack, UnplayedTrackRow } from '@/components/UnplayedTrackRow';
import { usePlayerState } from '@/hooks/usePlayerState';

// ---------------------------------------------------------------------------
// Skeleton rows
// ---------------------------------------------------------------------------

function SkeletonRows({ count }: { count: number }) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="glass rounded-xl p-3 flex gap-3 animate-pulse mb-1">
          <div className="skeleton w-10 h-10 rounded-lg shrink-0" />
          <div className="flex-1 flex flex-col justify-center gap-2">
            <div className="skeleton h-3 rounded w-3/5" />
            <div className="skeleton h-2.5 rounded w-2/5" />
          </div>
        </div>
      ))}
    </>
  );
}

// ---------------------------------------------------------------------------
// UnplayedTracksWidget
// ---------------------------------------------------------------------------

interface UnplayedTracksWidgetProps {
  onShowAll: () => void;
}

export default function UnplayedTracksWidget({ onShowAll }: UnplayedTracksWidgetProps) {
  const { playingTrackId, playTrack, playAll, playingAll } = usePlayerState();
  const [tracks, setTracks] = useState<UnplayedTrack[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  // -------------------------------------------------------------------------
  // Fetch unplayed tracks
  // -------------------------------------------------------------------------

  const fetchTracks = useCallback(async () => {
    try {
      const res = await fetch('/api/unplayed-tracks?limit=5');
      if (!res.ok) return;
      const data = (await res.json()) as { tracks: UnplayedTrack[]; total: number };
      setTracks(data.tracks ?? []);
      setTotal(data.total ?? 0);
    } catch {
      // silently ignore network errors for background polls
    } finally {
      setLoading(false);
    }
  }, []);

  // -------------------------------------------------------------------------
  // Effects — initial fetch + polling
  // -------------------------------------------------------------------------

  useEffect(() => {
    fetchTracks();

    const tracksInterval = setInterval(fetchTracks, 30_000);

    return () => {
      clearInterval(tracksInterval);
    };
  }, [fetchTracks]);

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  return (
    <section>
      {/* Header row */}
      <div className="flex items-center justify-between px-1 mb-3">
        <div>
          <h3 className="text-lg font-bold text-text-primary">Not Yet Played</h3>
          <p className="text-xs text-text-tertiary mt-0.5">Fresh adds you haven&apos;t heard yet</p>
        </div>

        <div className="flex items-center gap-2">
          {total > 5 && <span className="text-xs text-text-tertiary">{total} tracks</span>}

          <button
            onClick={playAll}
            disabled={playingAll || tracks.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-brand/10 border border-brand/20 text-xs font-semibold text-brand hover:bg-brand/20 hover:border-brand/30 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          >
            <Play className="w-3 h-3 fill-brand" />
            {playingAll ? 'Starting…' : 'Play all'}
          </button>

          <button
            onClick={onShowAll}
            className="flex items-center gap-0.5 text-xs font-medium text-text-tertiary hover:text-text-secondary transition-colors"
          >
            Show all
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <SkeletonRows count={3} />
      ) : tracks.length === 0 ? (
        <div className="text-center py-6">
          <p className="text-sm text-text-secondary">All caught up!</p>
          <p className="text-xs text-text-tertiary mt-1">
            No unplayed tracks across your swaplists.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          <AnimatePresence initial={false}>
            {tracks.map((track, i) => (
              <m.div
                key={track.id}
                layout
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, height: 0, overflow: 'hidden', marginTop: 0 }}
                transition={{ ...springs.gentle, delay: i * 0.03 }}
              >
                <UnplayedTrackRow
                  track={track}
                  index={i}
                  hasPlaybackStarted={playingTrackId !== null}
                  isPlaying={playingTrackId === track.spotifyTrackId}
                  onPlay={playTrack}
                />
              </m.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </section>
  );
}
