'use client';

import Link from 'next/link';
import { motion } from 'motion/react';
import { springs, STAGGER_DELAY } from '@/lib/motion';
import AlbumArt from '@/components/AlbumArt';
import { UserAvatar } from '@/components/ui/user-avatar';
import {
  formatTimeAgo,
  getEventDescription,
  getEventSubtext,
  getGroupDescription,
} from '@/lib/activity-utils';
import type { ActivityEvent } from '@/lib/activity-utils';

const MAX_PREVIEWS = 4;

function getEventBadge(type: ActivityEvent['type']) {
  switch (type) {
    case 'track_added':
      return (
        <svg className="w-2.5 h-2.5 text-black" fill="currentColor" viewBox="0 0 24 24">
          <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55C7.79 13 6 14.79 6 17s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z" />
        </svg>
      );
    case 'reaction':
      return <span className="text-[10px] leading-none">{'\u2764\uFE0F'}</span>;
    case 'member_joined':
    case 'circle_joined':
      return (
        <svg
          className="w-2.5 h-2.5 text-black"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          viewBox="0 0 24 24"
        >
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <line x1="19" y1="8" x2="19" y2="14" />
          <line x1="22" y1="11" x2="16" y2="11" />
        </svg>
      );
    case 'track_removed':
      return (
        <svg
          className="w-2.5 h-2.5 text-black"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          viewBox="0 0 24 24"
        >
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      );
    case 'track_completed':
      return (
        <svg
          className="w-2.5 h-2.5 text-black"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          viewBox="0 0 24 24"
        >
          <polyline points="20 6 9 17 4 12" />
        </svg>
      );
    case 'spinbox_created':
    case 'circle_created':
      return (
        <svg
          className="w-2.5 h-2.5 text-black"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          viewBox="0 0 24 24"
        >
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
      );
    default:
      return null;
  }
}

interface ActivityEventCardProps {
  event: ActivityEvent;
  index: number;
  isNew?: boolean;
  compact?: boolean;
  /** All events in this group (including the lead). When length > 1 the card renders grouped UI. */
  groupedEvents?: ActivityEvent[];
}

