'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { m } from 'motion/react';
import type { Icon } from '@phosphor-icons/react';
import {
  SunHorizonIcon,
  SunIcon,
  MoonIcon,
  CaretRightIcon,
  PlusIcon,
  DownloadSimpleIcon,
} from '@phosphor-icons/react';
import { springs, STAGGER_DELAY } from '@/lib/motion';
import { extractColors, rgbaCss, darken } from '@/lib/color-extract';
import PlaylistCard from '@/components/PlaylistCard';
import type { PlaylistData } from '@/components/PlaylistCard';
import SpotifySetupWizard from '@/components/SpotifySetupWizard';
import ReauthOverlay from '@/components/ReauthOverlay';
import SpotlightTour from '@/components/SpotlightTour';
import NotificationPrompt from '@/components/NotificationPrompt';
import UnplayedTracksWidget from '@/components/UnplayedTracksWidget';
import UnplayedTracksModal from '@/components/UnplayedTracksModal';
import { PlayerProvider } from '@/hooks/usePlayerState';
import ActivityFeedSection from './ActivityFeedSection';
import ReactionsSection from './ReactionsSection';

interface HomeClientProps {
  playlists: PlaylistData[];
  userName: string;
  notifyPush: boolean;
  circles: Array<{
    id: string;
    name: string;
    imageUrl: string | null;
    spotifyClientId: string;
    inviteCode: string;
    maxMembers: number;
    role: string;
    memberCount: number;
    appStatus?: string;
    tokenStatus?: string;
    members: Array<{
      id: string;
      displayName: string;
      avatarUrl: string | null;
      role: string;
      joinedAt: string;
    }>;
  }>;
  activeCircleId: string | null;
  syncCircleId?: string | null;
  hasCompletedTour: boolean;
  reactionRecap: Array<{
    reactorName: string;
    reactorAvatar: string | null;
    reaction: string;
    trackName: string;
    albumImageUrl: string | null;
    playlistId: string;
    createdAt: string;
  }>;
}

function getGreeting(): { text: string; Icon: Icon; color: string } {
  const hour = new Date().getHours();
  // Gen Alpha hours: up until 3:30am, wake up around noon
  if (hour < 4) return { text: 'Good evening', Icon: MoonIcon, color: 'text-purple-400' };
  if (hour < 12) return { text: 'Good morning', Icon: SunHorizonIcon, color: 'text-orange-300' };
  if (hour < 17) return { text: 'Good afternoon', Icon: SunIcon, color: 'text-amber-400' };
  return { text: 'Good evening', Icon: MoonIcon, color: 'text-purple-400' };
}

