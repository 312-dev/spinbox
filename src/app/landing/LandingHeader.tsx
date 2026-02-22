'use client';

import { m } from 'motion/react';
import { springs } from '@/lib/motion';
import AnimatedWordmark from './AnimatedWordmark';
import SpotifyIcon from './SpotifyIcon';

export default function LandingHeader({
  onContact,
  onGetStarted,
}: {
  onContact: () => void;
  onGetStarted: () => void;
}) {
  return (
    <m.header
      className="fixed top-0 left-0 right-0 z-50 backdrop-blur-2xl bg-white/[0.03] border-b border-white/[0.06]"
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...springs.gentle, delay: 0.05 }}
    >
      <div className="max-w-6xl mx-auto px-5 sm:px-8 h-18 sm:h-16 flex items-center justify-between">
        {/* Logo + animated wordmark */}
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="flex items-center gap-2.5 shrink-0"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/swapify-logo.svg"
            alt=""
            className="w-7 h-7 sm:w-8 sm:h-8 brightness-0 invert"
          />
          <AnimatedWordmark />
        </button>

        {/* Nav links */}
        <nav className="flex items-center gap-1">
          <button
            onClick={onContact}
            className="hidden sm:inline-flex items-center px-3.5 h-8 text-sm font-medium text-white/90 hover:text-white hover:bg-white/8 rounded-full transition-all"
          >
            Contact
          </button>
          {/* Mobile: Get Started in header */}
          <button
            onClick={onGetStarted}
            className="sm:hidden inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-black bg-accent-green hover:bg-accent-green/90 rounded-full transition-all"
          >
            <SpotifyIcon className="w-3.5 h-3.5" />
            Get Started
          </button>
        </nav>
      </div>
    </m.header>
  );
}
