'use client';

import { useState } from 'react';
import { m, AnimatePresence } from 'motion/react';
import { springs } from '@/lib/motion';
import { MusicNoteIcon, XIcon } from '@phosphor-icons/react';

export default function SpinboxesHelpBanner({
  dismissed: initialDismissed,
}: {
  dismissed: boolean;
}) {
  const [dismissed, setDismissed] = useState(initialDismissed);

  function handleDismiss() {
    setDismissed(true);
    fetch('/api/profile/preferences', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ helpBannerDismissed: true }),
    }).catch(() => {});
  }

  return (
    <AnimatePresence>
      {!dismissed && (
        <m.div
          className="px-5 mt-2 mb-1"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          transition={springs.smooth}
        >
          <div className="glass rounded-2xl p-4 flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-brand/15 flex items-center justify-center shrink-0 mt-0.5">
              <MusicNoteIcon className="w-4.5 h-4.5 text-brand" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-text-primary">what&apos;s a playlist?</p>
              <p className="text-xs text-text-secondary mt-0.5 leading-relaxed">
                Think of it as a shared music inbox. Drop tracks for your friends, listen to theirs,
                and react. Once everyone&apos;s heard a track it clears out, making room for fresh
                picks.
              </p>
            </div>
            <button
              onClick={handleDismiss}
              className="p-1.5 rounded-full hover:bg-overlay-subtle transition-colors shrink-0"
              aria-label="Dismiss help banner"
            >
              <XIcon className="w-3.5 h-3.5 text-text-tertiary" />
            </button>
          </div>
        </m.div>
      )}
    </AnimatePresence>
  );
}
