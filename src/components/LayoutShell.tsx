'use client';

import { usePathname } from 'next/navigation';
import { LazyMotion, domAnimation } from 'motion/react';
import BottomNav from './BottomNav';
import TooltipProvider from './TooltipProvider';
import PageTransition from './PageTransition';
import { TransitionDirectionProvider } from '@/lib/TransitionContext';
import UnreadActivityProvider from './UnreadActivityProvider';
import UnplayedCountProvider from './UnplayedCountProvider';
import CirclesProvider from './CirclesProvider';
import CircleSwitcher from './CircleSwitcher';

const AUTHENTICATED_PREFIXES = [
  '/dashboard',
  '/spinbox',
  '/playlists',
  '/activity',
  '/profile',
  '/playlist',
  '/circle',
];

export default function LayoutShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  const showBottomNav = AUTHENTICATED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  const showCircleBar =
    showBottomNav && !pathname.startsWith('/profile') && !pathname.startsWith('/playlist');

  return (
    <LazyMotion features={domAnimation}>
      <TransitionDirectionProvider>
        <UnreadActivityProvider>
          <UnplayedCountProvider>
            <CirclesProvider>
              <div className={`bg-(--c-bg) ${showBottomNav ? 'pb-20 sm:pb-0 sm:pt-16' : ''}`}>
                {showCircleBar && (
                  <div className="flex justify-center pt-3 pb-1 max-w-4xl mx-auto w-full px-4">
                    <CircleSwitcher />
                  </div>
                )}
                {showBottomNav ? (
                  <div className="max-w-4xl mx-auto w-full">
                    <PageTransition>{children}</PageTransition>
                  </div>
                ) : (
                  children
                )}
              </div>
              <BottomNav />
              <TooltipProvider />
            </CirclesProvider>
          </UnplayedCountProvider>
        </UnreadActivityProvider>
      </TransitionDirectionProvider>
    </LazyMotion>
  );
}
