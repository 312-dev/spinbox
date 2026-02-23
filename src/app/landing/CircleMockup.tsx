'use client';

import { useEffect, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { m } from 'motion/react';
import { springs } from '@/lib/motion';

const SCRAMBLE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const AVATAR_GRADIENTS = [
  'from-sky-400 to-blue-500',
  'from-emerald-400 to-teal-500',
  'from-violet-400 to-purple-500',
  'from-amber-400 to-orange-500',
  'from-pink-400 to-rose-500',
  'from-cyan-400 to-teal-500',
];
const AVATAR_INITIALS = ['S', 'M', 'J', 'A', 'K', 'R'];

type Cleanup = (() => void)[];
type SetStr = Dispatch<SetStateAction<string>>;
type SetNum = Dispatch<SetStateAction<number>>;

function randomChar() {
  return SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)]!;
}

function generateTarget(): string[] {
  return Array.from({ length: 6 }, randomChar);
}

// Pre-schedule all 5 join events with organic timing patterns.
// Produces bursts, quick follows, and slow joins — never evenly spaced.
function generateDelays(): number[] {
  const delays: number[] = [];
  let t = 0;
  let i = 0;
  while (i < 5) {
    const roll = Math.random();
    if (roll < 0.28 && i + 1 < 5) {
      // Burst: two members join nearly back-to-back
      t += Math.random() * 500 + 600;
      delays.push(t);
      t += Math.random() * 150 + 80;
      delays.push(t);
      i += 2;
    } else if (roll < 0.55) {
      // Quick follow
      t += Math.random() * 300 + 400;
      delays.push(t);
      i++;
    } else {
      // Longer pause
      t += Math.random() * 700 + 800;
      delays.push(t);
      i++;
    }
  }
  return delays;
}

function quickScramble(setDisplayCode: SetStr, cleanups: Cleanup) {
  const target = generateTarget();
  let tick = 0;
  const id = setInterval(() => {
    tick++;
    const settled = Math.floor((tick / 5) * 6);
    setDisplayCode(
      Array.from({ length: 6 }, (_, i) => (i < settled ? target[i]! : randomChar())).join('')
    );
    if (tick >= 5) {
      clearInterval(id);
      setDisplayCode(target.join(''));
    }
  }, 18);
  cleanups.push(() => clearInterval(id));
}

function run(setMemberCount: SetNum, setCycle: SetNum, setDisplayCode: SetStr, cleanups: Cleanup) {
  const delays = generateDelays();

  delays.forEach((delay, idx) => {
    const t = setTimeout(() => {
      setMemberCount(idx + 2);
      quickScramble(setDisplayCode, cleanups);
    }, delay);
    cleanups.push(() => clearTimeout(t));
  });

  const last = delays.at(-1)!;
  // Hold long enough that the full cycle (joins + hold) is always 4–8s
  const hold = Math.max(1000, 4500 - last);
  const resetT = setTimeout(() => {
    setMemberCount(1);
    setCycle((c) => c + 1);
    const t2 = setTimeout(() => run(setMemberCount, setCycle, setDisplayCode, cleanups), 300);
    cleanups.push(() => clearTimeout(t2));
  }, last + hold);
  cleanups.push(() => clearTimeout(resetT));
}

export default function CircleMockup({ isInView }: { isInView: boolean }) {
  const [displayCode, setDisplayCode] = useState('AX7K2M');
  const [memberCount, setMemberCount] = useState(1);
  const [cycle, setCycle] = useState(0);
  const hasStarted = useRef(false);

  useEffect(() => {
    if (!isInView || hasStarted.current) return;
    hasStarted.current = true;

    const cleanups: Cleanup = [];
    const initT = setTimeout(() => run(setMemberCount, setCycle, setDisplayCode, cleanups), 300);
    cleanups.push(() => clearTimeout(initT));

    return () => cleanups.forEach((fn) => fn());
  }, [isInView]);

  const memberNames = ['Zoe', 'Mike', 'Jess', 'Alex', 'Kate', 'Ryan'];

  return (
    <div className="relative py-4 select-none">
      <div className="absolute -inset-12 bg-brand/[0.06] rounded-full blur-3xl pointer-events-none" />
      <div className="relative glass rounded-2xl p-5 sm:p-6">
        {/* Header: icon + name + invite code top-right */}
        <div className="flex items-start gap-3 mb-5">
          <div className="w-11 h-11 rounded-xl bg-brand/15 border border-brand/20 flex items-center justify-center shrink-0">
            <svg
              className="w-5 h-5 text-brand"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M9 18V5l12-2v13" />
              <circle cx="6" cy="18" r="3" />
              <circle cx="18" cy="16" r="3" />
            </svg>
          </div>
          <div className="flex-1 min-w-0 pt-0.5">
            <p className="text-[15px] font-semibold text-white leading-tight">Weekend Crew</p>
            <p className="text-[11px] text-white/35 mt-0.5">
              {`${memberCount} member${memberCount !== 1 ? 's' : ''}`}
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/[0.04] border border-white/[0.08] shrink-0">
            <span className="text-[9px] text-white/40 uppercase tracking-wider font-medium hidden sm:inline">
              Invite
            </span>
            <span className="font-mono text-[11px] font-semibold text-brand tracking-widest tabular-nums">
              {displayCode}
            </span>
            <svg
              className="w-3 h-3 text-white/30"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <rect x="9" y="9" width="13" height="13" rx="2" />
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            </svg>
          </div>
        </div>

        {/* Growing member avatars */}
        <div className="flex items-center gap-3 mb-5 min-h-9">
          <div className="flex -space-x-2.5">
            {AVATAR_GRADIENTS.slice(0, memberCount).map((gradient, i) => (
              <m.div
                key={`${cycle}-${i}`}
                className={`w-9 h-9 rounded-full border-2 border-[#0d0d0d] bg-gradient-to-br ${gradient} flex items-center justify-center shadow-lg`}
                initial={i === 0 && cycle === 0 ? false : { scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={springs.snappy}
              >
                <span className="text-[10px] font-bold text-white/90">{AVATAR_INITIALS[i]}</span>
              </m.div>
            ))}
          </div>
          {memberCount > 0 && (
            <p className="text-[12px] text-white/40 hidden sm:block">
              {memberNames.slice(0, memberCount).join(', ')}
            </p>
          )}
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-brand/10 border border-brand/15">
          <div className="w-1.5 h-1.5 rounded-full bg-brand" />
          <span className="text-[11px] font-medium text-brand">3 Swaplists</span>
        </div>
      </div>
    </div>
  );
}
