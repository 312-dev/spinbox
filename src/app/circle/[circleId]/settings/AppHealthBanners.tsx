'use client';

import { m } from 'motion/react';
import { WarningIcon, ArrowsClockwiseIcon } from '@phosphor-icons/react';
import { springs } from '@/lib/motion';

interface AppHealthBannersProps {
  appStatus: string;
  isHost: boolean;
  spotifyClientId: string;
  circleId: string;
  newClientId: string;
  onNewClientIdChange: (value: string) => void;
  isMigrating: boolean;
  onStartMigration: () => void;
}

export default function AppHealthBanners({
  appStatus,
  isHost,
  spotifyClientId,
  circleId,
  newClientId,
  onNewClientIdChange,
  isMigrating,
  onStartMigration,
}: AppHealthBannersProps) {
  if (appStatus === 'invalid' && isHost) {
    return (
      <m.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={springs.gentle}
        className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 mb-4"
      >
        <div className="flex items-start gap-3">
          <WarningIcon className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-red-300">Spotify App Disconnected</p>
            <p className="text-xs text-red-300/70 mt-1">
              This circle&apos;s Spotify app is no longer responding. Enter a new Client ID from
              your Spotify Developer Dashboard to reconnect.
            </p>
            <div className="mt-3 space-y-2">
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
                {isMigrating ? 'Starting...' : 'Reconnect with New App'}
              </button>
            </div>
          </div>
        </div>
      </m.div>
    );
  }

  if (appStatus === 'invalid' && !isHost) {
    return (
      <m.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={springs.gentle}
        className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-4 mb-4"
      >
        <div className="flex items-start gap-3">
          <WarningIcon className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-sm font-semibold text-amber-300">Circle Paused</p>
            <p className="text-xs text-amber-300/70 mt-1">
              This circle&apos;s Spotify app has been disconnected. The host needs to reconnect it.
            </p>
          </div>
        </div>
      </m.div>
    );
  }

  if (appStatus === 'migrating') {
    return (
      <m.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={springs.gentle}
        className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-4 mb-4"
      >
        <div className="flex items-start gap-3">
          <ArrowsClockwiseIcon className="w-5 h-5 text-amber-400 shrink-0 mt-0.5 animate-spin" />
          <div className="flex-1">
            <p className="text-sm font-semibold text-amber-300">Reconnecting</p>
            <p className="text-xs text-amber-300/70 mt-1">
              {isHost
                ? 'Complete the Spotify reconnection to restore this circle.'
                : 'The host is reconnecting this circle. Please wait.'}
            </p>
            {isHost && (
              <a
                href={`/api/auth/login?clientId=${encodeURIComponent(spotifyClientId)}&circleAction=reauth&circleId=${encodeURIComponent(circleId)}&returnTo=${encodeURIComponent('/circle/' + circleId + '/settings')}`}
                className="btn-pill btn-pill-primary inline-block text-sm mt-3"
              >
                Reconnect with Spotify
              </a>
            )}
          </div>
        </div>
      </m.div>
    );
  }

  return null;
}
