'use client';

import { useEffect, useState } from 'react';
import { m, useReducedMotion } from 'motion/react';

const LOGO_LETTERS = ['S', 'w', 'a', 'p', 'i', 'f', 'y'];
const LAST_IDX = LOGO_LETTERS.length - 1;

// Timing
const STAGGER_IN = 0.18;
const DROP_IN_DURATION = 0.8;
const HOLD_MS = 2000;
const STAGGER_OUT = 0.14;
const FALL_DURATION = 0.7;

export default function AnimatedWordmark() {
  const [phase, setPhase] = useState<'drop' | 'fall' | 'static'>('drop');
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (prefersReducedMotion) {
      setPhase('static'); // eslint-disable-line react-hooks/set-state-in-effect -- skip animations
      return;
    }
    if (phase === 'drop') {
      const totalDrop = (DROP_IN_DURATION + LAST_IDX * STAGGER_IN) * 1000 + HOLD_MS;
      const t = setTimeout(() => setPhase('fall'), totalDrop);
      return () => clearTimeout(t);
    }
    if (phase === 'fall') {
      const totalFall = (FALL_DURATION + LAST_IDX * STAGGER_OUT) * 1000 + 500;
      const t = setTimeout(() => setPhase('static'), totalFall);
      return () => clearTimeout(t);
    }
  }, [phase, prefersReducedMotion]);

  if (phase === 'static') {
    return (
      <m.span
        initial={prefersReducedMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6 }}
        className="font-display text-2xl sm:text-3xl text-white"
      >
        Swapify
      </m.span>
    );
  }

  return (
    <span className="overflow-hidden h-8 sm:h-9 flex items-center">
      <span className="flex">
        {LOGO_LETTERS.map((letter, i) => {
          const reverseIdx = LAST_IDX - i;

          return (
            <m.span
              key={i}
              className="font-display text-2xl sm:text-3xl text-white inline-block"
              style={{ transformOrigin: 'bottom center' }}
              initial={{ y: -36, rotate: -16, opacity: 0 }}
              animate={
                phase === 'drop'
                  ? { y: 0, rotate: 0, opacity: 1 }
                  : { y: 44, rotate: 20 + reverseIdx * 3, opacity: 0 }
              }
              transition={
                phase === 'drop'
                  ? {
                      delay: i * STAGGER_IN,
                      duration: DROP_IN_DURATION,
                      ease: [0.34, 1.56, 0.64, 1],
                    }
                  : {
                      delay: reverseIdx * STAGGER_OUT,
                      duration: FALL_DURATION,
                      ease: [0.55, 0, 1, 0.45],
                    }
              }
            >
              {letter}
            </m.span>
          );
        })}
      </span>
    </span>
  );
}