export default function ActivityEventCard({
  event,
  index,
  isNew,
  compact,
  groupedEvents,
}: ActivityEventCardProps) {
  const allEvents = groupedEvents ?? [event];
  const isGroup = allEvents.length > 1;
  const href = event.data.playlistId ? `/playlist/${event.data.playlistId}` : '/dashboard';
  const description = isGroup
    ? getGroupDescription(event.type, allEvents)
    : getEventDescription(event);

  // Track previews apply to added/removed events; for groups show a stacked list
  const isTrackEvent =
    event.type === 'track_added' ||
    event.type === 'track_removed' ||
    event.type === 'track_completed';

  if (compact) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...springs.gentle, delay: index * STAGGER_DELAY }}
      >
        <Link
          href={href}
          className="flex items-center gap-2.5 surface-card px-3 py-2.5 hover:bg-surface-raised active:scale-[0.99] transition-all"
        >
          {/* Avatar with badge */}
          <div className="relative shrink-0">
            <UserAvatar
              src={event.user.avatarUrl}
              name={event.user.displayName}
              size={32}
              className={
                event.user.avatarUrl
                  ? 'border border-(--c-border)'
                  : 'bg-linear-to-br from-brand/30 to-accent-green/30 text-xs font-semibold text-text-primary border border-(--c-border)'
              }
            />
            <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-accent-green flex items-center justify-center ring-1 ring-[--bg-surface]">
              <span className="scale-75">{getEventBadge(event.type)}</span>
            </div>
          </div>

          {/* Text */}
          <div className="flex-1 min-w-0">
            <p className="text-xs text-text-primary truncate">
              {event.type === 'track_completed' ? (
                <span className="text-text-tertiary">{description}</span>
              ) : (
                <>
                  <span className="font-semibold">{event.user.displayName}</span>{' '}
                  <span className="text-text-tertiary">{description}</span>
                </>
              )}
            </p>
          </div>

          {/* Timestamp + count badge + unread */}
          <div className="flex items-center gap-1.5 shrink-0">
            {isGroup && (
              <span className="text-[10px] font-mono font-semibold text-text-muted bg-(--c-surface) rounded-full px-1.5 py-0.5">
                {allEvents.length}
              </span>
            )}
            <span className="text-[11px] font-mono text-text-muted">
              {formatTimeAgo(new Date(event.timestamp))}
            </span>
            {isNew && <span className="w-1.5 h-1.5 rounded-full bg-accent-green shrink-0" />}
          </div>
        </Link>
      </motion.div>
    );
  }

  // Full card
  const visibleEvents = allEvents.slice(0, MAX_PREVIEWS);
  const overflow = allEvents.length - MAX_PREVIEWS;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...springs.gentle, delay: index * STAGGER_DELAY }}
    >
      <Link
        href={href}
        className="block surface-card p-4 hover:bg-surface-raised active:scale-[0.99] transition-all"
      >
        {/* Top row: avatar + name + timestamp */}
        <div className="flex items-start gap-3">
          <div className="relative shrink-0">
            <UserAvatar
              src={event.user.avatarUrl}
              name={event.user.displayName}
              size={40}
              className={
                event.user.avatarUrl
                  ? 'border-2 border-(--c-border)'
                  : 'bg-linear-to-br from-brand/30 to-accent-green/30 text-sm font-semibold text-text-primary border-2 border-(--c-border)'
              }
            />
            <div className="absolute -bottom-0.5 -right-0.5 w-[18px] h-[18px] rounded-full bg-accent-green flex items-center justify-center ring-2 ring-[--bg-surface]">
              {getEventBadge(event.type)}
            </div>
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-baseline justify-between gap-2">
              {event.type === 'track_completed' ? (
                <span className="text-sm text-text-tertiary truncate">{description}</span>
              ) : (
                <span className="text-sm font-semibold text-text-primary truncate">
                  {event.user.displayName}
                </span>
              )}
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-mono text-text-muted">
                  {formatTimeAgo(new Date(event.timestamp))}
                </span>
                {isNew && <span className="w-2 h-2 rounded-full bg-accent-green shrink-0" />}
              </div>
            </div>
            {event.type !== 'track_completed' && (
              <p className="text-sm text-text-tertiary mt-0.5">{description}</p>
            )}
          </div>
        </div>

        {/* Track previews */}
        {isTrackEvent && isGroup && (
          <div className="mt-3 ml-13 space-y-1.5">
            {visibleEvents.map((e) => (
              <div
                key={e.id}
                className="flex items-center gap-2.5 p-2 rounded-lg bg-(--c-surface) border border-(--c-border)"
              >
                {e.data.albumImageUrl ? (
                  <AlbumArt
                    src={e.data.albumImageUrl}
                    alt=""
                    className="w-8 h-8 rounded-md shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-md bg-surface-raised flex items-center justify-center shrink-0">
                    <svg
                      className="w-4 h-4 text-text-muted"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                    >
                      <path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6ZM10 19a2 2 0 1 1 0-4 2 2 0 0 1 0 4Z" />
                    </svg>
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-text-primary truncate leading-tight">
                    {e.data.trackName}
                  </p>
                  <p className="text-[11px] font-mono text-text-tertiary truncate">
                    {e.data.artistName}
                  </p>
                </div>
              </div>
            ))}
            {overflow > 0 && <p className="text-xs text-text-muted px-2">+{overflow} more</p>}
          </div>
        )}
        {isTrackEvent && !isGroup && event.data.trackName && (
          <div className="mt-3 ml-13 flex items-center gap-3 p-2.5 rounded-xl bg-(--c-surface) border border-(--c-border)">
            {event.data.albumImageUrl ? (
              <AlbumArt
                src={event.data.albumImageUrl}
                alt=""
                className="w-11 h-11 rounded-lg shrink-0"
              />
            ) : (
              <div className="w-11 h-11 rounded-lg bg-surface-raised flex items-center justify-center shrink-0">
                <svg className="w-5 h-5 text-text-muted" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6ZM10 19a2 2 0 1 1 0-4 2 2 0 0 1 0 4Z" />
                </svg>
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-text-primary truncate leading-tight">
                {event.data.trackName}
              </p>
              <p className="text-xs font-mono text-text-tertiary truncate mt-0.5">
                {getEventSubtext(event)}
              </p>
            </div>
            <svg
              className="w-4 h-4 text-text-muted shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
          </div>
        )}
      </Link>
    </motion.div>
  );
}
