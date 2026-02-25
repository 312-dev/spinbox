'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { TrayIcon, PlaylistIcon, SignOutIcon } from '@phosphor-icons/react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { useState, useRef, useEffect } from 'react';
import { useUnreadActivity } from '@/components/UnreadActivityProvider';
import { useUnplayedCount } from '@/components/UnplayedCountProvider';
import ThemeToggle from '@/components/ThemeToggle';
import { springs } from '@/lib/motion';

const AUTHENTICATED_PREFIXES = [
  '/dashboard',
  '/spinbox',
  '/playlists',
  '/activity',
  '/profile',
  '/playlist',
  '/circle',
];

function ActivityIcon({ className }: { className?: string }) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
    </svg>
  );
}

function ProfileIcon({ className }: { className?: string }) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <circle cx="12" cy="8" r="4" />
      <path d="M20 21a8 8 0 1 0-16 0" />
    </svg>
  );
}

const tabs = [
  { label: 'spinbox', href: '/spinbox', icon: TrayIcon },
  { label: 'playlists', href: '/playlists', icon: PlaylistIcon },
  { label: 'activity', href: '/activity', icon: ActivityIcon },
  { label: 'profile', href: '/profile', icon: ProfileIcon },
] as const;

function getActiveTab(pathname: string): string {
  if (pathname === '/spinbox' || pathname.startsWith('/spinbox/')) return '/spinbox';
  if (pathname === '/playlists' || pathname.startsWith('/playlists/')) return '/playlists';
  if (pathname === '/activity') return '/activity';
  if (pathname === '/profile' || pathname.startsWith('/profile/')) return '/profile';
  // Legacy: /dashboard redirects to /spinbox
  return '/spinbox';
}

/* ── Looping animated wordmark for nav bar ── */

const NAV_LETTERS = ['S', 'w', 'a', 'p', 'i', 'f', 'y'];
const NAV_LAST_IDX = NAV_LETTERS.length - 1;
const NAV_STAGGER_IN = 0.13;
const NAV_DROP_DURATION = 0.6;
const NAV_HOLD_MS = 3000;
const NAV_STAGGER_OUT = 0.1;
const NAV_FALL_DURATION = 0.5;
const NAV_PAUSE_MS = 1200; // pause between cycles

function AnimatedNavLogo() {
  const [phase, setPhase] = useState<'drop' | 'hold' | 'fall' | 'pause'>('drop');
  const [cycle, setCycle] = useState(0);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (prefersReducedMotion) return;

    if (phase === 'drop') {
      const ms = (NAV_DROP_DURATION + NAV_LAST_IDX * NAV_STAGGER_IN) * 1000;
      const t = setTimeout(() => setPhase('hold'), ms);
      return () => clearTimeout(t);
    }
    if (phase === 'hold') {
      const t = setTimeout(() => setPhase('fall'), NAV_HOLD_MS);
      return () => clearTimeout(t);
    }
    if (phase === 'fall') {
      const ms = (NAV_FALL_DURATION + NAV_LAST_IDX * NAV_STAGGER_OUT) * 1000 + 300;
      const t = setTimeout(() => setPhase('pause'), ms);
      return () => clearTimeout(t);
    }
    if (phase === 'pause') {
      const t = setTimeout(() => {
        setCycle((c) => c + 1);
        setPhase('drop');
      }, NAV_PAUSE_MS);
      return () => clearTimeout(t);
    }
  }, [phase, prefersReducedMotion]);

  if (prefersReducedMotion) {
    return <span className="font-display text-lg text-foreground">Spinbox</span>;
  }

  // drop/hold = letters visible in place, fall/pause = letters tumbled off
  const isVisible = phase === 'drop' || phase === 'hold';

  return (
    <span className="overflow-hidden h-6 flex items-center" style={{ minWidth: 68 }}>
      <span className="flex">
        {NAV_LETTERS.map((letter, i) => {
          const reverseIdx = NAV_LAST_IDX - i;

          return (
            <motion.span
              // Key only changes at cycle boundary (pause→drop) when letters
              // are already invisible, so the remount is seamless
              key={`${cycle}-${i}`}
              className="font-display text-lg text-foreground inline-block"
              style={{ transformOrigin: 'bottom center' }}
              initial={{ y: -24, rotate: -12, opacity: 0 }}
              animate={
                isVisible
                  ? { y: 0, rotate: 0, opacity: 1 }
                  : { y: 28, rotate: 14 + reverseIdx * 2.5, opacity: 0 }
              }
              transition={
                isVisible
                  ? {
                      delay: i * NAV_STAGGER_IN,
                      duration: NAV_DROP_DURATION,
                      ease: [0.34, 1.56, 0.64, 1],
                    }
                  : {
                      delay: reverseIdx * NAV_STAGGER_OUT,
                      duration: NAV_FALL_DURATION,
                      ease: [0.55, 0, 1, 0.45],
                    }
              }
            >
              {letter}
            </motion.span>
          );
        })}
      </span>
    </span>
  );
}

