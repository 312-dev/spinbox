'use client';

import React from 'react';
import { ThumbsUpIcon, HourglassIcon } from '@phosphor-icons/react';
import { OutcastsIcon } from '@/components/icons/OutcastsIcon';

type Tab = 'liked' | 'review' | 'outcasts';

interface PlaylistTabsProps {
  activeTab: Tab;
  onTabChange: (tab: Tab) => void;
  reviewCount: number;
  likedCount: number;
  outcastCount: number;
  rightSlot?: React.ReactNode;
}

const tabs: { id: Tab; label: string; countKey: 'reviewCount' | 'likedCount' | 'outcastCount' }[] =
  [
    { id: 'liked', label: 'Liked', countKey: 'likedCount' },
    { id: 'review', label: 'In Review', countKey: 'reviewCount' },
    { id: 'outcasts', label: 'Outcasts', countKey: 'outcastCount' },
  ];

export default function PlaylistTabs({
  activeTab,
  onTabChange,
  reviewCount,
  likedCount,
  outcastCount,
  rightSlot,
}: Readonly<PlaylistTabsProps>) {
  const counts = { reviewCount, likedCount, outcastCount };

  return (
    <div className="flex items-center justify-between p-0 bg-transparent mx-5 mt-4">
      <div className="flex gap-2">
        {tabs.map((tab) => {
          const count = counts[tab.countKey];
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`relative px-4 py-2 rounded-full text-sm font-medium transition-colors flex items-center justify-center gap-1.5 ${
                isActive
                  ? 'bg-brand text-white font-semibold'
                  : 'bg-(--c-surface) text-text-secondary border border-(--c-border)'
              }`}
            >
              {tab.id === 'liked' && <ThumbsUpIcon className="w-3.5 h-3.5 shrink-0" />}
              {tab.id === 'review' && <HourglassIcon className="w-3.5 h-3.5 shrink-0" />}
              {tab.id === 'outcasts' && <OutcastsIcon className="w-3.5 h-3.5" />}
              {tab.label}
              {count > 0 && (
                <span
                  className={`inline-flex items-center justify-center min-w-4.5 h-4.5 px-1 text-[11px] font-mono font-bold rounded-full leading-none ${
                    isActive ? 'bg-white/20 text-white' : 'bg-surface-raised text-text-secondary'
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
