'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { m } from 'motion/react';
import { CaretRightIcon } from '@phosphor-icons/react';
import { springs, STAGGER_DELAY } from '@/lib/motion';
import AlbumArt from '@/components/AlbumArt';
import { SkeletonRows } from '@/components/ui/skeleton-row';
import { UserAvatar } from '@/components/ui/user-avatar';
import { formatTimeAgo, getEventDescription, getEventSubtext } from '@/lib/activity-utils';
import type { ActivityEvent } from '@/lib/activity-utils';

export default function ActivitySnippet() {
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/activity?limit=5')
      .then((res) => res.json())
      .then((data) => {
        setEvents(data.events || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (!loading && events.length === 0) return null;

  return (
    <m.section
      className="relative z-1 px-4 pt-6 pb-2"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...springs.gentle, delay: 0.15 }}
    >
      <div className="flex items-center justify-between px-1 mb-2">
        <h3 className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider">
          Recent Activity
        </h3>
        <Link
          href="/activity"
          className="flex items-center gap-0.5 text-xs font-medium text-text-tertiary hover:text-text-secondary transition-colors"
        >
          See all
          <CaretRightIcon className="w-3.5 h-3.5" />
        </Link>
      </div>

      {loading ? (
        <div className="space-y-1">
          <SkeletonRows count={3} variant="activity" />
        </div>
      ) : (
        <div className="space-y-0.5">
          {events.map((event, i) => {
            const href = event.data.playlistId
              ? `/playlist/${event.data.playlistId}`
              : '/dashboard';
            const showAlbumArt = event.type === 'track_added' && event.data.albumImageUrl;

            return (
              <m.div
                key={event.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ ...springs.gentle, delay: i * STAGGER_DELAY }}
              >
                <Link
                  href={href}
                  className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-white/[0.03] transition-colors"
                >
                  {/* User avatar */}
                  <UserAvatar
                    src={event.user.avatarUrl}
                    name={event.user.displayName}
                    size={36}
                    className={
                      event.user.avatarUrl ? 'shrink-0' : 'text-sm text-text-secondary shrink-0'
                    }
                  />

                  {/* Event text */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-text-primary">
                      <span className="font-semibold">{event.user.displayName}</span>{' '}
                      {getEventDescription(event)}
                    </p>
                    <p className="text-xs text-text-tertiary truncate">
                      {getEventSubtext(event)} · {formatTimeAgo(new Date(event.timestamp))}
                    </p>
                  </div>

                  {/* Album art for track events */}
                  {showAlbumArt && (
                    <AlbumArt
                      src={event.data.albumImageUrl!}
                      alt=""
                      className="w-9 h-9 rounded-lg shrink-0"
                    />
                  )}
                </Link>
              </m.div>
            );
          })}
        </div>
      )}
    </m.section>
  );
}
