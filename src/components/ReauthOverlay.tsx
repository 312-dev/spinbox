'use client';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

interface ReauthOverlayProps {
  spotifyClientId?: string;
  circleId?: string;
  reason?: 'token_expired' | 'app_invalid' | 'migrating';
}

export default function ReauthOverlay({ spotifyClientId, circleId, reason }: ReauthOverlayProps) {
  const params = new URLSearchParams({ returnTo: '/dashboard' });
  if (spotifyClientId) params.set('clientId', spotifyClientId);
  if (circleId) {
    params.set('circleId', circleId);
    params.set('circleAction', 'reauth');
  }
  const reauthUrl = `/api/auth/login?${params}`;

  const isAppIssue = reason === 'app_invalid' || reason === 'migrating';

  const title = isAppIssue ? 'Circle Paused' : 'Spotify Disconnected';
  const description =
    reason === 'app_invalid'
      ? "This circle's Spotify app has been disconnected. The circle host needs to reconnect it in Circle Settings."
      : reason === 'migrating'
        ? 'This circle is being reconnected. Please wait for the host to complete the process.'
        : 'Your Spotify session has expired or been revoked. Reconnect to continue using Swapify.';

  const showReconnectButton = reason !== 'app_invalid' && reason !== 'migrating';

  return (
    <AlertDialog open>
      <AlertDialogContent className="bg-[#1a1a1a]! border-white/10" size="sm">
        <AlertDialogHeader>
          <AlertDialogMedia className={isAppIssue ? 'bg-amber-500/20' : 'bg-red-500/20'}>
            <svg
              className={`w-8 h-8 ${isAppIssue ? 'text-amber-400' : 'text-red-400'}`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          </AlertDialogMedia>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          {showReconnectButton ? (
            <AlertDialogAction
              onClick={() => {
                globalThis.location.href = reauthUrl;
              }}
            >
              Reconnect Spotify
            </AlertDialogAction>
          ) : (
            <AlertDialogAction
              onClick={() => {
                globalThis.location.href = '/dashboard';
              }}
            >
              Go to Dashboard
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