export default function HomeClient({
  playlists,
  userName,
  notifyPush,
  circles,
  activeCircleId,
  syncCircleId,
  hasCompletedTour,
  reactionRecap,
}: HomeClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [greeting] = useState(() => getGreeting());

  // Show error toasts from URL params
  useEffect(() => {
    const error = searchParams.get('error');
    if (error === 'own_circle') {
      toast.error("You're the host of this circle — you can't join your own circle.");
      router.replace('/dashboard', { scroll: false });
    }
  }, [searchParams, router]);

  // Persist auto-defaulted circle to session on mount
  useEffect(() => {
    if (syncCircleId) {
      fetch('/api/circles/switch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ circleId: syncCircleId }),
      }).catch(() => {});
    }
  }, [syncCircleId]);

  // Tour state
  const [showTour, setShowTour] = useState(!hasCompletedTour);
  const [showSetupWizard, setShowSetupWizard] = useState(false);
  const [showUnplayedModal, setShowUnplayedModal] = useState(false);
  // Circle photo tint
  const activeCircle = circles.find((c) => c.id === activeCircleId) ?? null;

  // Detect circle health issues and trigger reauth overlay
  const { needsReauth, reauthReason } = useMemo(() => {
    if (!activeCircle) return { needsReauth: false, reauthReason: 'token_expired' as const };
    if (activeCircle.appStatus === 'invalid')
      return { needsReauth: true, reauthReason: 'app_invalid' as const };
    if (activeCircle.appStatus === 'migrating')
      return { needsReauth: true, reauthReason: 'migrating' as const };
    if (activeCircle.tokenStatus === 'needs_reauth')
      return { needsReauth: true, reauthReason: 'token_expired' as const };
    return { needsReauth: false, reauthReason: 'token_expired' as const };
  }, [activeCircle]);

  const [circleTint, setCircleTint] = useState('');
  const circleImageUrl = activeCircle?.imageUrl ?? null;

  useEffect(() => {
    let cancelled = false;
    if (!circleImageUrl) {
      queueMicrotask(() => {
        if (!cancelled) setCircleTint('');
      });
      return () => {
        cancelled = true;
      };
    }
    extractColors(circleImageUrl).then((colors) => {
      if (cancelled || !colors) return;
      const darkPrimary = darken(colors.primary, 0.35);
      const darkSecondary = darken(colors.secondary, 0.25);
      setCircleTint(
        [
          `radial-gradient(ellipse 130% 55% at 50% -5%, ${rgbaCss(darkPrimary, 0.55)} 0%, transparent 70%)`,
          `radial-gradient(ellipse 90% 45% at 85% 15%, ${rgbaCss(darkSecondary, 0.25)} 0%, transparent 55%)`,
          `radial-gradient(ellipse 70% 35% at 15% 25%, ${rgbaCss(colors.primary, 0.15)} 0%, transparent 45%)`,
        ].join(', ')
      );
    });
    return () => {
      cancelled = true;
    };
  }, [circleImageUrl]);

  // Sort playlists by most recent activity
  const sortedPlaylists = [...playlists]
    .filter((p) => p.isMember !== false)
    .sort(
      (a, b) => new Date(b.lastUpdatedAt ?? 0).getTime() - new Date(a.lastUpdatedAt ?? 0).getTime()
    )
    .slice(0, 8);

  // No circles at all -- user needs to create one
  if (circles.length === 0) {
    return (
      <div className="min-h-screen relative gradient-bg">
        <header className="relative z-1 px-5 pt-6 pb-4">
          <p className="text-base text-text-secondary flex items-center gap-1.5">
            {greeting?.Icon && <greeting.Icon className={`w-4 h-4 ${greeting.color}`} />}
            {greeting?.text},
          </p>
          <h1 className="text-3xl font-bold text-text-primary mt-1">Welcome to Spinbox</h1>
        </header>
        <div className="py-16 px-6 text-center">
          <svg
            className="w-16 h-16 text-text-tertiary mx-auto mb-4"
            viewBox="0 0 24 24"
            fill="currentColor"
          >
            <path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6ZM10 19a2 2 0 1 1 0-4 2 2 0 0 1 0 4Z" />
          </svg>
          <h2 className="text-xl font-semibold text-text-primary">Create Your Circle</h2>
          <p className="text-base text-text-secondary mt-2 mb-6">
            Connect your Spotify app to get started. You&apos;ll create a circle that friends can
            join.
          </p>
          <button onClick={() => setShowSetupWizard(true)} className="btn-pill btn-pill-primary">
            Get Started
          </button>
        </div>
        <SpotifySetupWizard isOpen={showSetupWizard} onClose={() => setShowSetupWizard(false)} />
      </div>
    );
  }

  return (
    <div className="min-h-screen relative gradient-bg">
      {/* Circle photo tint */}
      {circleTint && (
        <div
          className="absolute top-0 sm:-top-20 bottom-0 left-1/2 w-screen -translate-x-1/2 pointer-events-none z-0"
          aria-hidden="true"
          style={{ backgroundImage: circleTint }}
        />
      )}

      {/* Reauth overlay */}
      {needsReauth && (
        <ReauthOverlay
          spotifyClientId={activeCircle?.spotifyClientId}
          circleId={activeCircle?.id}
          reason={reauthReason}
        />
      )}

      {/* Greeting */}
      <m.header
        className="relative z-1 px-5 pt-4 pb-3"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...springs.gentle, delay: 0.08 }}
      >
        <h1 className="text-2xl font-bold text-text-primary flex items-center gap-2">
          {greeting?.Icon && <greeting.Icon className={`w-5 h-5 ${greeting.color}`} />}
          {greeting?.text}, {userName.split(' ')[0]}
        </h1>
      </m.header>

      <NotificationPrompt notifyPush={notifyPush} />

      {/* Activity feed section */}
      <ActivityFeedSection
        activeCircleId={activeCircleId}
        context={{
          hasSpinboxes: sortedPlaylists.length > 0,
          totalTracks: playlists.reduce((sum, p) => sum + p.activeTrackCount, 0),
          totalUnplayed: playlists.reduce((sum, p) => sum + p.unplayedCount, 0),
          circleMemberCount: activeCircle?.memberCount ?? 0,
          firstPlaylistId: sortedPlaylists[0]?.id ?? null,
        }}
      />

      {/* Reactions section */}
      <ReactionsSection reactionRecap={reactionRecap} />

      {/* Unplayed tracks widget + modal share player state */}
      <PlayerProvider>
        <m.section
          className="relative z-1 px-4 pt-2 pb-4"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...springs.gentle, delay: 0.18 }}
        >
          <UnplayedTracksWidget onShowAll={() => setShowUnplayedModal(true)} />
        </m.section>

        <UnplayedTracksModal
          isOpen={showUnplayedModal}
          onClose={() => setShowUnplayedModal(false)}
        />
      </PlayerProvider>

      {/* Playlists carousel / empty CTA */}
      <m.section
        className="relative z-1 pt-2 pb-8"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...springs.gentle, delay: 0.2 }}
      >
        {sortedPlaylists.length > 0 ? (
          <>
            <div className="flex items-center justify-between px-5 mb-3">
              <div>
                <h3 className="text-lg font-bold text-text-primary">Your Playlists</h3>
                <p className="text-xs text-text-tertiary mt-0.5">
                  Jump back in, the queue&apos;s waiting
                </p>
              </div>
              <Link
                href="/playlists"
                className="flex items-center gap-0.5 text-xs font-medium text-text-tertiary hover:text-text-secondary transition-colors"
              >
                Show all
                <CaretRightIcon className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="flex gap-3 overflow-x-auto scrollbar-none px-4 snap-x snap-mandatory">
              {sortedPlaylists.map((playlist, i) => (
                <m.div
                  key={playlist.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ ...springs.gentle, delay: 0.2 + i * STAGGER_DELAY }}
                >
                  <PlaylistCard playlist={playlist} variant="carousel" />
                </m.div>
              ))}
            </div>
          </>
        ) : (
          <div className="px-4">
            <div className="glass rounded-2xl p-5 text-center">
              <div className="w-12 h-12 rounded-full bg-brand/15 flex items-center justify-center mx-auto mb-3">
                <svg className="w-6 h-6 text-brand" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6ZM10 19a2 2 0 1 1 0-4 2 2 0 0 1 0 4Z" />
                </svg>
              </div>
              <h3 className="text-base font-semibold text-text-primary">
                {(activeCircle?.memberCount ?? 0) <= 1
                  ? 'Create a playlist and invite friends'
                  : 'Start your first playlist'}
              </h3>
              <p className="text-sm text-text-secondary mt-1 mb-4">
                {(activeCircle?.memberCount ?? 0) <= 1
                  ? 'Set up a shared playlist, then invite your crew to start swapping tracks.'
                  : 'Your circle is ready \u2014 create a shared playlist or import one from Spotify.'}
              </p>
              <div className="flex items-center justify-center gap-2">
                <Link href="/playlists?action=create" className="btn-pill btn-pill-primary text-sm">
                  <PlusIcon className="w-4 h-4" />
                  Create
                </Link>
                <Link
                  href="/playlists?action=import"
                  className="btn-pill btn-pill-secondary text-sm"
                >
                  <DownloadSimpleIcon className="w-4 h-4" />
                  Import
                </Link>
              </div>
            </div>
          </div>
        )}
      </m.section>

      {/* Spotlight onboarding tour */}
      {showTour && circles.length > 0 && <SpotlightTour onComplete={() => setShowTour(false)} />}
    </div>
  );
}
