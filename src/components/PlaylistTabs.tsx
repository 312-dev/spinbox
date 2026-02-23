'use client';

import React from 'react';
import { MusicNoteIcon, ThumbsUpIcon, ThumbsDownIcon } from '@phosphor-icons/react';

type Tab = 'inbox' | 'liked' | 'outcasts';

interface PlaylistTabsProps {
  activeTab: Tab;
  onTabChange: (tab: Tab) => void;
  inboxCount: number;
  likedCount: number;
  outcastCount: number;
  rightSlot?: React.ReactNode;
}

const tabs: { id: Tab; label: string; countKey?: 'inboxCount' | 'likedCount' | 'outcastCount' }[] =
  [
    { id: 'inbox', label: 'Swaplist', countKey: 'inboxCount' },
    { id: 'liked', label: 'Liked', countKey: 'likedCount' },
    { id: 'outcasts', label: 'Outcasts', countKey: 'outcastCount' },
  ];

export default function PlaylistTabs({
  activeTab,
  onTabChange,
  inboxCount,
  likedCount,
  outcastCount,
  rightSlot,
}: Readonly<PlaylistTabsProps>) {
  const counts = { inboxCount, likedCount, outcastCount };

  return (
    <div className="flex items-center justify-between p-0 bg-transparent mx-5 mt-4">
      <div className="flex gap-2">
        {tabs.map((tab) => {
          const count = tab.countKey ? counts[tab.countKey] : 0;
          const isActive = activeTab === tab.id;
          const isInbox = tab.id === 'inbox';

          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`relative px-4 py-2 rounded-full text-sm font-medium transition-colors flex items-center justify-center gap-1.5 ${
                isActive
                  ? 'bg-accent-lime text-black font-semibold'
                  : 'bg-white/[0.06] text-text-secondary border border-white/[0.06]'
              }`}
            >
              {isInbox && <MusicNoteIcon className="w-3.5 h-3.5 shrink-0" />}
              {tab.id === 'liked' && <ThumbsUpIcon className="w-3.5 h-3.5 shrink-0" />}
              {tab.id === 'outcasts' && <ThumbsDownIcon className="w-3.5 h-3.5 shrink-0" />}
              {tab.label}
              {count > 0 && (
                <span
                  className={`inline-flex items-center justify-center min-w-4.5 h-4.5 px-1 text-[11px] font-bold rounded-full leading-none ${
                    isActive ? 'bg-black/30 text-accent-lime' : 'bg-white/10 text-text-secondary'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {rightSlot && <div>{rightSlot}</div>}
    </div>
  );
}
