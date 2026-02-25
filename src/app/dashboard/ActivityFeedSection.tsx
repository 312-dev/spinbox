'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { m } from 'motion/react';
import {
  CaretRightIcon,
  PlaylistIcon,
  HeadphonesIcon,
  UserPlusIcon,
  PlusIcon,
  VinylRecordIcon,
} from '@phosphor-icons/react';
import { springs } from '@/lib/motion';
import ActivityEventCard from '@/components/ActivityEventCard';
import { groupActivityEvents } from '@/lib/activity-utils';
import type { ActivityEvent } from '@/lib/activity-utils';

/** Number of raw events to fetch per server request. */
const FETCH_SIZE = 20;
/** Number of grouped rows shown initially. */
const INITIAL_GROUPS = 3;
/** Number of grouped rows revealed per "load more" click. */
const MORE_GROUPS = 5;

interface ActivityFeedSectionProps {
  activeCircleId: string | null;
  /** Contextual hints so empty-state CTAs adapt to the user's situation. */
  context: {
    hasSpinboxes: boolean;
    totalTracks: number;
    totalUnplayed: number;
    circleMemberCount: number;
    firstPlaylistId: string | null;
  };
}

export default function ActivityFeedSection({ activeCircleId, context }: ActivityFeedSectionProps) {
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

    // Already have enough fetched groups -- just reveal more
    if (newCount <= allGroups.length) {
      setVisibleGroupCount(newCount);
      return;
    }

    // No more on server -- reveal what we have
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

  return (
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
          <CaretRightIcon className="w-3.5 h-3.5" />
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
        <EmptyFeedCtas context={context} />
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
                  className="w-full py-2 text-xs font-medium text-text-tertiary hover:text-text-secondary transition-colors rounded-xl glass hover:bg-overlay-subtle"
                >
                  {loadingMore ? 'Loading\u2026' : `Load ${loadCount} more`}
                </button>
              );
            })()}
        </div>
      )}
    </m.section>
  );
}

/* ---- Contextual empty-state CTAs ---- */

interface CtaRow {
  key: string;
  href: string;
  icon: React.ReactNode;
  iconBg: string;
  title: string;
  subtitle: string;
}

function getEmptyFeedHeadline(isSolo: boolean, hasSpinboxes: boolean): string {
  if (isSolo) return 'Your circle is just you for now \u2014 here\u2019s how to liven things up:';
  if (!hasSpinboxes) return 'Get started by setting up your first playlist:';
  return 'Things are quiet right now. Here\u2019s what to do next:';
}

function buildCtaList(context: ActivityFeedSectionProps['context']): CtaRow[] {
  const { hasSpinboxes, totalTracks, totalUnplayed, circleMemberCount, firstPlaylistId } = context;
  const isSolo = circleMemberCount <= 1;
  const playlistHref = firstPlaylistId ? `/playlist/${firstPlaylistId}` : '/playlists';
  const ctas: CtaRow[] = [];

  if (isSolo) {
    ctas.push({
      key: 'invite',
      href: '/profile',
      icon: <UserPlusIcon className="w-4 h-4 text-purple-400" />,
      iconBg: 'bg-purple-500/15',
      title: 'Invite friends to your circle',
      subtitle: 'Activity shows up once others join',
    });
  }

  if (!hasSpinboxes) {
    ctas.push({
      key: 'create',
      href: '/playlists?action=create',
      icon: <PlusIcon className="w-4 h-4 text-brand" />,
      iconBg: 'bg-brand/15',
      title: 'Create your first playlist',
      subtitle: 'Start a shared playlist with your circle',
    });
  }

  if (hasSpinboxes && totalTracks === 0) {
    ctas.push({
      key: 'add-tracks',
      href: playlistHref,
      icon: <PlaylistIcon className="w-4 h-4 text-brand" />,
      iconBg: 'bg-brand/15',
      title: 'Add tracks to a playlist',
      subtitle: 'Drop some songs for your crew',
    });
  }

  if (totalUnplayed > 0) {
    ctas.push({
      key: 'listen',
      href: playlistHref,
      icon: <HeadphonesIcon className="w-4 h-4 text-accent-green" />,
      iconBg: 'bg-accent-green/15',
      title: `${totalUnplayed} unplayed track${totalUnplayed === 1 ? '' : 's'} waiting`,
      subtitle: 'Listen and your activity shows up here',
    });
  }

  if (hasSpinboxes && totalTracks > 0 && totalUnplayed === 0) {
    ctas.push({
      key: 'react',
      href: playlistHref,
      icon: <VinylRecordIcon className="w-4 h-4 text-amber-400" />,
      iconBg: 'bg-amber-400/15',
      title: 'Swipe on tracks',
      subtitle: 'React to your crew\u2019s picks',
    });
  }

  if (!isSolo && circleMemberCount < 5) {
    ctas.push({
      key: 'invite-more',
      href: '/profile',
      icon: <UserPlusIcon className="w-4 h-4 text-purple-400" />,
      iconBg: 'bg-purple-500/15',
      title: 'Grow your circle',
      subtitle: 'More friends means more music to discover',
    });
  }

  return ctas;
}

function EmptyFeedCtas({ context }: { context: ActivityFeedSectionProps['context'] }) {
  const isSolo = context.circleMemberCount <= 1;
  const shown = buildCtaList(context).slice(0, 3);

  return (
    <div className="glass rounded-2xl p-5">
      <p className="text-sm text-text-secondary text-center mb-4">
        {getEmptyFeedHeadline(isSolo, context.hasSpinboxes)}
      </p>
      <div className="grid gap-2">
        {shown.map((cta) => (
          <Link
            key={cta.key}
            href={cta.href}
            className="flex items-center gap-3 rounded-xl px-3.5 py-3 bg-overlay-subtle hover:bg-overlay-hover transition-colors group"
          >
            <div
              className={`w-8 h-8 rounded-full ${cta.iconBg} flex items-center justify-center shrink-0`}
            >
              {cta.icon}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-text-primary">{cta.title}</p>
              <p className="text-xs text-text-tertiary">{cta.subtitle}</p>
            </div>
            <CaretRightIcon className="w-4 h-4 text-text-tertiary group-hover:text-text-secondary transition-colors shrink-0" />
          </Link>
        ))}
      </div>
    </div>
  );
}
