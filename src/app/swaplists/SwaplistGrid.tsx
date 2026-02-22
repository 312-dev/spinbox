'use client';

import { m, AnimatePresence } from 'motion/react';
import { springs, STAGGER_DELAY } from '@/lib/motion';
import PlaylistCard from '@/components/PlaylistCard';
import type { PlaylistData } from '@/components/PlaylistCard';

interface SwaplistGridProps {
  playlists: PlaylistData[];
  viewMode: 'grid' | 'list';
  onJoin?: (playlistId: string) => void;
  joiningId?: string | null;
  animationDelay?: number;
}

export default function SwaplistGrid({
  playlists,
  viewMode,
  onJoin,
  joiningId,
  animationDelay = 0.1,
}: SwaplistGridProps) {
  if (playlists.length === 0) return null;

  return (
    <m.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...springs.gentle, delay: animationDelay }}
    >
      <AnimatePresence mode="wait">
        {viewMode === 'grid' ? (
          <m.div
            key="grid"
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={springs.snappy}
            className="grid grid-cols-2 sm:grid-cols-3 gap-3 px-4 pb-2 max-w-2xl"
          >
            {playlists.map((playlist, i) => (
              <m.div
                key={playlist.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ ...springs.gentle, delay: i * STAGGER_DELAY }}
              >
                <PlaylistCard
                  playlist={playlist}
                  variant="grid"
                  onJoin={onJoin}
                  joiningId={joiningId}
                />
              </m.div>
            ))}
          </m.div>
        ) : (
          <m.div
            key="list"
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={springs.snappy}
            className="flex flex-col gap-2 px-4 pb-2"
          >
            {playlists.map((playlist, i) => (
              <m.div
                key={playlist.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ ...springs.gentle, delay: i * STAGGER_DELAY }}
              >
                <PlaylistCard
                  playlist={playlist}
                  variant="list"
                  onJoin={onJoin}
                  joiningId={joiningId}
                />
              </m.div>
            ))}
          </m.div>
        )}
      </AnimatePresence>
    </m.section>
  );
}
