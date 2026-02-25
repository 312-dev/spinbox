'use client';

import FilmGrain from '@/components/FilmGrain';

const items = [
  'drop a track',
  'crew votes',
  'only the heat survives',
  'no mid tracks',
  'your friends are the algorithm',
];

/** Each phrase gets a different keyframe + prime-ish duration so they never sync */
const flickerVariants = [
  { name: 'flicker-a', duration: '11s' },
  { name: 'flicker-b', duration: '13s' },
  { name: 'flicker-c', duration: '9s' },
  { name: 'flicker-b', duration: '15s' },
  { name: 'flicker-a', duration: '10s' },
];

/**
 * Scrolling ticker band with seamless looping marquee.
 * Uses the `marquee-scroll` keyframe defined in globals.css.
 */
export default function MarqueeBand() {
  /** Render a single set of items with dot dividers */
  const renderItems = () =>
    items.map((item, i) => (
      <span key={i} className="flex items-center whitespace-nowrap">
        <span
          className="font-mono text-[13px] uppercase"
          style={{
            letterSpacing: '.10em',
            color: 'rgba(255,255,255,0.85)',
            animation: `${flickerVariants[i % 5]!.name} ${flickerVariants[i % 5]!.duration} ease-in-out infinite`,
          }}
        >
          {item}
        </span>
        <span
          className="ml-4 mr-4 select-none"
          style={{ color: 'rgba(255,255,255,0.35)' }}
          aria-hidden="true"
        >
          &middot;
        </span>
      </span>
    ));

  return (
    <div
      className="relative w-full overflow-hidden"
      style={{
        backgroundColor: 'var(--c-primary)',
        padding: '11px 0',
      }}
    >
      <FilmGrain />
      {/* Outer div handles tape wobble (translateY), inner handles scroll (translateX) */}
      <div style={{ animation: 'tape-wobble 12s ease-in-out infinite' }}>
        <div
          className="flex whitespace-nowrap"
          style={{
            animation: 'marquee-scroll 18s linear infinite',
          }}
        >
          {renderItems()}
          {renderItems()}
        </div>
      </div>
    </div>
  );
}
