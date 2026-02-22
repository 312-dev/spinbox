'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { m, AnimatePresence } from 'motion/react';
import { Play } from 'lucide-react';
import { springs } from '@/lib/motion';
import GlassDrawer from '@/components/ui/glass-drawer';
import { UnplayedTrack, UnplayedTrackRow } from '@/components/UnplayedTrackRow';
import { usePlayerState } from '@/hooks/usePlayerState';

const PAGE_SIZE = 20;

// ---------------------------------------------------------------------------
// UnplayedTracksModal
// ---------------------------------------------------------------------------

interface UnplayedTracksModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function UnplayedTracksModal({ isOpen, onClose }: UnplayedTracksModalProps) {
  const { playingTrackId, playTrack, playAll, playingAll } = usePlayerState();
  const [tracks, setTracks] = useState<UnplayedTrack[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [offset, setOffset] = useState(0);

  const sentinelRef = useRef<HTMLDivElement>(null);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const loadingMoreRef = useRef(false);
  const hasMoreRef = useRef(true);
  const offsetRef = useRef(0);

  // Keep refs in sync with state
  useEffect(() => {
    loadingMoreRef.current = loadingMore;
  }, [loadingMore]);

  useEffect(() => {
    hasMoreRef.current = hasMore;
  }, [hasMore]);

  useEffect(() => {
    offsetRef.current = offset;
  }, [offset]);

  // ---------------------------------------------------------------------------
  // Initial load when modal opens
  // ---------------------------------------------------------------------------

  useEffect(() => {
    if (!isOpen) {
      // Reset state on close
      setTracks([]);
      setOffset(0);
      setHasMore(true);
      setLoading(true);
      return;
    }

    // Only fetch if tracks is empty (fresh open)
    let cancelled = false;

    async function fetchInitial() {
      setLoading(true);
      try {
        const res = await fetch(`/api/unplayed-tracks?limit=${PAGE_SIZE}&offset=0`);
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled) return;
        const fetched: UnplayedTrack[] = data.tracks ?? [];
        setTracks(fetched);
        setTotal(data.total ?? fetched.length);
        setHasMore(fetched.length >= PAGE_SIZE);
        setOffset(fetched.length);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchInitial();

    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  // ---------------------------------------------------------------------------
  // 30s poll: refresh visible window to catch removals
  // ---------------------------------------------------------------------------

  useEffect(() => {
    if (!isOpen) return;

    const interval = setInterval(async () => {
      const currentOffset = offsetRef.current;
      try {
        const res = await fetch(`/api/unplayed-tracks?limit=${currentOffset + PAGE_SIZE}&offset=0`);
        if (!res.ok) return;
        const data = await res.json();
        const fresh: UnplayedTrack[] = data.tracks ?? [];
        const freshIds = new Set(fresh.map((t) => t.id));
        setTracks((prev) => prev.filter((t) => freshIds.has(t.id)));
        setTotal(data.total ?? fresh.length);
      } catch {
        // silently ignore poll errors
      }
    }, 30_000);

    return () => clearInterval(interval);
  }, [isOpen]);

  // ---------------------------------------------------------------------------
  // Load more
  // ---------------------------------------------------------------------------

  const loadMore = useCallback(async () => {
    if (loadingMoreRef.current || !hasMoreRef.current) return;
    const currentOffset = offsetRef.current;
    setLoadingMore(true);
    try {
      const res = await fetch(`/api/unplayed-tracks?limit=${PAGE_SIZE}&offset=${currentOffset}`);
      if (!res.ok) return;
      const data = await res.json();
      const fetched: UnplayedTrack[] = data.tracks ?? [];
      setTracks((prev) => [...prev, ...fetched]);
      setTotal(data.total ?? 0);
      const newOffset = currentOffset + fetched.length;
      setOffset(newOffset);
      setHasMore(fetched.length >= PAGE_SIZE);
    } finally {
      setLoadingMore(false);
    }
  }, []);

  // ---------------------------------------------------------------------------
  // IntersectionObserver for infinite scroll sentinel
  // ---------------------------------------------------------------------------

  useEffect(() => {
    if (!isOpen) return;

    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    observerRef.current = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && hasMoreRef.current && !loadingMoreRef.current) {
          loadMore();
        }
      },
      { threshold: 0.1 }
    );

    observerRef.current.observe(sentinel);

    return () => {
      observerRef.current?.disconnect();
    };
  }, [isOpen, loadMore]);

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <GlassDrawer isOpen={isOpen} onClose={onClose} snapPoint="full">
      {/* Custom header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-xl font-bold text-text-primary">Unplayed Tracks</h2>
          {total > 0 && (
            <p className="text-xs text-text-tertiary mt-0.5">
              {total} tracks across your swaplists
            </p>
          )}
        </div>
        <button
          onClick={playAll}
          disabled={playingAll || tracks.length === 0}
          className="flex items-center gap-1.5 btn-pill btn-pill-primary text-sm disabled:opacity-40"
        >
          <Play className="w-3.5 h-3.5" /> Play all
        </button>
      </div>

      {/* Initial loading skeleton */}
      {loading && (
        <div className="space-y-1">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-14 rounded-xl skeleton" />
          ))}
        </div>
      )}

      {/* Empty state */}
      {!loading && tracks.length === 0 && (
        <div className="text-center py-12">
          <p className="text-base font-semibold text-text-primary">All caught up!</p>
          <p className="text-sm text-text-tertiary mt-1">
            No unplayed tracks across your swaplists.
          </p>
        </div>
      )}

      {/* Track list */}
      {!loading && tracks.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <AnimatePresence initial={false}>
            {tracks.map((track, i) => (
              <m.div
                key={track.id}
                layout
                exit={{ opacity: 0, height: 0, overflow: 'hidden' }}
                transition={springs.gentle}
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

          {/* Infinite scroll sentinel */}
          <div ref={sentinelRef} className="h-4" />

          {/* Loading more skeletons */}
          {loadingMore && (
            <div className="flex flex-col gap-1.5 pt-1">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-14 rounded-xl skeleton" />
              ))}
            </div>
          )}
        </div>
      )}
    </GlassDrawer>
  );
}
