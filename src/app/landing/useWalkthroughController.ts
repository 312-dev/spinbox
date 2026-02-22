'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import type { MockupPhase } from './types';
import { WALKTHROUGH_STEPS, TRANSITION_MS, IDLE_RESUME_MS } from './types';

export default function useWalkthroughController() {
  const prefersReduced = useReducedMotion();
  const [currentStep, setCurrentStep] = useState(0);
  const [phase, setPhase] = useState<MockupPhase>('resting');
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);
  const [listenProgress, setListenProgress] = useState(0);
  const [showOverlay, setShowOverlay] = useState(false);
  const [selectedEmoji, setSelectedEmoji] = useState<string | null>(null);
  const [espressoVisible, setEspressoVisible] = useState(false);

  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const transitionRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heroRef = useRef<HTMLElement | null>(null);

  const totalSteps = WALKTHROUGH_STEPS.length;
  const stepConfig = WALKTHROUGH_STEPS[currentStep]!;

  // Enter a step -- set resting briefly, then target phase
  const enterStep = useCallback((stepIdx: number) => {
    if (transitionRef.current) clearTimeout(transitionRef.current);
    setPhase('resting');
    setListenProgress(0);
    setShowOverlay(false);
    setSelectedEmoji(null);
    setEspressoVisible(false);
    transitionRef.current = setTimeout(() => {
      setCurrentStep(stepIdx);
      setPhase(WALKTHROUGH_STEPS[stepIdx]!.phase);
    }, TRANSITION_MS);
  }, []);

  // Auto-play: advance after step duration
  useEffect(() => {
    if (!isAutoPlaying || prefersReduced) return;
    if (phase === 'resting' || phase === 'reset') return;

    const timer = setTimeout(() => {
      const next = (currentStep + 1) % totalSteps;
      enterStep(next);
    }, stepConfig.duration);
    return () => clearTimeout(timer);
  }, [
    isAutoPlaying,
    prefersReduced,
    phase,
    currentStep,
    totalSteps,
    stepConfig.duration,
    enterStep,
  ]);

  // Kick off the first step on mount
  useEffect(() => {
    if (prefersReduced) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sync initial state on mount
      setPhase(WALKTHROUGH_STEPS[0]!.phase);
      setEspressoVisible(true);
      return;
    }
    const t = setTimeout(() => {
      setPhase(WALKTHROUGH_STEPS[0]!.phase);
    }, TRANSITION_MS);
    return () => clearTimeout(t);
  }, [prefersReduced]);

  // Manual nav helpers
  const pauseAutoPlay = useCallback(() => {
    setIsAutoPlaying(false);
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    idleTimerRef.current = setTimeout(() => setIsAutoPlaying(true), IDLE_RESUME_MS);
  }, []);

  const goToStep = useCallback(
    (n: number) => {
      const clamped = Math.max(0, Math.min(n, totalSteps - 1));
      pauseAutoPlay();
      enterStep(clamped);
    },
    [totalSteps, pauseAutoPlay, enterStep]
  );

  const goNext = useCallback(() => {
    goToStep((currentStep + 1) % totalSteps);
  }, [currentStep, totalSteps, goToStep]);

  const goPrev = useCallback(() => {
    goToStep((currentStep - 1 + totalSteps) % totalSteps);
  }, [currentStep, totalSteps, goToStep]);

  // Keyboard nav (arrow keys)
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      }
    }
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [goPrev, goNext]);

  // Sub-timers: listen progress
  useEffect(() => {
    if (phase !== 'listening') {
      setListenProgress(0); // eslint-disable-line react-hooks/set-state-in-effect -- reset on phase change
      return;
    }
    const t1 = setTimeout(() => setListenProgress(1), 1200);
    const t2 = setTimeout(() => setListenProgress(2), 2800);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [phase]);

  // Sub-timers: reaction overlay
  useEffect(() => {
    if (phase !== 'reaction') {
      setShowOverlay(false); // eslint-disable-line react-hooks/set-state-in-effect -- reset on phase change
      setSelectedEmoji(null);
      return;
    }
    const t1 = setTimeout(() => setShowOverlay(true), 800);
    const t2 = setTimeout(() => setSelectedEmoji('\uD83D\uDD25'), 1800);
    const t3 = setTimeout(() => setShowOverlay(false), 6000);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [phase]);

  // Sub-timers: espresso visibility
  useEffect(() => {
    if (phase === 'song-added' || phase === 'listening' || phase === 'reaction') {
      setEspressoVisible(true); // eslint-disable-line react-hooks/set-state-in-effect -- sync with phase
    } else if (phase === 'archive') {
      setEspressoVisible(true);
      const t = setTimeout(() => setEspressoVisible(false), 3000);
      return () => clearTimeout(t);
    } else {
      setEspressoVisible(false);
    }
  }, [phase]);

  // Cleanup
  useEffect(() => {
    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      if (transitionRef.current) clearTimeout(transitionRef.current);
    };
  }, []);

  return {
    currentStep,
    totalSteps,
    stepConfig,
    phase,
    isAutoPlaying,
    goNext,
    goPrev,
    goToStep,
    heroRef,
    listenProgress,
    showOverlay,
    selectedEmoji,
    espressoVisible,
  };
}