export default function BottomNav() {
  const pathname = usePathname();
  const { unreadCount } = useUnreadActivity();
  const { unplayedCount } = useUnplayedCount();
  const [hoverRect, setHoverRect] = useState<{ left: number; width: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const isAuthenticatedPath = AUTHENTICATED_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  if (!isAuthenticatedPath) return null;

  const activeTab = getActiveTab(pathname);

  const handleMouseEnter = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const el = e.currentTarget;
    const container = containerRef.current;
    if (!container) return;
    const elRect = el.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    setHoverRect({ left: elRect.left - containerRect.left, width: elRect.width });
  };

  return (
    <nav
      className="fixed left-0 w-screen z-50 bottom-0 border-t pb-[env(safe-area-inset-bottom)] sm:top-0 sm:bottom-auto sm:border-t-0 sm:border-b sm:pb-0"
      style={{
        backgroundColor: 'var(--c-ink)',
        borderColor: 'var(--c-border)',
      }}
      data-tour="bottom-nav"
    >
      <div
        ref={containerRef}
        className="relative flex items-center justify-around h-16 max-w-4xl mx-auto w-full sm:justify-start sm:gap-2 sm:px-4"
      >
        {/* Sliding hover background — desktop only */}
        <AnimatePresence>
          {hoverRect && (
            <motion.span
              className="absolute top-1/2 -translate-y-1/2 h-10 rounded-lg bg-overlay-subtle pointer-events-none hidden sm:block"
              initial={{ opacity: 0, left: hoverRect.left, width: hoverRect.width }}
              animate={{ opacity: 1, left: hoverRect.left, width: hoverRect.width }}
              exit={{ opacity: 0 }}
              transition={springs.snappy}
            />
          )}
        </AnimatePresence>

        {/* Logo — desktop only */}
        <Link href="/spinbox" className="hidden sm:flex items-center gap-2 mr-4 shrink-0">
          <Image src="/icons/spinbox-logo.svg" alt="" width={24} height={24} className="w-6 h-6" />
          <AnimatedNavLogo />
        </Link>
        {/* Separator — desktop only */}
        <div className="hidden sm:block w-px h-6 bg-overlay-hover mr-2 shrink-0" />
        {tabs.map(({ label, href, icon: Icon }) => {
          const isActive = activeTab === href;
          const showBadge = href === '/activity' && unreadCount > 0;
          const showUnplayedBadge = href === '/spinbox' && unplayedCount > 0;
          return (
            <Link
              key={href}
              href={href}
              onMouseEnter={handleMouseEnter}
              onMouseLeave={() => setHoverRect(null)}
              className={`flex items-center justify-center transition-colors duration-200 flex-col flex-1 h-full sm:flex-row sm:flex-initial sm:gap-2 sm:px-5 sm:rounded-lg sm:h-10 ${
                isActive ? 'text-brand' : 'text-text-secondary'
              }`}
            >
              <motion.span
                className="flex flex-col items-center sm:flex-row sm:gap-2"
                style={{ willChange: 'transform' }}
                whileTap={{ scale: 0.82 }}
                transition={springs.snappy}
              >
                <span className="relative">
                  <Icon />
                  {showBadge && (
                    <span
                      className="absolute -top-1 -right-1.5 min-w-[16px] h-4 px-1 flex items-center justify-center rounded-full bg-accent-green text-[10px] font-bold text-black leading-none"
                      style={{ boxShadow: '0 0 8px rgba(144, 200, 136, 0.4)' }}
                    >
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                  {showUnplayedBadge && (
                    <span
                      className="absolute -top-1 -right-1.5 min-w-[16px] h-4 px-1 flex items-center justify-center rounded-full bg-brand text-[10px] font-bold text-black leading-none"
                      style={{ boxShadow: '0 0 8px rgba(56, 189, 248, 0.4)' }}
                    >
                      {unplayedCount > 99 ? '99+' : unplayedCount}
                    </span>
                  )}
                </span>
                <span className="text-[10px] font-mono font-medium mt-1 sm:mt-0 sm:text-sm">
                  {label}
                </span>
              </motion.span>
            </Link>
          );
        })}
        {/* Theme toggle + Logout — desktop only, pushed to right */}
        <div className="hidden sm:flex items-center gap-1 ml-auto shrink-0">
          <ThemeToggle />
          <form action="/api/auth/logout" method="POST">
            <button
              type="submit"
              className="flex items-center gap-2 px-3 h-10 rounded-lg text-text-secondary hover:text-text-primary hover:bg-overlay-subtle transition-colors text-sm"
            >
              <SignOutIcon className="w-4 h-4" />
              <span>log out</span>
            </button>
          </form>
        </div>
      </div>
    </nav>
  );
}
