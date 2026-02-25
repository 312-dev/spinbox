'use client';

import { useState } from 'react';
import { PlusIcon, UserPlusIcon } from '@phosphor-icons/react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import SpotifySetupWizard from '@/components/SpotifySetupWizard';

import type { ChartAlbum } from '@/lib/charts';
import LandingNav from './landing/LandingNav';
import HeroSection from './landing/HeroSection';
import MarqueeBand from './landing/MarqueeBand';
import FeatureStrip from './landing/FeatureStrip';
import CTAFooter from './landing/CTAFooter';
import ContactModal from './landing/ContactModal';

interface LandingClientProps {
  albums: ChartAlbum[];
}

export default function LandingClient({ albums }: LandingClientProps) {
  const [showGetStarted, setShowGetStarted] = useState(false);
  const [showSetupWizard, setShowSetupWizard] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState('');
  const [isResolving, setIsResolving] = useState(false);
  const [showSignIn, setShowSignIn] = useState(false);
  const [signInQuery, setSignInQuery] = useState('');
  const [signInError, setSignInError] = useState('');
  const [isSignInLooking, setIsSignInLooking] = useState(false);
  const [showContact, setShowContact] = useState(false);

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
    <div
      className="min-h-dvh overflow-x-hidden flex flex-col"
      style={{ background: 'var(--c-bg)' }}
    >
      {/* Navigation */}
      <LandingNav onContact={() => setShowContact(true)} />

      {/* Above-fold wrapper — hero fills remaining viewport height */}
      <div className="flex flex-col md:h-svh">
        {/* Spacer for fixed nav */}
        <div className="h-[76px] shrink-0 md:hidden" />

        {/* Hero */}
        <HeroSection
          albums={albums}
          onGetStarted={() => setShowGetStarted(true)}
          onSignIn={() => setShowSignIn(true)}
        />

        {/* Marquee ticker */}
        <MarqueeBand />

        {/* 3 color columns */}
        <FeatureStrip />
      </div>

      {/* CTA + Footer */}
      <CTAFooter
        onGetStarted={() => setShowGetStarted(true)}
        onContact={() => setShowContact(true)}
      />

      {/* Get Started dialog */}
      <Dialog
        open={showGetStarted}
        onOpenChange={(open) => {
          if (!open) {
            setShowGetStarted(false);
            setJoinCode('');
            setJoinError('');
          }
        }}
      >
        <DialogContent className="bg-surface-raised border-(--c-border) backdrop-blur-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-2xl font-extrabold text-foreground">
              get started
            </DialogTitle>
            <DialogDescription className="sr-only">Start or join a playlist</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {/* Start a Playlist */}
            <button
              onClick={() => {
                setShowGetStarted(false);
                setShowSetupWizard(true);
              }}
              className="w-full surface-card hover:bg-surface-raised p-4 text-left active:scale-[0.97] transition-transform group"
            >
              <div className="flex items-center gap-4">
                <div className="flex items-center justify-center w-10 h-10 rounded-full bg-brand/15 shrink-0">
                  <PlusIcon className="w-5 h-5 text-brand" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-lg font-extrabold text-foreground group-hover:text-brand transition-colors">
                    start a playlist
                  </h3>
                  <p className="text-base text-(--c-text-muted) mt-1">
                    Swap tracks with your crew and discover music together
                  </p>
                </div>
                <svg
                  className="w-5 h-5 text-(--c-text-subtle) group-hover:text-brand transition-colors shrink-0"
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
                  <h3 className="text-lg font-extrabold text-foreground mb-1">join a playlist</h3>
                  <p className="text-base text-(--c-text-muted)">
                    I have an invite link or code from a friend
                  </p>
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
                  className="input-glass flex-1 text-base font-mono tracking-wider"
                  maxLength={10}
                  enterKeyHint="go"
                  autoComplete="off"
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                />
                <button
                  onClick={handleJoinSubmit}
                  disabled={!joinCode.trim() || isResolving}
                  className="btn-pill btn-pill-primary btn-pill-sm shrink-0 disabled:opacity-50"
                >
                  {isResolving ? 'looking up...' : 'join'}
                </button>
              </div>
              {joinError && <p className="text-sm text-danger mt-2">{joinError}</p>}
              <p className="text-base text-(--c-text-subtle) mt-2">
                Or open the invite link your host sent you directly
              </p>
            </div>

            {/* Divider + sign back in */}
            <div className="relative flex items-center gap-3 pt-1">
              <div className="flex-1 h-px" style={{ background: 'var(--c-border)' }} />
              <span className="font-mono text-[11px] tracking-[0.10em] uppercase text-(--c-text-subtle)">
                or
              </span>
              <div className="flex-1 h-px" style={{ background: 'var(--c-border)' }} />
            </div>
            <button
              onClick={() => {
                setShowGetStarted(false);
                setJoinCode('');
                setJoinError('');
                setShowSignIn(true);
              }}
              className="w-full text-center text-base text-(--c-text-muted) hover:text-brand transition-colors py-1"
            >
              already have an account?{' '}
              <span className="text-brand font-semibold">sign back in</span>
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Setup Wizard for hosts */}
      <SpotifySetupWizard isOpen={showSetupWizard} onClose={() => setShowSetupWizard(false)} />

      {/* Sign back in dialog */}
      <Dialog
        open={showSignIn}
        onOpenChange={(open) => {
          if (!open) {
            setShowSignIn(false);
            setSignInQuery('');
            setSignInError('');
          }
        }}
      >
        <DialogContent className="bg-surface-raised border-(--c-border) backdrop-blur-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-2xl font-extrabold text-foreground">
              sign in or sign up
            </DialogTitle>
            <DialogDescription className="sr-only">
              Find your existing account or create a new one
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-base text-(--c-text-muted)">
              Enter your Spotify username or email to find your account, or get started as a new
              host.
            </p>
            <input
              type="text"
              value={signInQuery}
              onChange={(e) => {
                setSignInQuery(e.target.value);
                setSignInError('');
              }}
              placeholder="Spotify username or email"
              className="input-glass w-full"
              onKeyDown={(e) => e.key === 'Enter' && handleSignInLookup()}
              autoComplete="username"
              enterKeyHint="go"
            />
            <button
              onClick={handleSignInLookup}
              disabled={!signInQuery.trim() || isSignInLooking}
              className="btn-pill btn-pill-primary w-full disabled:opacity-50"
            >
              {isSignInLooking ? 'looking up...' : 'continue'}
            </button>
            {signInError && (
              <div className="mt-2 space-y-3">
                <p className="text-sm text-danger">{signInError}</p>
                <div className="surface-card p-3">
                  <p className="text-base text-(--c-text-muted) mb-2.5">
                    Don&apos;t have an account yet? Start a playlist as a host.
                  </p>
                  <button
                    onClick={() => {
                      setShowSignIn(false);
                      setSignInQuery('');
                      setSignInError('');
                      setShowSetupWizard(true);
                    }}
                    className="btn-pill btn-pill-secondary w-full text-base"
                  >
                    <PlusIcon className="w-4 h-4" />
                    sign up as a host
                  </button>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Contact modal */}
      <ContactModal open={showContact} onOpenChange={setShowContact} />
    </div>
  );
}
