'use client';

import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { m, AnimatePresence } from 'motion/react';
import { ChevronRight, X, ExternalLink } from 'lucide-react';
import { springs, STAGGER_DELAY } from '@/lib/motion';
import { useUnreadActivity } from '@/components/UnreadActivityProvider';
import AlbumArt from '@/components/AlbumArt';
import AllActivityModal from '@/components/AllActivityModal';
import {
  formatTimeAgo,
  getEventRingColor,
  getEventTextColor,
  getEventBgAccent,
  getEventLabel,
  getDetailDescription,
} from '@/components/activity-feed-utils';
import type { ActivityEvent } from '@/lib/activity-utils';

// --- Bubble (horizontal scroll item) ---

function EventBubble({
  event,
  index,
  onSelect,
}: Readonly<{ event: ActivityEvent; index: number; onSelect: (e: ActivityEvent) => void }>) {
  const ringColor = getEventRingColor(event.type);
  const textColor = getEventTextColor(event.type);
  const label = getEventLabel(event);
  const firstName = event.user.displayName.split(' ')[0];
  const isRemoved = event.type === 'track_removed';
  const showAlbumArt = event.type === 'track_added' && event.data.albumImageUrl;

  return (
    <m.div
      initial={{ opacity: 0, scale: 0.85 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ ...springs.gentle, delay: index * STAGGER_DELAY }}
      className="shrink-0"
    >
      <button
        onClick={() => onSelect(event)}
        className={`flex flex-col items-center gap-1 w-[68px] ${isRemoved ? 'opacity-50' : ''}`}
      >
        <div className="relative">
          {showAlbumArt ? (
            <Image
              src={event.data.albumImageUrl!}
              alt=""
              width={48}
              height={48}
              className={`w-12 h-12 rounded-2xl object-cover ring-2 ${ringColor}`}
            />
          ) : event.user.avatarUrl ? (
            <Image
              src={event.user.avatarUrl}
              alt={event.user.displayName}
              width={48}
              height={48}
              className={`w-12 h-12 rounded-full object-cover ring-2 ${ringColor}`}
            />
          ) : (
            <div
              className={`w-12 h-12 rounded-full bg-white/10 ring-2 ${ringColor} flex items-center justify-center text-base font-semibold text-text-secondary`}
            >
              {event.user.displayName[0]}
            </div>
          )}
          {label.emoji && (
            <span className="absolute -bottom-1 -right-1 text-xs leading-none bg-[var(--background)] rounded-full p-0.5">
              {label.emoji}
            </span>
          )}
        </div>
        <p className="text-[11px] font-medium text-text-primary truncate w-full text-center leading-tight">
          {firstName}
        </p>
        <p className={`text-[10px] ${textColor} truncate w-full text-center leading-tight`}>
          {label.text} &middot; {formatTimeAgo(new Date(event.timestamp))}
        </p>
      </button>
    </m.div>
  );
}

// --- Detail Card (single event overlay) ---

