'use client';

import { m } from 'motion/react';
import { useEffect, useRef, useCallback } from 'react';
import { springs } from '@/lib/motion';
import FilmGrain from '@/components/FilmGrain';

interface LandingNavProps {
  onContact: () => void;
}

function NavLink({ label, onClick, href }: { label: string; onClick?: () => void; href?: string }) {
  const Tag = href ? 'a' : 'button';
  return (
    <Tag
      {...(href ? { href } : {})}
      onClick={onClick}
      className="font-mono text-xs uppercase transition-colors hover:text-white"
      style={{
        letterSpacing: '.08em',
        color: 'var(--c-text-muted)',
      }}
    >
      {label}
    </Tag>
  );
}

export default function LandingNav({ onContact }: LandingNavProps) {
  const inboxRef = useRef<HTMLSpanElement>(null);

  const triggerFlicker = useCallback(() => {
    const el = inboxRef.current;
    if (!el) return;
    el.classList.remove('motel-flicker-active');
    // Force reflow so re-adding the class restarts the animation
    void el.offsetWidth;
    el.classList.add('motel-flicker-active');
  }, []);

  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout>;
    const scheduleNext = () => {
      // Random delay between 5–10 seconds
      const delay = 5000 + Math.random() * 5000;
      timeout = setTimeout(() => {
        triggerFlicker();
        scheduleNext();
      }, delay);
    };
    scheduleNext();
    return () => clearTimeout(timeout);
  }, [triggerFlicker]);

  return (
    <m.nav
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={springs.gentle}
      className="dark fixed top-0 left-0 right-0 z-50"
      style={{ background: 'var(--c-ink)' }}
    >
      <div className="relative mx-auto flex h-14 max-w-[1100px] items-center justify-between px-5 md:px-12">
        <FilmGrain />
        {/* Logo */}
        <div className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/spinbox-landing-logo.svg" alt="" className="h-[30px] w-auto" />
          <span
            className="text-[25px] uppercase text-[#E08090] leading-none"
            style={{
              fontFamily: 'var(--font-logo), system-ui, sans-serif',
              letterSpacing: '0.06em',
            }}
          >
            sp
            <span
              ref={inboxRef}
              onAnimationEnd={(e) => e.currentTarget.classList.remove('motel-flicker-active')}
            >
              inbox
            </span>
          </span>
        </div>

        {/* Right side links */}
        <div className="relative z-10 flex items-center gap-5">
          <NavLink label="features" href="#features" />
          <NavLink label="contact" onClick={onContact} />
        </div>
      </div>
    </m.nav>
  );
}
