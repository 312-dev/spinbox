'use client';

import { useRef } from 'react';
import { m, useInView } from 'motion/react';
import { springs } from '@/lib/motion';
import FilmGrain from '@/components/FilmGrain';

interface ColumnData {
  eye: string;
  heading: string;
  body: string;
}

const columns: ColumnData[] = [
  {
    eye: '01 / Spinbox',
    heading: 'drop your picks',
    body: 'Every track you submit goes to your crew\u2019s vote. No mid tracks survive.',
  },
  {
    eye: '02 / The Circle',
    heading: 'your friends are the algorithm',
    body: 'Invite your crew. Build a shared taste. No strangers \u2014 just the people you trust.',
  },
  {
    eye: '03 / On Repeat',
    heading: 'only the heat survives',
    body: 'Full approval gets it added. One veto kills it. Every track earns its spot.',
  },
];

/**
 * 3-column solid-color grid. The middle column uses the page background
 * creating a "window" depth effect against the flanking celadon and amber panels.
 * Tight padding so the strip fits in the initial viewport alongside hero + marquee.
 */
export default function FeatureStrip() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '-40px' });

  const columnStyles: { bg: string; text: string; eyeOpacity: string }[] = [
    { bg: 'var(--c-secondary)', text: '#111518', eyeOpacity: '0.35' },
    { bg: 'var(--c-bg)', text: 'var(--c-text)', eyeOpacity: '0.35' },
    { bg: 'var(--c-tertiary)', text: '#111518', eyeOpacity: '0.35' },
  ];

  return (
    <section
      id="features"
      ref={ref}
      className="w-full border-y scroll-mt-14"
      style={{ borderColor: 'var(--c-border)' }}
    >
      <div className="grid grid-cols-1 lg:grid-cols-3">
        {columns.map((col, i) => (
          <m.div
            key={col.eye}
            initial={{ opacity: 0, y: 20 }}
            animate={inView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
            transition={{ ...springs.gentle, delay: i * 0.1 }}
            className="relative overflow-hidden px-7 py-8 md:px-8 md:py-9"
            style={{
              backgroundColor: columnStyles[i]?.bg,
              color: columnStyles[i]?.text,
            }}
          >
            <FilmGrain />

            {/* Eyebrow */}
            <p
              className="relative z-10 font-mono text-xs uppercase"
              style={{
                letterSpacing: '.10em',
                opacity: columnStyles[i]?.eyeOpacity,
              }}
            >
              {col.eye}
            </p>

            {/* Heading */}
            <h3
              className="relative z-10 font-display mt-3 font-[800]"
              style={{
                fontSize: 'clamp(21px, 2.2vw, 24px)',
                letterSpacing: '-.02em',
                lineHeight: 1.2,
                marginBottom: '8px',
              }}
            >
              {col.heading}
            </h3>

            {/* Body */}
            <p
              className="relative z-10 font-display font-normal"
              style={{
                fontSize: 'clamp(16px, 1.8vw, 17px)',
                lineHeight: 1.6,
                opacity: 0.55,
              }}
            >
              {col.body}
            </p>
          </m.div>
        ))}
      </div>
    </section>
  );
}
