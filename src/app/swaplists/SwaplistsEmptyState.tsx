'use client';

import { DownloadSimpleIcon } from '@phosphor-icons/react';
import { m } from 'motion/react';
import { springs } from '@/lib/motion';
import { PlusIcon } from '@/components/icons/PlusIcon';

interface SwaplistsEmptyStateProps {
  onCreateClick: () => void;
  onImportClick: () => void;
}

export default function SwaplistsEmptyState({
  onCreateClick,
  onImportClick,
}: SwaplistsEmptyStateProps) {
  return (
    <m.div
      className="px-4 pt-8 pb-6 text-center"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...springs.gentle, delay: 0.1 }}
    >
      <svg
        className="w-16 h-16 text-text-tertiary mx-auto mb-4"
        viewBox="0 0 24 24"
        fill="currentColor"
      >
        <path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6ZM10 19a2 2 0 1 1 0-4 2 2 0 0 1 0 4Z" />
      </svg>
      <h2 className="text-xl font-semibold text-text-primary">No Swaplists yet</h2>
      <p className="text-sm text-text-secondary mt-2 mb-6">
        Create your first Swaplist or import one from Spotify.
      </p>
      <div className="flex flex-col items-center gap-2.5">
        <button onClick={onCreateClick} className="btn-pill btn-pill-primary">
          <PlusIcon size={16} loopInterval={5000} className="text-black" />
          Create Swaplist
        </button>
        <button onClick={onImportClick} className="btn-pill btn-pill-secondary">
          <DownloadSimpleIcon className="w-4 h-4" />
          Import Playlist
        </button>
      </div>
    </m.div>
  );
}
