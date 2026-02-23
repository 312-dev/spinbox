'use client';

import { useState } from 'react';
import { m } from 'motion/react';
import { ArrowSquareOutIcon, CaretDownIcon } from '@phosphor-icons/react';
import { springs, STAGGER_DELAY } from '@/lib/motion';

interface SpotifyAppSectionProps {
  spotifyClientId: string;
  appStatus: string;
  newClientId: string;
  onNewClientIdChange: (value: string) => void;
  isMigrating: boolean;
  onStartMigration: () => void;
}

export default function SpotifyAppSection({
  spotifyClientId,
  appStatus,
  newClientId,
  onNewClientIdChange,
  isMigrating,
  onStartMigration,
}: SpotifyAppSectionProps) {
  const [showChangeApp, setShowChangeApp] = useState(false);

  return (
    <>
      {/* Spotify Developer Dashboard link */}
      <m.a
        href={`https://developer.spotify.com/dashboard/${spotifyClientId}/users`}
        target="_blank"
        rel="noopener noreferrer"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...springs.gentle, delay: STAGGER_DELAY * 5 }}
        className="w-full glass rounded-xl p-3 flex items-center gap-3 active:scale-[0.98] transition-transform mt-6"
      >
        <ArrowSquareOutIcon className="w-4 h-4 text-text-tertiary shrink-0" />
        <span className="text-xs text-text-tertiary">Spotify Developer Dashboard</span>
      </m.a>

      {/* Change Spotify App (only when active) */}
      {appStatus === 'active' && (
        <m.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...springs.gentle, delay: STAGGER_DELAY * 5.5 }}
          className="mt-4"
        >
          <button
            type="button"
            onClick={() => setShowChangeApp(!showChangeApp)}
            className="w-full flex items-center justify-between text-xs text-text-tertiary hover:text-text-secondary transition-colors py-2"
          >
            <span>Change Spotify App</span>
            <CaretDownIcon
              className={`w-3.5 h-3.5 transition-transform ${showChangeApp ? 'rotate-180' : ''}`}
            />
          </button>
          {showChangeApp && (
            <div className="glass rounded-xl p-4 mt-1 space-y-3">
              <p className="text-xs text-text-tertiary leading-relaxed">
                All members will need to re-authenticate after switching. Make sure you&apos;ve
                added everyone to the new app first.
              </p>
              <input
                type="text"
                value={newClientId}
                onChange={(e) => onNewClientIdChange(e.target.value)}
                placeholder="New Spotify Client ID"
                className="input-glass w-full text-sm"
                autoComplete="off"
              />
              <button
                type="button"
                onClick={onStartMigration}
                disabled={isMigrating || !newClientId.trim()}
                className="btn-pill btn-pill-primary w-full text-sm disabled:opacity-50"
              >
                {isMigrating ? 'Starting...' : 'Switch App'}
              </button>
            </div>
          )}
        </m.div>
      )}
    </>
  );
}
