'use client';

import { m, AnimatePresence } from 'motion/react';
import { springs } from '@/lib/motion';
import { WALKTHROUGH_STEPS } from './types';

export default function WalkthroughNarration({
  currentStep,
  onGoToStep,
}: {
  currentStep: number;
  onGoToStep: (n: number) => void;
}) {
  const step = WALKTHROUGH_STEPS[currentStep]!;
  return (
    <>
      {/* Rotating subtitle — natural height anchored to longest step so layout never shifts */}
      <div className="relative mb-4 sm:mb-6">
        {/* Height anchor — opacity-0 so it's invisible but still occupies space */}
        <p
          className="opacity-0 select-none pointer-events-none text-lg sm:text-xl font-normal max-w-sm mx-auto lg:mx-0"
          aria-hidden="true"
        >
          Just listen on Spotify. Once everyone&apos;s heard a track, it leaves the Swaplist
          automatically.
        </p>
        <AnimatePresence mode="wait">
          <m.p
            key={currentStep}
            className="absolute inset-x-0 top-0 text-lg sm:text-xl font-normal text-white/90 max-w-sm mx-auto lg:mx-0 drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={springs.snappy}
          >
            {step.subtitle}
          </m.p>
        </AnimatePresence>
      </div>

      {/* Clickable step dots */}
      <div className="flex items-center gap-1.5 mb-3 sm:mb-8 justify-center lg:justify-start">
        {WALKTHROUGH_STEPS.map((s, i) => (
          <button
            key={s.id}
            onClick={() => onGoToStep(i)}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              i === currentStep ? 'w-5 bg-brand' : 'w-1.5 bg-white/20 hover:bg-white/40'
            }`}
            aria-label={`Step ${i + 1}`}
          />
        ))}
      </div>
    </>
  );
}
