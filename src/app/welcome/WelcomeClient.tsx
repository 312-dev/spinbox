'use client';

import { useState } from 'react';
import { PlusIcon, UserPlusIcon } from '@phosphor-icons/react';
import SpotifySetupWizard from '@/components/SpotifySetupWizard';
import { NotAuthorizedError } from '@/components/NotAuthorizedError';

interface WelcomeClientProps {
  error?: string;
  hostName?: string;
  clientId?: string;
}

export default function WelcomeClient({ error, hostName, clientId }: WelcomeClientProps) {
  const [showSetupWizard, setShowSetupWizard] = useState(false);

  // Join a Playlist
  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState('');
  const [isResolving, setIsResolving] = useState(false);

  // Sign back in
  const [signInQuery, setSignInQuery] = useState('');
  const [signInError, setSignInError] = useState('');
  const [isSignInLooking, setIsSignInLooking] = useState(false);

  async function handleJoinSubmit() {
    if (!joinCode.trim()) return;
    setIsResolving(true);
    setJoinError('');
    try {
      const res = await fetch(`/api/playlists/resolve?code=${encodeURIComponent(joinCode.trim())}`);
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Invalid invite code');
      }
      const data = await res.json();
      const trimmedCode = encodeURIComponent(joinCode.trim());
      if (data.type === 'circle') {
        window.location.href = `/circle/join?code=${trimmedCode}`;
      } else {
        window.location.href = `/playlist/join?code=${trimmedCode}`;
      }
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : 'Invalid invite code');
    } finally {
      setIsResolving(false);
    }
  }

  async function handleSignInLookup() {
    if (!signInQuery.trim()) return;
    setIsSignInLooking(true);
    setSignInError('');
    try {
      const res = await fetch(`/api/auth/lookup?q=${encodeURIComponent(signInQuery.trim())}`);
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'No account found');
      }
      const data = await res.json();
      const params = new URLSearchParams({
        clientId: data.spotifyClientId,
        circleId: data.circleId,
        circleAction: 'reauth',
        returnTo: '/dashboard',
      });
      window.location.href = `/api/auth/login?${params}`;
    } catch (err) {
      setSignInError(err instanceof Error ? err.message : 'Something went wrong');
      setIsSignInLooking(false);
    }
  }

  return (
    <div className="min-h-dvh gradient-bg-radial flex flex-col items-center justify-center px-5 py-10">
      {/* Logo */}
      <div className="mb-8 flex items-center justify-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/icons/spinbox-logo.svg"
          alt=""
          width={36}
          height={36}
          className="shrink-0 drop-shadow-[0_0_14px_rgba(56,104,144,0.35)]"
          aria-hidden="true"
        />
        <h1 className="text-3xl font-display text-text-primary tracking-tight">Spinbox</h1>
      </div>

      <div className="w-full max-w-sm space-y-3">
        {/* Error states from OAuth callback */}
        {error === 'not_authorized' && (
          <NotAuthorizedError hostName={hostName} clientId={clientId} />
        )}
        {error && error !== 'not_authorized' && (
          <div className="surface-card border-danger/30 p-4 text-sm text-danger text-center">
            {error === 'no_code' && 'Login was cancelled.'}
            {error === 'no_verifier' && 'Session expired. Please try again.'}
            {error === 'token_exchange' && 'Failed to connect to Spotify.'}
            {error === 'no_client_id' &&
              'No Spotify app Client ID was provided. Please use an invite link or set up a Spotify app first.'}
            {error === 'dev_mode_user_limit' &&
              'This app is in development mode and has reached its user limit. Contact the developer for access.'}
            {error === 'client_id_taken' &&
              'This Spotify Client ID is already registered to another circle.'}
            {![
              'no_code',
              'no_verifier',
              'token_exchange',
              'no_client_id',
              'dev_mode_user_limit',
              'client_id_taken',
            ].includes(error) && `Error: ${error}`}
          </div>
        )}

        {/* Start a Playlist */}
        <button
          onClick={() => setShowSetupWizard(true)}
          className="w-full surface-card hover:bg-surface-raised p-4 text-left active:scale-[0.98] transition-transform group"
        >
          <div className="flex items-center gap-4">
            <div className="flex items-center justify-center w-10 h-10 rounded-full bg-brand/15 shrink-0">
              <PlusIcon className="w-5 h-5 text-brand" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-base font-semibold text-text-primary group-hover:text-brand transition-colors">
                start a playlist
              </h3>
              <p className="text-sm text-text-secondary mt-0.5">
                Create a shared song inbox with your crew
              </p>
            </div>
            <svg
              className="w-5 h-5 text-text-tertiary group-hover:text-brand transition-colors shrink-0"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </div>
        </button>

        {/* Join a Playlist */}
        <div className="w-full surface-card p-4">
          <div className="flex items-start gap-4 mb-3">
            <div className="flex items-center justify-center w-10 h-10 rounded-full bg-brand/15 shrink-0">
              <UserPlusIcon className="w-5 h-5 text-brand" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-base font-semibold text-text-primary mb-0.5">join a playlist</h3>
              <p className="text-sm text-text-secondary">I have an invite link or code</p>
            </div>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={joinCode}
              onChange={(e) => {
                setJoinCode(e.target.value);
                setJoinError('');
              }}
              placeholder="Enter invite code"
              className="input-glass flex-1 text-sm"
              maxLength={10}
              enterKeyHint="go"
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              onKeyDown={(e) => e.key === 'Enter' && handleJoinSubmit()}
            />
            <button
              onClick={handleJoinSubmit}
              disabled={!joinCode.trim() || isResolving}
              className="btn-pill btn-pill-primary btn-pill-sm shrink-0 disabled:opacity-50"
            >
              {isResolving ? 'checking…' : 'join'}
            </button>
          </div>
          {joinError && <p className="text-xs text-danger mt-2">{joinError}</p>}
        </div>

        {/* Divider */}
        <div className="relative flex items-center gap-3 py-1">
          <div className="flex-1 h-px bg-overlay-hover" />
          <span className="text-xs text-text-tertiary uppercase tracking-wider">or</span>
          <div className="flex-1 h-px bg-overlay-hover" />
        </div>

        {/* Sign back in */}
        <div className="w-full surface-card p-4 space-y-3">
          <h3 className="text-base font-semibold text-text-primary">sign back in</h3>
          <input
            type="text"
            value={signInQuery}
            onChange={(e) => {
              setSignInQuery(e.target.value);
              setSignInError('');
            }}
            placeholder="Spotify username or email"
            className="input-glass w-full text-sm"
            onKeyDown={(e) => e.key === 'Enter' && handleSignInLookup()}
            autoComplete="username"
            enterKeyHint="go"
          />
          <button
            onClick={handleSignInLookup}
            disabled={!signInQuery.trim() || isSignInLooking}
            className="btn-pill btn-pill-primary w-full disabled:opacity-50"
          >
            {isSignInLooking ? 'looking up…' : 'continue'}
          </button>
          {signInError && (
            <div className="space-y-2">
              <p className="text-xs text-danger">{signInError}</p>
              <p className="text-xs text-text-tertiary">
                No account yet?{' '}
                <button
                  onClick={() => {
                    setSignInQuery('');
                    setSignInError('');
                    setShowSetupWizard(true);
                  }}
                  className="text-brand hover:text-brand-hover underline underline-offset-2 transition-colors"
                >
                  start a playlist
                </button>
              </p>
            </div>
          )}
        </div>
      </div>

      <SpotifySetupWizard isOpen={showSetupWizard} onClose={() => setShowSetupWizard(false)} />
    </div>
  );
}
