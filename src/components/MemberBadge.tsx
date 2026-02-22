'use client';

import Image from 'next/image';

interface MemberBadgeProps {
  displayName: string;
  avatarUrl: string | null;
  size?: 'sm' | 'md' | 'lg';
  hasListened?: boolean;
  listenedAt?: string | null;
  listenCount?: number;
  tooltip?: string;
}

const sizeClasses = {
  sm: 'w-6 h-6 text-xs',
  md: 'w-8 h-8 text-sm',
  lg: 'w-10 h-10 text-base',
} as const;

const sizePixels = { sm: 24, md: 32, lg: 40 } as const;

function buildTooltip(
  displayName: string,
  hasListened: boolean | undefined,
  listenCount: number | undefined,
  listenedAt: string | null | undefined
): string {
  if (hasListened === undefined) return displayName;

  const listenSuffix = listenCount && listenCount > 1 ? ` (${listenCount}x)` : '';
  const status = hasListened ? `listened${listenSuffix}` : "hasn't listened yet";
  const datePart = listenedAt ? ` - ${new Date(listenedAt).toLocaleDateString()}` : '';
  return `${displayName} ${status}${datePart}`;
}

function listenStateClasses(hasListened: boolean | undefined): string {
  if (hasListened === false) return 'opacity-40 grayscale';
  if (hasListened === true) return 'ring-2 ring-brand';
  return '';
}

function ListenedCheckmark() {
  return (
    <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-brand rounded-full flex items-center justify-center">
      <svg
        className="w-2 h-2 text-black"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={3}
      >
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
      </svg>
    </div>
  );
}

export default function MemberBadge({
  displayName,
  avatarUrl,
  size = 'md',
  hasListened,
  listenedAt,
  listenCount,
  tooltip,
}: MemberBadgeProps) {
  const tooltipText = tooltip || buildTooltip(displayName, hasListened, listenCount, listenedAt);
  const stateClasses = listenStateClasses(hasListened);

  return (
    <div className="relative" data-tooltip={tooltipText}>
      {avatarUrl ? (
        <Image
          src={avatarUrl}
          alt={displayName}
          width={sizePixels[size]}
          height={sizePixels[size]}
          className={`${sizeClasses[size]} rounded-full object-cover ${stateClasses}`}
        />
      ) : (
        <div
          className={`${sizeClasses[size]} rounded-full bg-card flex items-center justify-center font-medium ${
            hasListened === false ? 'opacity-40' : ''
          } ${hasListened === true ? 'ring-2 ring-brand' : ''}`}
        >
          {displayName[0]}
        </div>
      )}
      {hasListened === true && <ListenedCheckmark />}
    </div>
  );
}
