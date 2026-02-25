'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { springs } from '@/lib/motion';
import { useUnreadActivity } from '@/components/UnreadActivityProvider';
import { ActivityIcon, type ActivityIconHandle } from '@/components/ui/activity';
import { groupByDate, groupActivityEvents } from '@/lib/activity-utils';
import type { ActivityEvent } from '@/lib/activity-utils';
import ActivityEventCard from '@/components/ActivityEventCard';

const LAST_VISIT_KEY = 'spinbox_last_activity_visit';

function ActivityRecap({
  count,
  latestEvent,
}: {
  count: number;
  latestEvent?: ActivityEvent | null;
}) {
  if (count <= 0) return null;

  return (
    <motion.div
      className="mx-4 mb-6 rounded-2xl overflow-hidden"
      initial={{ opacity: 0, y: -8, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -8, scale: 0.97 }}
      transition={springs.gentle}
    >
      <div className="relative px-4 py-3.5 bg-accent-green/[0.08] border border-accent-green/[0.12] rounded-2xl">
        {/* Subtle lime glow */}
        <div className="absolute inset-0 rounded-2xl bg-gradient-to-r from-accent-green/[0.04] to-transparent pointer-events-none" />
        <div className="relative flex items-center gap-3">
          {/* Animated count badge */}
          <div className="w-10 h-10 rounded-full bg-accent-green/15 flex items-center justify-center shrink-0">
            <span className="text-lg font-bold text-accent-green">{count}</span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-text-primary">
              {count} new {count === 1 ? 'update' : 'updates'} since your last visit
            </p>
            {latestEvent && (
              <p className="text-xs text-text-tertiary truncate mt-0.5">
                Latest: <span className="text-text-secondary">{latestEvent.user.displayName}</span>{' '}
                added {latestEvent.data.trackName}
              </p>
            )}
          </div>
          {/* Chevron */}
          <svg
            className="w-4 h-4 text-accent-green/50 shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m9 18 6-6-6-6" />
          </svg>
        </div>
      </div>
    </motion.div>
  );
}

export default function ActivityClient() {
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [newCount, setNewCount] = useState(0);
  const { markRead } = useUnreadActivity();
  const activityIconRef = useRef<ActivityIconHandle>(null);

  useEffect(() => {
    fetch('/api/activity')
      .then((res) => res.json())
      .then((data) => {
        const loadedEvents: ActivityEvent[] = data.events || [];
        setEvents(loadedEvents);
        setLoading(false);

        // Compute recap count from localStorage
        try {
          const lastVisit = localStorage.getItem(LAST_VISIT_KEY);
          if (lastVisit) {
            const lastVisitTime = new Date(lastVisit).getTime();
            const count = loadedEvents.filter(
              (e) => new Date(e.timestamp).getTime() > lastVisitTime
            ).length;
            setNewCount(count);
          }
          // Preserve previous visit for unread dot indicators
          if (lastVisit) {
            localStorage.setItem(LAST_VISIT_KEY + '_prev', lastVisit);
          }
          localStorage.setItem(LAST_VISIT_KEY, new Date().toISOString());
        } catch {
          // localStorage unavailable (SSR, private browsing, etc.)
        }
      })
      .catch(() => setLoading(false));
    markRead();
  }, [markRead]);

  useEffect(() => {
    if (!loading && events.length === 0) {
      // Delay so the parent fade-in (0.1s + spring) completes before the draw animation plays
      const timer = setTimeout(() => {
        activityIconRef.current?.startAnimation();
      }, 400);
      return () => clearTimeout(timer);
    }
  }, [loading, events.length]);

  const grouped = groupByDate(events);

  // Determine which events are "new" (since last visit) for unread indicators
  const [lastVisitTime] = useState<number | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const stored = localStorage.getItem(LAST_VISIT_KEY + '_prev');
      return stored ? new Date(stored).getTime() : null;
    } catch {
      return null;
    }
  });
  const isNew = (event: ActivityEvent) => {
    if (!lastVisitTime) return false;
    return new Date(event.timestamp).getTime() > lastVisitTime;
  };

  // Find the latest new event for the recap preview
  const latestNewEvent = events.length > 0 && newCount > 0 ? events[0] : null;

  return (
    <div className="min-h-screen">
      <motion.div
        className="px-5 pt-8 pb-5"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...springs.gentle, delay: 0.05 }}
      >
        <h1 className="text-3xl font-bold text-text-primary">activity</h1>
        <p className="text-sm text-text-secondary mt-1">Recent updates across your playlists</p>
      </motion.div>

      {loading ? (
        <div className="px-4 space-y-3 loading-delayed">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="surface-card rounded-2xl p-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full skeleton shrink-0" />
                <div className="flex-1 space-y-2.5">
                  <div className="flex justify-between">
                    <div className="h-3.5 skeleton w-32" />
                    <div className="h-3 skeleton w-12" />
                  </div>
                  <div className="h-3 skeleton w-48" />
                  <div className="flex items-center gap-3 mt-2 p-2.5 rounded-xl bg-(--c-surface)">
                    <div className="w-11 h-11 rounded-lg skeleton shrink-0" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-3 skeleton w-28" />
                      <div className="h-2.5 skeleton w-20" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : events.length === 0 ? (
        <motion.div
          className="text-center py-16 px-6"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...springs.gentle, delay: 0.1 }}
        >
          <ActivityIcon
            ref={activityIconRef}
            size={64}
            className="text-text-tertiary w-fit mx-auto mb-4"
          />
          <h2 className="text-xl font-semibold text-text-primary">no activity yet</h2>
          <p className="text-sm text-text-secondary mt-2">
            Activity from your playlists will show up here.
          </p>
        </motion.div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...springs.gentle, delay: 0.1 }}
        >
          <AnimatePresence>
            {newCount > 0 && <ActivityRecap count={newCount} latestEvent={latestNewEvent} />}
          </AnimatePresence>
          <div className="px-4">
            {grouped.map((group) => (
              <div key={group.label} className="mb-8">
                {/* Section header */}
                <div className="flex items-center gap-2.5 px-1 mb-3">
                  <span className="text-[11px] font-mono font-semibold uppercase tracking-[0.08em] text-text-secondary">
                    {group.label}
                  </span>
                  <span className="text-[11px] font-mono font-medium text-text-muted">
                    {group.events.length}
                  </span>
                  <div className="flex-1 h-px bg-(--c-border)" />
                </div>

                {/* Event cards */}
                <div className="space-y-3">
                  {groupActivityEvents(group.events).map((g, i) => (
                    <ActivityEventCard
                      key={g.leadEvent.id}
                      event={g.leadEvent}
                      index={i}
                      isNew={isNew(g.leadEvent)}
                      groupedEvents={g.events}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      )}
    </div>
  );
}
