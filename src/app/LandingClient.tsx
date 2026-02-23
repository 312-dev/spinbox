'use client';

import { useState } from 'react';
import { m } from 'motion/react';
import {
  GithubLogoIcon,
  GlobeIcon,
  EnvelopeIcon,
  PizzaIcon,
  PlusIcon,
  UserPlusIcon,
  InfoIcon,
} from '@phosphor-icons/react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { springs } from '@/lib/motion';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import SpotifySetupWizard from '@/components/SpotifySetupWizard';

import HeroVideoBackground from './landing/HeroVideoBackground';
import AnimatedPhoneSection from './landing/PhoneMockup';
import useWalkthroughController from './landing/useWalkthroughController';
import WalkthroughNarration from './landing/WalkthroughNarration';
import SpotifyIcon from './landing/SpotifyIcon';
import LandingHeader from './landing/LandingHeader';
import ContactModal from './landing/ContactModal';
import FeatureShowcase from './landing/FeatureShowcase';

export default function LandingClient() {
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

  const walkthrough = useWalkthroughController();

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
    <div className="min-h-dvh overflow-x-hidden flex flex-col">
      {/* Header bar */}
      <LandingHeader
        onContact={() => setShowContact(true)}
        onGetStarted={() => setShowGetStarted(true)}
      />

      {/* Hero -- full viewport, content at bottom */}
      <section className="relative min-h-dvh flex flex-col justify-end lg:justify-center overflow-clip">
        {/* Video background */}
        <HeroVideoBackground />

        {/* Overlay */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#081420]/80 via-[#081420]/85 to-[#0a0a0a]/95 sm:from-[#081420]/30 sm:via-[#081420]/40" />

        {/* Color glow layer */}
        <div className="landing-glow" />

        {/* Text content */}
        <div className="relative z-10 w-full pt-24 sm:pt-28 lg:pt-0">
          <div className="max-w-6xl mx-auto w-full px-5 sm:px-8 lg:py-12">
            <div className="flex flex-col text-center lg:text-left max-w-lg lg:max-w-xl mx-auto lg:mx-0">
              {/* Headline */}
              <h1 className="mb-5 sm:mb-6 leading-[0.92] order-2 lg:order-1">
                {[
                  {
                    text: 'Share the aux,',
                    className:
                      'font-heading text-[2.25rem] sm:text-5xl lg:text-6xl font-bold text-white',
                  },
                  {
                    text: 'keep the bops',
                    className:
                      'font-display text-[2.25rem] sm:text-5xl lg:text-6xl text-brand mt-1',
                  },
                ].map((line, i) => (
                  <span key={i} className="block overflow-clip pt-[0.05em] pb-[0.3em]">
                    <m.span
                      className={`block ${line.className}`}
                      initial={{ y: '110%' }}
                      animate={{ y: '0%' }}
                      transition={{
                        type: 'spring',
                        stiffness: 70,
                        damping: 18,
                        delay: 0.2 + i * 0.15,
                      }}
                    >
                      {line.text}
                    </m.span>
                  </span>
                ))}
              </h1>

              {/* Rotating subtitle */}
              <m.div
                className="order-3 lg:order-2"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ ...springs.gentle, delay: 0.6 }}
              >
                <WalkthroughNarration
                  currentStep={walkthrough.currentStep}
                  onGoToStep={walkthrough.goToStep}
                />
              </m.div>

              {/* CTAs -- hidden on mobile, shown on sm+ */}
              <m.div
                className="hidden sm:flex flex-col items-center lg:items-start gap-3 justify-center lg:justify-start order-1 lg:order-3 mb-8 lg:mb-0"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ ...springs.gentle, delay: 0.8 }}
              >
                <button
                  onClick={() => setShowGetStarted(true)}
                  className="btn-pill relative overflow-hidden bg-accent-green text-black hover:bg-accent-green/90 active:scale-[0.98] hover:scale-[1.02] transition-[transform,background-color] duration-200 font-heading glow-green btn-shimmer"
                  style={{ fontSize: '17px', padding: '13px 26px' }}
                >
                  <SpotifyIcon />
                  Get Started
                </button>
                <p className="text-sm text-white/50 drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">
                  Already have an account?{' '}
                  <button
                    onClick={() => setShowSignIn(true)}
                    className="text-white/70 hover:text-white underline underline-offset-2 decoration-white/30 hover:decoration-white/60 transition-colors"
                  >
                    Sign in
                  </button>
                </p>
              </m.div>
            </div>
          </div>
        </div>

        {/* Phone mockup */}
        <m.div
          className="relative flex justify-center items-start pt-2 sm:pt-8 lg:pt-0 lg:flex-none lg:absolute lg:top-0 lg:h-full lg:right-[12%] z-20 pointer-events-none lg:items-center overflow-hidden lg:overflow-visible max-h-[48vh] sm:max-h-[55vh] lg:max-h-none"
          initial={{ opacity: 0, y: 60 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...springs.gentle, delay: 0.4 }}
        >
          <AnimatedPhoneSection
            phase={walkthrough.phase}
            listenProgress={walkthrough.listenProgress}
            showOverlay={walkthrough.showOverlay}
            selectedEmoji={walkthrough.selectedEmoji}
            espressoVisible={walkthrough.espressoVisible}
          />
        </m.div>
      </section>

      {/* Feature showcase */}
      <FeatureShowcase onGetStarted={() => setShowGetStarted(true)} />

      {/* Footer */}
      <footer className="border-t border-glass-border">
        <div className="max-w-5xl mx-auto px-5 py-4 flex items-center justify-between gap-4">
          <p
            className="text-xs text-text-tertiary flex items-center gap-1.5"
            suppressHydrationWarning
          >
            &copy; {new Date().getFullYear()}{' '}
            <a
              href="https://312.dev"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-text-secondary transition-colors"
            >
              312.dev LLC
            </a>{' '}
            &middot; Made with <PizzaIcon className="inline-block w-3.5 h-3.5 mx-0.5 -mt-0.5" /> in
            Chicago
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    className="inline-flex items-center opacity-50 hover:opacity-100 transition-opacity cursor-default"
                    aria-label="Attributions"
                  >
                    <InfoIcon className="w-3.5 h-3.5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-xs text-center leading-relaxed">
                  Built on Spotify Web API. Icon by{' '}
                  <a
                    href="https://thenounproject.com/icon/share-song-7686374/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline"
                  >
                    S. Belalcazar Lareo
                  </a>
                  . Videos by{' '}
                  <a
                    href="https://www.pexels.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline"
                  >
                    Pexels
                  </a>
                  .
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </p>

          <div className="flex items-center gap-4 shrink-0">
            <a
              href="https://github.com/312-dev/swapify"
              target="_blank"
              rel="noopener noreferrer"
              className="text-text-tertiary hover:text-text-primary transition-colors"
              aria-label="GitHub repository"
              title="GitHub"
            >
              <GithubLogoIcon className="w-4 h-4" />
            </a>
            <a
              href="mailto:ope@312.dev"
              className="text-text-tertiary hover:text-text-primary transition-colors"
              aria-label="Email us"
              title="ope@312.dev"
            >
              <EnvelopeIcon className="w-4 h-4" />
            </a>
            <a
              href="https://312.dev"
              target="_blank"
              rel="noopener noreferrer"
              className="text-text-tertiary hover:text-text-primary transition-colors"
              aria-label="312.dev"
              title="312.dev"
            >
              <GlobeIcon className="w-4 h-4" />
            </a>
          </div>
        </div>
      </footer>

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
        <DialogContent className="bg-[var(--surface-elevated)] border-white/[0.08] backdrop-blur-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-text-primary">Get Started</DialogTitle>
            <DialogDescription className="sr-only">Start or join a Swaplist</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {/* Start a Swaplist */}
            <button
              onClick={() => {
                setShowGetStarted(false);
                setShowSetupWizard(true);
              }}
              className="w-full glass glass-hover rounded-xl p-4 text-left active:scale-[0.98] transition-transform group"
            >
              <div className="flex items-center gap-4">
                <div className="flex items-center justify-center w-10 h-10 rounded-full bg-brand/15 shrink-0">
                  <PlusIcon className="w-5 h-5 text-brand" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-lg font-semibold text-text-primary group-hover:text-brand transition-colors">
                    Start a Swaplist
                  </h3>
                  <p className="text-sm text-text-secondary mt-1">
                    Swap tracks with your crew and discover music together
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

            {/* Join a Swaplist */}
            <div className="w-full glass rounded-xl p-4">
              <div className="flex items-start gap-4 mb-3">
                <div className="flex items-center justify-center w-10 h-10 rounded-full bg-brand/15 shrink-0">
                  <UserPlusIcon className="w-5 h-5 text-brand" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-lg font-semibold text-text-primary mb-1">Join a Swaplist</h3>
                  <p className="text-sm text-text-secondary">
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
                  className="input-glass flex-1 text-sm"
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
                  {isResolving ? 'Looking up...' : 'Join'}
                </button>
              </div>
              {joinError && <p className="text-xs text-danger mt-2">{joinError}</p>}
              <p className="text-sm text-text-tertiary mt-2">
                Or open the invite link your host sent you directly
              </p>
            </div>

            {/* Divider + sign back in */}
            <div className="relative flex items-center gap-3 pt-1">
              <div className="flex-1 h-px bg-white/8" />
              <span className="text-xs text-text-tertiary uppercase tracking-wider">or</span>
              <div className="flex-1 h-px bg-white/8" />
            </div>
            <button
              onClick={() => {
                setShowGetStarted(false);
                setJoinCode('');
                setJoinError('');
                setShowSignIn(true);
              }}
              className="w-full text-center text-sm text-text-secondary hover:text-brand transition-colors py-1"
            >
              Already have an account? <span className="text-brand font-medium">Sign back in</span>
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
        <DialogContent className="bg-[var(--surface-elevated)] border-white/[0.08] backdrop-blur-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-text-primary">
              Sign in or sign up
            </DialogTitle>
            <DialogDescription className="sr-only">
              Find your existing account or create a new one
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-text-secondary">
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
              {isSignInLooking ? 'Looking up...' : 'Continue'}
            </button>
            {signInError && (
              <div className="mt-2 space-y-3">
                <p className="text-xs text-danger">{signInError}</p>
                <div className="glass rounded-lg p-3">
                  <p className="text-sm text-text-secondary mb-2.5">
                    Don&apos;t have an account yet? Start a Swaplist as a host.
                  </p>
                  <button
                    onClick={() => {
                      setShowSignIn(false);
                      setSignInQuery('');
                      setSignInError('');
                      setShowSetupWizard(true);
                    }}
                    className="btn-pill btn-pill-secondary w-full text-sm"
                  >
                    <PlusIcon className="w-4 h-4" />
                    Sign up as a host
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
