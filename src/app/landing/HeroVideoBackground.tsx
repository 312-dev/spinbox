'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

const ALL_HERO_VIDEOS = [
  '/videos/hero-1.mp4',
  '/videos/hero-2.mp4',
  '/videos/hero-3.mp4',
  '/videos/hero-4.mp4',
  '/videos/hero-5.mp4',
  '/videos/hero-6.mp4',
  '/videos/hero-7.mp4',
  '/videos/hero-8.mp4',
  '/videos/hero-9.mp4',
  '/videos/hero-10.mp4',
  '/videos/hero-11.mp4',
];

/** Pick `count` random items from `arr` (Fisher-Yates partial shuffle). */
function pickRandom<T>(arr: T[], count: number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy.slice(0, count);
}

const FADE_MS = 1200;
const CLIP_DURATION_MS = 5000;
const VIDEO_OPACITY = 0.55;

/** Load a video, seek to a random point with at least `minRemaining` seconds left, and play. */
function loadAtRandomTime(video: HTMLVideoElement, src: string, minRemaining: number) {
  video.src = src;
  video.load();

  const onReady = () => {
    video.removeEventListener('loadedmetadata', onReady);
    const maxStart = Math.max(0, video.duration - minRemaining);
    if (maxStart > 0) {
      video.currentTime = Math.random() * maxStart;
    }
    video.play().catch(() => {});
  };

  video.addEventListener('loadedmetadata', onReady);
}

/**
 * Two overlapping <video> elements that true-crossfade into each other.
 * On mount, picks 3 random clips and cycles through them.
 * Each clip starts at a random position (with at least 5s remaining).
 */
export default function HeroVideoBackground() {
  const clips = useMemo(() => pickRandom(ALL_HERO_VIDEOS, 3), []);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [frontLayer, setFrontLayer] = useState<0 | 1>(0);
  const ref0 = useRef<HTMLVideoElement>(null);
  const ref1 = useRef<HTMLVideoElement>(null);
  const videoRefs = useMemo(() => [ref0, ref1] as const, []);

  // Initial load: front layer gets clip 0
  useEffect(() => {
    const v = videoRefs[0].current;
    if (v && clips[0]) loadAtRandomTime(v, clips[0], CLIP_DURATION_MS / 1000);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cycle: every CLIP_DURATION_MS, preload next clip on back layer, then swap
  useEffect(() => {
    const id = setTimeout(() => {
      const nextIdx = (currentIdx + 1) % clips.length;
      const backLayer: 0 | 1 = frontLayer === 0 ? 1 : 0;

      const v = videoRefs[backLayer].current;
      const nextClip = clips[nextIdx];
      if (v && nextClip) loadAtRandomTime(v, nextClip, CLIP_DURATION_MS / 1000);

      setFrontLayer(backLayer);
      setCurrentIdx(nextIdx);
    }, CLIP_DURATION_MS);

    return () => clearTimeout(id);
  }, [currentIdx, frontLayer, clips, videoRefs]);

  const layerClass =
    'absolute inset-0 w-full h-full object-cover transition-opacity ease-in-out motion-reduce:hidden';

  return (
    <>
      <video
        ref={ref0}
        muted
        playsInline
        className={layerClass}
        style={{
          opacity: frontLayer === 0 ? VIDEO_OPACITY : 0,
          transitionDuration: `${FADE_MS}ms`,
        }}
        aria-hidden="true"
        tabIndex={-1}
      />
      <video
        ref={ref1}
        muted
        playsInline
        className={layerClass}
        style={{
          opacity: frontLayer === 1 ? VIDEO_OPACITY : 0,
          transitionDuration: `${FADE_MS}ms`,
        }}
        aria-hidden="true"
        tabIndex={-1}
      />
    </>
  );
}