function DetailCard({ event, onClose }: Readonly<{ event: ActivityEvent; onClose: () => void }>) {
  const router = useRouter();
  const textColor = getEventTextColor(event.type);
  const bgAccent = getEventBgAccent(event.type);
  const label = getEventLabel(event);
  const description = getDetailDescription(event);
  const href = event.data.playlistId ? `/playlist/${event.data.playlistId}` : '/dashboard';

  const hasTrackInfo =
    event.type === 'track_added' || event.type === 'reaction' || event.type === 'track_removed';

  return (
    <m.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-6"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />

      <m.div
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10 }}
        transition={springs.snappy}
        className="relative w-full max-w-xs"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`relative rounded-2xl border border-white/8 ${bgAccent} bg-surface backdrop-blur-2xl shadow-2xl`}
        >
          <button
            onClick={onClose}
            className="absolute top-3 right-3 z-10 w-7 h-7 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"
          >
            <X className="w-3.5 h-3.5 text-text-secondary" />
          </button>

          <div className="p-5 space-y-4">
            <div className="flex items-center gap-3 pr-8">
              {event.user.avatarUrl ? (
                <Image
                  src={event.user.avatarUrl}
                  alt={event.user.displayName}
                  width={40}
                  height={40}
                  className="w-10 h-10 rounded-full object-cover shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-sm font-semibold text-text-secondary shrink-0">
                  {event.user.displayName[0]}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-text-primary truncate">
                  {event.user.displayName}
                </p>
                <p className="text-xs text-text-tertiary">
                  {formatTimeAgo(new Date(event.timestamp))} ago
                </p>
              </div>
            </div>

            {hasTrackInfo && event.data.trackName && (
              <div className="flex items-center gap-3">
                {event.data.albumImageUrl && (
                  <AlbumArt
                    src={event.data.albumImageUrl}
                    alt=""
                    className="w-14 h-14 rounded-xl"
                  />
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-[15px] font-medium text-text-primary truncate">
                    {event.data.trackName}
                  </p>
                  {event.data.artistName && (
                    <p className="text-sm text-text-secondary truncate">{event.data.artistName}</p>
                  )}
                </div>
              </div>
            )}

            <p className={`text-sm ${textColor} leading-relaxed`}>
              {label.emoji && <span className="mr-1">{label.emoji}</span>}
              {description}
            </p>

            {event.data.playlistName && (
              <p className="text-xs text-text-tertiary truncate">
                {'\uD83C\uDFB5'} {event.data.playlistName}
              </p>
            )}

            <button
              onClick={() => {
                onClose();
                router.push(href);
              }}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-white/8 hover:bg-white/12 transition-colors py-2.5 text-sm font-medium text-text-primary"
            >
              {event.data.playlistId ? 'Go to swaplist' : 'Go to dashboard'}
              <ExternalLink className="w-3.5 h-3.5 text-text-tertiary" />
            </button>
          </div>
        </div>
      </m.div>
    </m.div>
  );
}

// --- Main feed ---

export default function ActivityFeed() {
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const { unreadCount, markRead } = useUnreadActivity();
  const [selectedEvent, setSelectedEvent] = useState<ActivityEvent | null>(null);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    fetch('/api/activity?limit=5')
      .then((res) => res.json())
      .then((data) => {
        setEvents(data.events || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  // Mark as read when visible (always visible, no collapse)
  useEffect(() => {
    if (!loading && events.length > 0 && unreadCount > 0) {
      const timer = setTimeout(() => markRead(), 1000);
      return () => clearTimeout(timer);
    }
  }, [loading, events.length, unreadCount, markRead]);

  const handleCloseDetail = useCallback(() => setSelectedEvent(null), []);
  const handleCloseAll = useCallback(() => setShowAll(false), []);

  // Hide section entirely when empty
  if (!loading && events.length === 0) return null;

  return (
    <section className="relative z-1 pt-3 pb-1">
      <div className="flex items-start gap-3 overflow-x-auto scrollbar-none px-5 py-1">
        {loading
          ? [0, 1, 2, 3].map((i) => (
              <div key={i} className="shrink-0 flex flex-col items-center gap-1.5 w-[68px]">
                <div className="w-12 h-12 rounded-full skeleton" />
                <div className="h-2.5 skeleton w-10 rounded" />
                <div className="h-2 skeleton w-8 rounded" />
              </div>
            ))
          : events.map((event, i) => (
              <EventBubble key={event.id} event={event} index={i} onSelect={setSelectedEvent} />
            ))}

        {/* "See all" button */}
        {!loading && events.length > 0 && (
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ ...springs.gentle, delay: events.length * STAGGER_DELAY }}
            className="shrink-0"
          >
            <button
              onClick={() => setShowAll(true)}
              className="flex flex-col items-center gap-1 w-[68px]"
            >
              <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center">
                <ChevronRight className="w-5 h-5 text-text-tertiary" />
              </div>
              <p className="text-[11px] font-medium text-text-tertiary text-center leading-tight">
                See all
              </p>
            </button>
          </m.div>
        )}
      </div>

      {/* Portaled overlays */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {selectedEvent && <DetailCard event={selectedEvent} onClose={handleCloseDetail} />}
            {showAll && <AllActivityModal onClose={handleCloseAll} />}
          </AnimatePresence>,
          document.body
        )}
    </section>
  );
}
