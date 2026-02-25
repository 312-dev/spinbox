'use client';

import { useRef } from 'react';
import { m, useInView } from 'motion/react';
import { springs } from '@/lib/motion';

/* ------------------------------------------------------------------ */
/*  Helpers                                                           */
/* ------------------------------------------------------------------ */

function EyeLabel({ children, dark }: { children: React.ReactNode; dark?: boolean }) {
  return (
    <span
      className="font-mono text-[11px] uppercase tracking-[0.10em]"
      style={{ color: dark ? 'rgba(0,0,0,0.38)' : 'rgba(255,255,255,0.4)' }}
    >
      {children}
    </span>
  );
}

function Badge({ n, dark }: { n: string; dark?: boolean }) {
  return (
    <span
      className="font-mono text-xs font-bold rounded-lg px-2.5 py-1"
      style={{
        background: dark ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.15)',
        color: dark ? 'rgba(0,0,0,0.6)' : '#fff',
      }}
    >
      {n}
    </span>
  );
}

function DecoPill({ children, dark }: { children: React.ReactNode; dark?: boolean }) {
  return (
    <span
      className="inline-block font-mono text-[11px] uppercase tracking-[0.10em] rounded-full px-3 py-1"
      style={{
        border: dark ? '1px solid rgba(0,0,0,0.25)' : '1px solid rgba(255,255,255,0.3)',
        color: dark ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.65)',
      }}
    >
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  Cards                                                             */
/* ------------------------------------------------------------------ */

function VoteCard() {
  return (
    <div className="flex h-full flex-col justify-between">
      {/* Header row */}
      <div className="flex items-start justify-between">
        <h3
          className="font-display font-[800]"
          style={{ fontSize: 20, letterSpacing: '-.02em', lineHeight: 1.25 }}
        >
          drop your picks
        </h3>
        <Badge n="01" />
      </div>

      {/* Mini swipe mockup */}
      <div className="mt-5 space-y-1.5">
        <p className="text-[15px] font-medium leading-tight text-white">Midnight City</p>
        <p className="text-[13px] leading-tight" style={{ opacity: 0.45 }}>
          M83
        </p>
        <div className="mt-3 flex gap-2">
          <span
            className="flex h-8 w-8 items-center justify-center rounded-lg text-sm"
            style={{ background: 'rgba(255,255,255,0.12)' }}
          >
            👍
          </span>
          <span
            className="flex h-8 w-8 items-center justify-center rounded-lg text-sm"
            style={{ background: 'rgba(255,255,255,0.12)' }}
          >
            👎
          </span>
        </div>
      </div>

      {/* Deco pill */}
      <div className="mt-5">
        <DecoPill>✦ Vote</DecoPill>
      </div>
    </div>
  );
}

function StatsCard() {
  return (
    <div className="flex h-full flex-col justify-between">
      {/* Header */}
      <div className="flex items-start justify-end">
        <Badge n="02" />
      </div>

      {/* Big stat */}
      <div className="mt-3">
        <p className="font-display font-[800]" style={{ fontSize: 36, lineHeight: 1 }}>
          14
        </p>
        <p className="mt-0.5 text-sm font-medium" style={{ opacity: 0.7 }}>
          tracks
        </p>
      </div>

      {/* Progress bar */}
      <div className="mt-4">
        <div
          className="h-[3px] w-full rounded-full"
          style={{ background: 'rgba(255,255,255,0.15)' }}
        >
          <div
            className="h-full rounded-full"
            style={{ width: '72%', background: 'rgba(255,255,255,0.5)' }}
          />
        </div>
      </div>

      {/* Sub lines */}
      <div className="mt-3 space-y-1">
        <EyeLabel>3 new this week</EyeLabel>
        <br />
        <EyeLabel>4 members &middot; active now</EyeLabel>
      </div>
    </div>
  );
}

function HeroCard() {
  const steps = [
    'Submit a track \u2192 your crew sees it',
    'Everyone votes \u2014 swipe to decide',
    'Unanimous approval? It\u2019s in.',
  ];

  return (
    <div className="flex h-full flex-col justify-between">
      {/* Heading */}
      <h3
        className="font-display font-[800]"
        style={{
          fontSize: 'clamp(24px, 3vw, 32px)',
          letterSpacing: '-.03em',
          lineHeight: 1.15,
          color: '#111518',
        }}
      >
        the playlist builds itself
      </h3>

      {/* Steps */}
      <ol className="mt-6 space-y-3">
        {steps.map((step, i) => (
          <li key={i} className="flex items-start gap-2.5">
            <span
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-center font-mono text-xs font-bold"
              style={{ background: 'rgba(0,0,0,0.1)', color: '#111518' }}
            >
              {i + 1}
            </span>
            <span className="font-mono text-[13px] leading-snug" style={{ color: '#111518' }}>
              {step}
            </span>
          </li>
        ))}
      </ol>

      {/* Body */}
      <p className="mt-5 text-[15px] leading-relaxed" style={{ color: '#111518', opacity: 0.6 }}>
        Every song earns its spot. No algorithms &mdash; just your friends.
      </p>

      {/* Deco pill */}
      <div className="mt-5">
        <DecoPill dark>✦ How it works</DecoPill>
      </div>
    </div>
  );
}

function ActivityCard() {
  return (
    <div className="flex h-full flex-col justify-between">
      {/* Header */}
      <div className="flex items-start justify-end">
        <Badge n="03" />
      </div>

      {/* Content */}
      <div className="mt-3">
        <h3 className="font-display font-[800]" style={{ fontSize: 16, lineHeight: 1.4 }}>
          alex just vetoed <span className="ml-0.5 inline-block">😤</span>
        </h3>
        <p className="mt-1 text-[13px]" style={{ opacity: 0.45 }}>
          Good 4 U &middot; Olivia
        </p>
      </div>

      {/* Timestamp */}
      <p className="mt-4 text-[13px]" style={{ opacity: 0.28 }}>
        2 min ago
      </p>
    </div>
  );
}

function VibeQuoteCard() {
  return (
    <div className="flex h-full items-center">
      <p
        className="font-display font-[800] italic"
        style={{
          fontSize: 20,
          letterSpacing: '-.02em',
          lineHeight: 1.35,
          color: 'var(--c-text-muted)',
        }}
      >
        &ldquo;your friends are the algorithm&rdquo;
      </p>
    </div>
  );
}

function ApprovedCard() {
  return (
    <div className="flex h-full items-center justify-between gap-4">
      {/* Left — checkmark + label */}
      <div className="flex items-center gap-3">
        <span className="text-[28px] font-bold" style={{ color: 'var(--c-secondary)' }}>
          ✓
        </span>
        <span className="font-display text-[17px] font-[800]" style={{ color: 'var(--c-text)' }}>
          Unanimous
        </span>
      </div>

      {/* Right — track info + pill */}
      <div className="flex items-center gap-3">
        <div className="text-right">
          <p className="text-[15px] font-medium leading-tight text-foreground">Earn Your Spot</p>
          <p className="mt-0.5 text-[13px]" style={{ opacity: 0.45 }}>
            The Algorithm
          </p>
        </div>
        <span
          className="shrink-0 rounded-full font-mono text-[11px] uppercase tracking-[0.10em] px-3 py-1"
          style={{
            background: 'var(--c-secondary)',
            color: 'var(--c-ink)',
          }}
        >
          now playing
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Grid                                                              */
/* ------------------------------------------------------------------ */

interface CardDef {
  key: string;
  bg: string;
  text: string;
  span: string;
  rotate?: number;
  padding?: string;
  border?: string;
  render: () => React.ReactNode;
}

const cards: CardDef[] = [
  {
    key: 'vote',
    bg: 'var(--c-primary)',
    text: '#ffffff',
    span: 'lg:col-span-1 lg:row-span-1',
    rotate: -1,
    render: () => <VoteCard />,
  },
  {
    key: 'stats',
    bg: 'var(--c-tertiary)',
    text: '#ffffff',
    span: 'lg:col-span-1 lg:row-span-1',
    render: () => <StatsCard />,
  },
  {
    key: 'hero',
    bg: 'var(--c-secondary)',
    text: '#111518',
    span: 'lg:col-span-2 lg:row-span-2 md:col-span-2',
    padding: 'p-7',
    render: () => <HeroCard />,
  },
  {
    key: 'activity',
    bg: 'var(--c-quaternary)',
    text: '#ffffff',
    span: 'lg:col-span-1 lg:row-span-1',
    rotate: 0.5,
    render: () => <ActivityCard />,
  },
  {
    key: 'vibe',
    bg: 'var(--c-ink)',
    text: 'var(--c-text)',
    span: 'lg:col-span-1 lg:row-span-1',
    rotate: -1,
    border: '1px solid var(--c-border)',
    render: () => <VibeQuoteCard />,
  },
  {
    key: 'approved',
    bg: 'var(--c-surface)',
    text: 'var(--c-text)',
    span: 'lg:col-span-2 md:col-span-2',
    render: () => <ApprovedCard />,
  },
];

export default function BentoGrid() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '-40px' });

  return (
    <section className="px-4 md:px-8 lg:px-10 py-8 md:py-12">
      <div
        ref={ref}
        className="mx-auto grid max-w-[1100px] grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4"
      >
        {cards.map((card, i) => (
          <m.div
            key={card.key}
            initial={{ opacity: 0, y: 24 }}
            animate={inView ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }}
            transition={{ ...springs.gentle, delay: i * 0.08 }}
            className={`${card.span} ${card.padding ?? 'p-6'} rounded-[20px] hover:scale-[1.015] transition-transform duration-200`}
            style={{
              backgroundColor: card.bg,
              color: card.text,
              rotate: card.rotate ? `${card.rotate}deg` : undefined,
              border: card.border,
            }}
          >
            {card.render()}
          </m.div>
        ))}
      </div>
    </section>
  );
}
