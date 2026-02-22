'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { m } from 'motion/react';
import { Sunrise, Sun, Moon, ChevronRight } from 'lucide-react';
import Image from 'next/image';
import { springs, STAGGER_DELAY } from '@/lib/motion';
import { extractColors, rgbaCss, darken } from '@/lib/color-extract';
import PlaylistCard from '@/components/PlaylistCard';
import type { PlaylistData } from '@/components/PlaylistCard';
import ActivityEventCard from '@/components/ActivityEventCard';
import SpotifySetupWizard from '@/components/SpotifySetupWizard';
import ReauthOverlay from '@/components/ReauthOverlay';
import SpotlightTour from '@/components/SpotlightTour';
import NotificationPrompt from '@/components/NotificationPrompt';
import { groupActivityEvents } from '@/lib/activity-utils';
import type { ActivityEvent } from '@/lib/activity-utils';
import UnplayedTracksWidget from '@/components/UnplayedTracksWidget';
import UnplayedTracksModal from '@/components/UnplayedTracksModal';
import { PlayerProvider } from '@/hooks/usePlayerState';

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

function getGreeting(): { text: string; Icon: typeof Sunrise; color: string } {
  const hour = new Date().getHours();
  // Gen Alpha hours: up until 3:30am, wake up around noon
  if (hour < 4) return { text: 'Good evening', Icon: Moon, color: 'text-purple-400' };
  if (hour < 12) return { text: 'Good morning', Icon: Sunrise, color: 'text-orange-300' };
  if (hour < 17) return { text: 'Good afternoon', Icon: Sun, color: 'text-amber-400' };
  return { text: 'Good evening', Icon: Moon, color: 'text-purple-400' };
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

  const [greeting, setGreeting] = useState<{
    text: string;
    Icon: typeof Sunrise;
    color: string;
  } | null>(null);
  useEffect(() => {
    setGreeting(getGreeting());
  }, []);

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
  const [needsReauth, setNeedsReauth] = useState(false);
  const [reauthReason, setReauthReason] = useState<'token_expired' | 'app_invalid' | 'migrating'>(
    'token_expired'
  );

  // Circle photo tint
  const activeCircle = circles.find((c) => c.id === activeCircleId) ?? null;

  // Detect circle health issues and trigger reauth overlay
  useEffect(() => {
    if (!activeCircle) return;
    if (activeCircle.appStatus === 'invalid') {
      setReauthReason('app_invalid');
      setNeedsReauth(true);
    } else if (activeCircle.appStatus === 'migrating') {
      setReauthReason('migrating');
      setNeedsReauth(true);
    } else if (activeCircle.tokenStatus === 'needs_reauth') {
      setReauthReason('token_expired');
      setNeedsReauth(true);
    } else {
      setNeedsReauth(false);
    }
  }, [activeCircle]);

  const [circleTint, setCircleTint] = useState('');
  const circleImageUrl = activeCircle?.imageUrl ?? null;

  useEffect(() => {
    if (!circleImageUrl) {
      setCircleTint('');
      return;
    }
    let cancelled = false;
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

  // Activity feed — client-side fetching scoped to circle
  const FETCH_SIZE = 20; // raw events per server request
  const INITIAL_GROUPS = 3; // grouped rows shown initially
  const MORE_GROUPS = 5; // grouped rows revealed per "load more"

  const [allFetchedEvents, setAllFetchedEvents] = useState<ActivityEvent[]>([]);
  const [activityLoading, setActivityLoading] = useState(true);
  const [fetchOffset, setFetchOffset] = useState(0);
  const [hasMoreFromServer, setHasMoreFromServer] = useState(true);
  const [visibleGroupCount, setVisibleGroupCount] = useState(INITIAL_GROUPS);
  const [loadingMore, setLoadingMore] = useState(false);

  const allGroups = groupActivityEvents(allFetchedEvents);
  const visibleGroups = allGroups.slice(0, visibleGroupCount);
  const hasMoreActivity = visibleGroupCount < allGroups.length || hasMoreFromServer;

  useEffect(() => {
    setActivityLoading(true);
    setAllFetchedEvents([]);
    setFetchOffset(0);
    setHasMoreFromServer(true);
    setVisibleGroupCount(INITIAL_GROUPS);
    const params = new URLSearchParams({ limit: String(FETCH_SIZE) });
    if (activeCircleId) params.set('circleId', activeCircleId);
    fetch(`/api/activity?${params}`)
      .then((res) => res.json())
      .then((data) => {
        const events: ActivityEvent[] = data.events || [];
        setAllFetchedEvents(events);
        setFetchOffset(events.length);
        setHasMoreFromServer(events.length >= FETCH_SIZE);
        setActivityLoading(false);
      })
      .catch(() => setActivityLoading(false));
  }, [activeCircleId]);

  async function loadMoreActivity() {
    if (loadingMore) return;
    const newCount = visibleGroupCount + MORE_GROUPS;

    // Already have enough fetched groups — just reveal more
    if (newCount <= allGroups.length) {
      setVisibleGroupCount(newCount);
      return;
    }

    // No more on server — reveal what we have
    if (!hasMoreFromServer) {
      setVisibleGroupCount(newCount);
      return;
    }

    // Fetch more raw events from server, then reveal
    setLoadingMore(true);
    const params = new URLSearchParams({ limit: String(FETCH_SIZE), offset: String(fetchOffset) });
    if (activeCircleId) params.set('circleId', activeCircleId);
    try {
      const res = await fetch(`/api/activity?${params}`);
      const data = await res.json();
      const newEvents: ActivityEvent[] = data.events || [];
      setAllFetchedEvents((prev) => [...prev, ...newEvents]);
      setFetchOffset((prev) => prev + newEvents.length);
      setHasMoreFromServer(newEvents.length >= FETCH_SIZE);
      setVisibleGroupCount(newCount);
    } catch {
      toast.error('Failed to load more activity');
    } finally {
      setLoadingMore(false);
    }
  }

  // Reaction colors
  const reactionMap: Record<string, { emoji: string; bg: string; border: string }> = {
    fire: { emoji: '\u{1F525}', bg: 'rgba(251,146,60,0.1)', border: 'rgba(251,146,60,0.15)' },
    heart: {
      emoji: '\u{2764}\u{FE0F}',
      bg: 'rgba(217,70,239,0.1)',
      border: 'rgba(217,70,239,0.15)',
    },
    thumbs_up: { emoji: '\u{1F44D}', bg: 'rgba(196,244,65,0.08)', border: 'rgba(196,244,65,0.12)' },
    thumbs_down: {
      emoji: '\u{1F44E}',
      bg: 'rgba(255,255,255,0.04)',
      border: 'rgba(255,255,255,0.08)',
    },
  };

  // Sort playlists by most recent activity
  const sortedPlaylists = [...playlists]
    .filter((p) => p.isMember !== false)
    .sort(
      (a, b) => new Date(b.lastUpdatedAt ?? 0).getTime() - new Date(a.lastUpdatedAt ?? 0).getTime()
    )
    .slice(0, 8);

  // No circles at all — user needs to create one
  if (circles.length === 0) {
    return (
      <div className="min-h-screen relative gradient-bg">
        <header className="relative z-1 px-5 pt-6 pb-4">
          <p className="text-base text-text-secondary flex items-center gap-1.5">
            {greeting?.Icon && <greeting.Icon className={`w-4 h-4 ${greeting.color}`} />}
            {greeting?.text},
          </p>
          <h1 className="text-3xl font-bold text-text-primary mt-1">Welcome to Swapify</h1>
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
      <m.section
        className="relative z-1 px-4 pt-2 pb-4"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...springs.gentle, delay: 0.1 }}
      >
        <div className="flex items-center justify-between px-1 mb-3">
          <div>
            <h3 className="text-lg font-bold text-text-primary">The Feed</h3>
            <p className="text-xs text-text-tertiary mt-0.5">What your circle&apos;s been up to</p>
          </div>
          <Link
            href="/activity"
            className="flex items-center gap-0.5 text-xs font-medium text-text-tertiary hover:text-text-secondary transition-colors"
          >
            See all
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {activityLoading ? (
          <div className="space-y-1.5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="glass rounded-xl px-3 py-2.5 flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full skeleton shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-3 skeleton w-48" />
                </div>
                <div className="h-3 skeleton w-10 shrink-0" />
              </div>
            ))}
          </div>
        ) : allFetchedEvents.length === 0 ? (
          <div className="text-center py-6">
            <p className="text-sm text-text-tertiary">No recent activity in this circle</p>
          </div>
        ) : (
          <div className="space-y-1.5">
            {visibleGroups.map((g, i) => (
              <ActivityEventCard
                key={g.leadEvent.id}
                event={g.leadEvent}
                index={i}
                compact
                groupedEvents={g.events}
              />
            ))}
            {hasMoreActivity &&
              (() => {
                const remaining = Math.max(0, allGroups.length - visibleGroupCount);
                const loadCount =
                  !hasMoreFromServer && remaining < MORE_GROUPS ? remaining : MORE_GROUPS;
                return (
                  <button
                    onClick={loadMoreActivity}
                    disabled={loadingMore}
                    className="w-full py-2 text-xs font-medium text-text-tertiary hover:text-text-secondary transition-colors rounded-xl glass hover:bg-white/6"
                  >
                    {loadingMore ? 'Loading…' : `Load ${loadCount} more`}
                  </button>
                );
              })()}
          </div>
        )}
      </m.section>

      {/* Reactions section — horizontal scroll */}
      {reactionRecap.length > 0 && (
        <m.section
          className="relative z-1 pt-2 pb-6"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...springs.gentle, delay: 0.15 }}
        >
          <div className="px-5 mb-3">
            <h3 className="text-lg font-bold text-text-primary">Hits Different</h3>
            <p className="text-xs text-text-tertiary mt-0.5">People are feeling your picks rn</p>
          </div>
          <div className="flex gap-3 overflow-x-auto scrollbar-none px-4">
            {reactionRecap.map((recap, i) => {
              const accent = reactionMap[recap.reaction] ?? {
                emoji: recap.reaction,
                bg: 'rgba(255,255,255,0.04)',
                border: 'rgba(255,255,255,0.08)',
              };
              return (
                <Link
                  key={i}
                  href={recap.playlistId ? `/playlist/${recap.playlistId}` : '#'}
                  className="shrink-0 rounded-2xl p-3.5 flex items-center gap-3 min-w-52 max-w-64 border"
                  style={{ background: accent.bg, borderColor: accent.border }}
                >
                  <div className="relative shrink-0">
                    {recap.albumImageUrl ? (
                      <Image
                        src={recap.albumImageUrl}
                        alt=""
                        width={48}
                        height={48}
                        className="w-12 h-12 rounded-lg shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-lg bg-white/10 shrink-0" />
                    )}
                    <span className="absolute -bottom-1.5 -right-1.5 text-xl leading-none drop-shadow-lg">
                      {accent.emoji}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-text-primary truncate">
                      {recap.reactorName}
                    </p>
                    <p className="text-xs text-text-tertiary truncate mt-0.5">{recap.trackName}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </m.section>
      )}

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

      {/* Swaplists carousel */}
      {sortedPlaylists.length > 0 && (
        <m.section
          className="relative z-1 pt-2 pb-8"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...springs.gentle, delay: 0.2 }}
        >
          <div className="flex items-center justify-between px-5 mb-3">
            <div>
              <h3 className="text-lg font-bold text-text-primary">Your Swaplists</h3>
              <p className="text-xs text-text-tertiary mt-0.5">
                Jump back in, the queue&apos;s waiting
              </p>
            </div>
            <Link
              href="/swaplists"
              className="flex items-center gap-0.5 text-xs font-medium text-text-tertiary hover:text-text-secondary transition-colors"
            >
              Show all
              <ChevronRight className="w-3.5 h-3.5" />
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
        </m.section>
      )}

      {/* Spotlight onboarding tour */}
      {showTour && circles.length > 0 && <SpotlightTour onComplete={() => setShowTour(false)} />}
    </div>
  );
}
