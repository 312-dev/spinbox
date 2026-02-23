import { SpinnerGapIcon } from '@phosphor-icons/react';
import { cn } from '@/lib/utils';

interface SpinnerProps {
  size?: number;
  className?: string;
}

export function Spinner({ size = 16, className }: SpinnerProps) {
  return <SpinnerGapIcon size={size} className={cn('animate-spin', className)} />;
}
