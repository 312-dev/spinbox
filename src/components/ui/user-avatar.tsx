'use client';
import Image from 'next/image';
import { cn } from '@/lib/utils';

interface UserAvatarProps {
  src?: string | null;
  name?: string | null;
  size?: number; // pixel size, default 24
  className?: string;
}

export function UserAvatar({ src, name, size = 24, className }: UserAvatarProps) {
  const initial = name?.[0]?.toUpperCase() || '?';
  return src ? (
    <Image
      src={src}
      alt={name || 'User'}
      width={size}
      height={size}
      className={cn('rounded-full object-cover', className)}
    />
  ) : (
    <div
      className={cn(
        'rounded-full bg-overlay-hover flex items-center justify-center text-xs font-medium text-text-secondary',
        className
      )}
      style={{ width: size, height: size }}
    >
      {initial}
    </div>
  );
}
