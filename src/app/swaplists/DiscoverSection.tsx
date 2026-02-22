'use client';

import { m } from 'motion/react';
import { springs } from '@/lib/motion';
import type { PlaylistData } from '@/components/PlaylistCard';
import SwaplistGrid from './SwaplistGrid';

interface DiscoverSectionProps {
  playlists: (PlaylistData & { isMember: false })[];
  viewMode: 'grid' | 'list';
  onJoin: (playlistId: string) => void;
  joiningId: string | null;
}

export default function DiscoverSection({
  playlists,
  viewMode,
  onJoin,
  joiningId,
}: DiscoverSectionProps) {
  if (playlists.length === 0) return null;

  return (
    <m.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...springs.gentle, delay: 0.2 }}
    >
      <div className="flex items-center justify-between px-5 mb-3">
        <h2 className="text-lg font-semibold text-text-primary">Discover</h2>
      </div>
      <SwaplistGrid
        playlists={playlists}
        viewMode={viewMode}
        onJoin={onJoin}
        joiningId={joiningId}
        animationDelay={0}
      />
    </m.section>
  );
}
