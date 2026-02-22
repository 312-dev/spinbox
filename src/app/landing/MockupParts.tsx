'use client';

import { useEffect, useState } from 'react';
import { m, AnimatePresence } from 'motion/react';
import { springs } from '@/lib/motion';
import type { MockupPhase } from './types';
import { NOTIFICATION_CONFIGS } from './types';

/* ------------------------------------------------------------------ */
/*  Progress ring                                                       */
/* ------------------------------------------------------------------ */

const RING_CIRCUMFERENCE = 2 * Math.PI * 10;

export function MockupProgressRing({
  listened,
  total,
  isComplete,
}: {
  listened: number;
  total: number;
  isComplete: boolean;
}) {
  const offset = isComplete
    ? 0
    : total === 0
      ? RING_CIRCUMFERENCE
      : RING_CIRCUMFERENCE * (1 - listened / total);
  return (
    <div className="w-6 h-6 shrink-0 relative">
      <svg viewBox="0 0 24 24" className="w-6 h-6 -rotate-90">
        <circle
          cx="12"
          cy="12"
          r="10"
          fill="none"
          stroke="rgba(255,255,255,0.1)"
          strokeWidth="2.5"
        />
        <circle
          cx="12"
          cy="12"
          r="10"
          fill="none"
          stroke={isComplete ? '#38BDF8' : 'rgba(56,189,248,0.6)'}
          strokeWidth="2.5"
          strokeDasharray={RING_CIRCUMFERENCE}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 0.8s ease-out' }}
        />
      </svg>
      <span
        className={`absolute inset-0 flex items-center justify-center font-medium ${
          isComplete ? 'text-brand font-bold text-[7px]' : 'text-white/50 text-[6px]'
        }`}
      >
        {isComplete ? '\u2713' : `${listened}/${total}`}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  iOS-style notification banner                                       */
/* ------------------------------------------------------------------ */

export function MockupNotification({ phase }: { phase: MockupPhase }) {
  const [activeNotif, setActiveNotif] = useState<string | null>(null);

  useEffect(() => {
    if (phase === 'reset' || phase === 'resting') {
      setActiveNotif(null); // eslint-disable-line react-hooks/set-state-in-effect -- intentional sync with phase
      return;
    }

    const matching = NOTIFICATION_CONFIGS.find((n) => n.phase === phase);
    if (!matching) return;

    const showTimer = setTimeout(() => setActiveNotif(matching.id), matching.delay);
    const holdMs = matching.hold ?? 3500;
    const hideTimer = setTimeout(() => setActiveNotif(null), matching.delay + holdMs);
    return () => {
      clearTimeout(showTimer);
      clearTimeout(hideTimer);
    };
  }, [phase]);

  const notif = NOTIFICATION_CONFIGS.find((n) => n.id === activeNotif);

  return (
    <div className="absolute top-1 left-2 right-2 z-30 pointer-events-none">
      <AnimatePresence>
        {notif && (
          <m.div
            key={notif.id}
            className="bg-[#1c1c1e]/90 backdrop-blur-xl border border-white/[0.08] rounded-2xl px-3 py-2 flex items-center gap-2 shadow-xl shadow-black/50"
            initial={{ opacity: 0, y: -40, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            transition={springs.snappy}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={notif.avatar} alt="" className="w-6 h-6 rounded-full object-cover shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-[10px] font-semibold text-white truncate">{notif.title}</p>
              <p className="text-[8px] text-white/50 truncate">{notif.subtitle}</p>
            </div>
            <span className="text-[7px] text-white/30 shrink-0">now</span>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
