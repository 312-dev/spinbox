'use client';

import { cn } from '@/lib/utils';

// ---------------------------------------------------------------------------
// SkeletonRow
// ---------------------------------------------------------------------------

interface SkeletonRowProps {
  /** 'track' — album art square + two text lines + duration (used in track lists)
   *  'track-simple' — single rounded skeleton bar (used in modals)
   *  'activity' — avatar circle + two text lines (used in activity lists)
   *  'activity-bubble' — circle + small text bars (used in horizontal bubble scroll) */
  variant?: 'track' | 'track-simple' | 'activity' | 'activity-bubble';
  className?: string;
}

export function SkeletonRow({ variant = 'track', className }: SkeletonRowProps) {
  if (variant === 'track-simple') {
    return <div className={cn('h-14 rounded-xl skeleton', className)} />;
  }

  if (variant === 'activity-bubble') {
    return (
      <div className={cn('shrink-0 flex flex-col items-center gap-1.5 w-[68px]', className)}>
        <div className="w-12 h-12 rounded-full skeleton" />
        <div className="h-2.5 skeleton w-10 rounded" />
        <div className="h-2 skeleton w-8 rounded" />
      </div>
    );
  }

  if (variant === 'activity') {
    return (
      <div className={cn('flex items-center gap-3 px-2 py-3', className)}>
        <div className="w-9 h-9 rounded-full skeleton shrink-0" />
        <div className="flex-1 space-y-1.5">
          <div className="h-3.5 skeleton w-1/3 rounded" />
          <div className="h-3 skeleton w-2/3 rounded" />
        </div>
      </div>
    );
  }

  // variant === 'track' (default)
  return (
    <div className={cn('glass rounded-xl p-3 flex gap-3 animate-pulse mb-1', className)}>
      <div className="skeleton w-10 h-10 rounded-lg shrink-0" />
      <div className="flex-1 flex flex-col justify-center gap-2">
        <div className="skeleton h-3 rounded w-3/5" />
        <div className="skeleton h-2.5 rounded w-2/5" />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// SkeletonRows — renders multiple SkeletonRow instances
// ---------------------------------------------------------------------------

interface SkeletonRowsProps {
  count?: number;
  variant?: SkeletonRowProps['variant'];
  className?: string;
}

export function SkeletonRows({ count = 3, variant = 'track', className }: SkeletonRowsProps) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <SkeletonRow key={i} variant={variant} className={className} />
      ))}
    </>
  );
}
