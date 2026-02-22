'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { m, AnimatePresence } from 'motion/react';
import { X } from 'lucide-react';
import { springs } from '@/lib/motion';
import AlbumArt from '@/components/AlbumArt';
import {
  getEventTextColor,
  getEventLabel,
  getListDescription,
  formatTimeAgo,
} from '@/components/activity-feed-utils';
import type { ActivityEvent } from '@/lib/activity-utils';

export default function AllActivityModal({ onClose }: Readonly<{ onClose: () => void }>) {
  const router = useRouter();
  const [allEvents, setAllEvents] = useState<ActivityEvent[]>([]);
  const [loadingAll, setLoadingAll] = useState(true);

  useEffect(() => {
    fetch('/api/activity?limit=30')
      .then((res) => res.json())
      .then((data) => {
        setAllEvents(data.events || []);
        setLoadingAll(false);
      })
      .catch(() => setLoadingAll(false));
  }, []);

  return (
    <m.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />

      <m.div
        initial={{ opacity: 0, y: 60 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 40 }}
        transition={springs.snappy}
        className="relative w-full max-w-md max-h-[80vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative rounded-t-2xl sm:rounded-2xl border border-white/8 bg-surface backdrop-blur-2xl shadow-2xl flex flex-col overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-white/5">
            <h2 className="text-lg font-bold text-text-primary">Activity</h2>
            <button
              onClick={onClose}
              className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"
            >
              <X className="w-3.5 h-3.5 text-text-secondary" />
            </button>
          </div>

          {/* Scrollable list */}
          <div className="flex-1 overflow-y-auto overscroll-contain px-3 py-2">
            <AnimatePresence>
              {loadingAll ? (
                <div className="space-y-1">
                  {[0, 1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="flex items-center gap-3 px-2 py-3">
                      <div className="w-9 h-9 rounded-full skeleton shrink-0" />
                      <div className="flex-1 space-y-1.5">
                        <div className="h-3.5 skeleton w-1/3 rounded" />
                        <div className="h-3 skeleton w-2/3 rounded" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : allEvents.length === 0 ? (
                <div className="py-12 text-center">
                  <p className="text-sm text-text-tertiary">No recent activity</p>
                </div>
              ) : (
                <div>
                  {allEvents.map((event, i) => {
                    const textColor = getEventTextColor(event.type);
                    const label = getEventLabel(event);
                    const desc = getListDescription(event);
                    const href = event.data.playlistId
                      ? `/playlist/${event.data.playlistId}`
                      : '/dashboard';
                    const isRemoved = event.type === 'track_removed';
                    const showAlbumArt = event.type === 'track_added' && event.data.albumImageUrl;

                    return (
                      <m.div
                        key={event.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ ...springs.gentle, delay: i * 0.03 }}
                      >
                        <button
                          onClick={() => {
                            onClose();
                            router.push(href);
                          }}
                          className={`w-full flex items-center gap-3 px-2 py-3 rounded-xl hover:bg-white/5 transition-colors text-left ${
                            isRemoved ? 'opacity-50' : ''
                          }`}
                        >
                          {/* Avatar */}
                          {event.user.avatarUrl ? (
                            <Image
                              src={event.user.avatarUrl}
                              alt={event.user.displayName}
                              width={36}
                              height={36}
                              className="w-9 h-9 rounded-full object-cover shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center text-sm font-medium text-text-secondary shrink-0">
                              {event.user.displayName[0]}
                            </div>
                          )}

                          {/* Text */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-semibold text-text-primary truncate">
                                {event.user.displayName}
                              </p>
                              <span className="text-xs text-text-tertiary shrink-0">
                                {formatTimeAgo(new Date(event.timestamp))}
                              </span>
                            </div>
                            <p className={`text-xs ${textColor} truncate mt-0.5`}>
                              {label.emoji && <span className="mr-1">{label.emoji}</span>}
                              {desc}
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
                        </button>
                      </m.div>
                    );
                  })}
                </div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </m.div>
    </m.div>
  );
}
