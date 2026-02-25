'use client';

import { useRef, useState, useEffect } from 'react';
import { m, useInView, useReducedMotion, AnimatePresence } from 'motion/react';
import {
  GithubLogoIcon,
  EnvelopeIcon,
  GlobeIcon,
  ThumbsUpIcon,
  ThumbsDownIcon,
  FireIcon,
  HeartIcon,
  MusicNoteIcon,
} from '@phosphor-icons/react';
import { springs } from '@/lib/motion';
import FilmGrain from '@/components/FilmGrain';
import SpotifyIcon from './SpotifyIcon';

interface CTAFooterProps {
  onGetStarted: () => void;
  onContact?: () => void;
}

/**
 * Call-to-action section with "Your crew is the algorithm" headline,
 * Spotify CTA button, and a minimal footer with legal + links.
 */
type FooterLink = {
  label: string;
  href: string;
  action?: 'getStarted' | 'contact';
  external?: boolean;
};

const footerLinks: Record<string, FooterLink[]> = {
  Product: [
    { label: 'How It Works', href: '#features' },
    { label: 'Get Started', href: '#', action: 'getStarted' },
    { label: 'Spotify Integration', href: 'https://spotify.com', external: true },
  ],
  Resources: [
    { label: 'FAQs', href: '/faq' },
    { label: 'Help Center', href: '/help' },
    { label: 'Status', href: 'https://status.312.dev', external: true },
  ],
  Company: [
    { label: 'About', href: '/about' },
    { label: 'Contact', href: '#', action: 'contact' },
    { label: 'GitHub', href: 'https://github.com/312-dev', external: true },
  ],
  Legal: [
    { label: 'Privacy Policy', href: '/privacy' },
    { label: 'Terms of Use', href: '/terms' },
    { label: 'Cookie Policy', href: '/cookies' },
  ],
};

/* ── VHS Glitch line ── */

const headlineStyle: React.CSSProperties = {
  fontSize: 'clamp(34px, 5vw, 58px)',
  fontWeight: 800,
  letterSpacing: '-.04em',
  lineHeight: 1.05,
};

const scanlineGradient =
  'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.15) 2px, rgba(0,0,0,0.15) 4px)';

function GlitchLine({
  text,
  color,
  delay,
  active,
  reducedMotion,
  children,
}: {
  text: string;
  color: string;
  delay: number;
  active: boolean;
  reducedMotion: boolean;
  children?: React.ReactNode;
}) {
  if (reducedMotion || !active) {
    return (
      <span className="relative block" style={{ lineHeight: 1.05 }}>
        <span className="font-display relative" style={{ ...headlineStyle, color }}>
          {children ?? text}
        </span>
      </span>
    );
  }

  return (
    <span className="relative block" style={{ lineHeight: 1.05 }}>
      {/* Cyan ghost — always plain text (fades to 0) */}
      <m.span
        aria-hidden
        className="pointer-events-none absolute inset-0 font-display"
        style={{ ...headlineStyle, color: '#00FFFF', mixBlendMode: 'screen' }}
        initial={{ x: -16, opacity: 0.8 }}
        animate={{ x: 0, opacity: 0 }}
        transition={{ duration: 1.4, ease: [0.25, 0.1, 0.25, 1], delay }}
      >
        {text}
      </m.span>

      {/* Magenta ghost — always plain text (fades to 0) */}
      <m.span
        aria-hidden
        className="pointer-events-none absolute inset-0 font-display"
        style={{ ...headlineStyle, color: '#FF00FF', mixBlendMode: 'screen' }}
        initial={{ x: 16, opacity: 0.8 }}
        animate={{ x: 0, opacity: 0 }}
        transition={{ duration: 1.4, ease: [0.25, 0.1, 0.25, 1], delay }}
      >
        {text}
      </m.span>

      {/* Scanlines */}
      <m.span
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{ background: scanlineGradient }}
        initial={{ opacity: 0.7 }}
        animate={{ opacity: 0 }}
        transition={{ duration: 1.8, ease: 'easeOut', delay }}
      />

      {/* Real text — jitter settle */}
      <m.span
        className="font-display relative"
        style={{ ...headlineStyle, color }}
        initial={{ x: 0 }}
        animate={{ x: [0, -4, 3, -1, 0] }}
        transition={{ duration: 1, ease: 'easeOut', delay }}
      >
        {children ?? text}
      </m.span>
    </span>
  );
}

/* ── Reaction slot icons ── */

const slotReactions = [
  { Icon: ThumbsUpIcon, label: 'thumbs up' },
  { Icon: ThumbsDownIcon, label: 'thumbs down' },
  { Icon: FireIcon, label: 'fire' },
  { Icon: HeartIcon, label: 'love' },
  { Icon: MusicNoteIcon, label: 'music' },
];

/**
 * CRT-style cycling reaction icon slot.
 * Icons transition with a vertical compress/expand (channel-change) effect
 * plus subtle horizontal jitter and a scanline flash.
 */
function ReactionSlot({ active, startDelay = 0 }: { active: boolean; startDelay?: number }) {
  const reducedMotion = useReducedMotion() ?? false;
  const [index, setIndex] = useState(0);
  const [cycling, setCycling] = useState(false);

  useEffect(() => {
    if (!active || reducedMotion) return;
    const timeout = setTimeout(() => setCycling(true), startDelay * 1000);
    return () => clearTimeout(timeout);
  }, [active, startDelay, reducedMotion]);

  useEffect(() => {
    if (!cycling) return;
    const interval = setInterval(() => {
      setIndex((prev) => (prev + 1) % slotReactions.length);
    }, 2200);
    return () => clearInterval(interval);
  }, [cycling]);

  const { Icon, label } = slotReactions[
    index % slotReactions.length
  ] as (typeof slotReactions)[number];

  return (
    <span
      className="relative inline-block overflow-hidden"
      style={{ width: '1.15em', height: '1.15em', verticalAlign: '-0.22em' }}
      role="img"
      aria-label={label}
    >
      {/* Icon — CRT channel-change: warp the icon itself */}
      <AnimatePresence mode="wait" initial={false}>
        <m.span
          key={index}
          className="absolute inset-0 flex items-center justify-center"
          initial={{ scaleY: 0, scaleX: 1.3, opacity: 0.4, skewX: -8, filter: 'blur(3px)' }}
          animate={{
            scaleY: 1,
            scaleX: 1,
            opacity: 1,
            skewX: 0,
            filter: 'blur(0px)',
            x: [4, -2, 1, 0],
            transition: {
              scaleY: { type: 'spring', stiffness: 700, damping: 28 },
              scaleX: { type: 'spring', stiffness: 500, damping: 25 },
              skewX: { type: 'spring', stiffness: 500, damping: 25 },
              filter: { duration: 0.2 },
              opacity: { duration: 0.1 },
              x: { duration: 0.25, ease: 'easeOut' },
            },
          }}
          exit={{
            scaleY: 0,
            scaleX: 1.3,
            opacity: 0.4,
            skewX: 8,
            filter: 'blur(3px)',
            transition: { duration: 0.12, ease: 'easeIn' },
          }}
        >
          <Icon weight="fill" style={{ width: '0.85em', height: '0.85em', color: 'inherit' }} />
        </m.span>
      </AnimatePresence>
    </span>
  );
}

export default function CTAFooter({ onGetStarted, onContact }: CTAFooterProps) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '-60px' });
  const reducedMotion = useReducedMotion() ?? false;

  return (
    <>
      {/* CTA Block */}
      <section
        ref={ref}
        className="dark relative overflow-hidden"
        style={{ backgroundColor: 'var(--c-ink)' }}
      >
        <FilmGrain />
        <m.div
          initial={{ opacity: 0, y: 30 }}
          animate={inView ? { opacity: 1, y: 0 } : { opacity: 0, y: 30 }}
          transition={springs.gentle}
          className="relative z-10 mx-auto max-w-3xl px-5 py-10 text-center md:px-12 md:py-14"
        >
          {/* Eyebrow */}
          <p
            className="font-mono text-xs uppercase"
            style={{
              letterSpacing: '.12em',
              color: 'var(--c-text-subtle)',
            }}
          >
            start listening &middot; start sharing
          </p>

          {/* Heading — VHS glitch reveal */}
          <h2 className="mt-6">
            <GlitchLine
              text="drop your picks."
              color="var(--c-primary)"
              delay={0.6}
              active={inView}
              reducedMotion={reducedMotion}
            />
            <GlitchLine
              text="rate your crew's taste."
              color="var(--c-text)"
              delay={1.4}
              active={inView}
              reducedMotion={reducedMotion}
            >
              rate <ReactionSlot active={inView} startDelay={3} /> your crew&apos;s taste.
            </GlitchLine>
          </h2>

          {/* CTA Button */}
          <button
            onClick={onGetStarted}
            className="btn-3d mt-6 inline-flex cursor-pointer items-center gap-2.5 rounded-xl font-display font-[800] text-text-on-accent"
            style={
              {
                backgroundColor: 'var(--c-primary)',
                fontSize: 'clamp(16px, 1.5vw, 18px)',
                padding: '15px 46px',
                '--btn-3d-shadow': '#1e3a52',
              } as React.CSSProperties
            }
          >
            <SpotifyIcon className="w-5 h-5" />
            get started — it&apos;s free
          </button>

          {/* Meta text */}
          <p
            className="mt-3 font-mono text-[13px]"
            style={{
              letterSpacing: '.04em',
              color: 'var(--c-text-subtle)',
            }}
          >
            works with spotify &middot; free to use &middot; no algorithms
          </p>
        </m.div>
      </section>

      {/* Footer — distinct color block */}
      <footer style={{ backgroundColor: 'var(--c-surface)' }}>
        {/* Link Columns */}
        <m.div
          initial={{ opacity: 0, y: 16 }}
          animate={inView ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
          transition={{ ...springs.gentle, delay: 0.12 }}
          className="mx-auto grid max-w-[960px] grid-cols-2 gap-x-6 gap-y-8 px-5 pt-12 pb-10 md:grid-cols-4 md:px-12"
        >
          {Object.entries(footerLinks).map(([heading, links]) => (
            <div key={heading}>
              <h3
                className="font-mono text-xs uppercase mb-4"
                style={{ letterSpacing: '.12em', color: 'var(--c-primary)' }}
              >
                {heading}
              </h3>
              <ul className="space-y-3">
                {links.map((link) => (
                  <li key={link.label}>
                    {link.action ? (
                      <button
                        onClick={
                          link.action === 'getStarted'
                            ? onGetStarted
                            : link.action === 'contact'
                              ? onContact
                              : undefined
                        }
                        className="text-base transition-colors cursor-pointer text-(--c-text-muted) hover:text-foreground hover:animate-[glow-flicker_3s_ease-in-out_infinite]"
                      >
                        {link.label}
                      </button>
                    ) : (
                      <a
                        href={link.href}
                        {...(link.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                        className="text-base transition-colors text-(--c-text-muted) hover:text-foreground hover:animate-[glow-flicker_3s_ease-in-out_infinite]"
                      >
                        {link.label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </m.div>

        {/* Bottom bar */}
        <div className="mx-auto max-w-[960px]" style={{ borderTop: '1px solid var(--c-border)' }} />
        <m.div
          initial={{ opacity: 0 }}
          animate={inView ? { opacity: 1 } : { opacity: 0 }}
          transition={{ ...springs.gentle, delay: 0.2 }}
          className="mx-auto flex max-w-[960px] items-center justify-between px-5 py-6 md:px-12"
        >
          {/* Copyright */}
          <span className="font-mono text-xs" style={{ color: 'var(--c-text-subtle)' }}>
            &copy; 2026 312.dev LLC. All rights reserved.
          </span>

          {/* Social icons */}
          <div className="flex items-center gap-4">
            <a
              href="https://github.com/312-dev"
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors text-(--c-text-subtle) hover:text-foreground hover:animate-[glow-flicker-icon_3s_ease-in-out_infinite]"
              aria-label="GitHub"
            >
              <GithubLogoIcon className="h-4 w-4" weight="fill" />
            </a>
            <a
              href="mailto:hello@312.dev"
              className="transition-colors text-(--c-text-subtle) hover:text-foreground hover:animate-[glow-flicker-icon_3s_ease-in-out_infinite]"
              aria-label="Email"
            >
              <EnvelopeIcon className="h-4 w-4" weight="fill" />
            </a>
            <a
              href="https://312.dev"
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors text-(--c-text-subtle) hover:text-foreground hover:animate-[glow-flicker-icon_3s_ease-in-out_infinite]"
              aria-label="312.dev website"
            >
              <GlobeIcon className="h-4 w-4" weight="fill" />
            </a>
          </div>
        </m.div>
      </footer>
    </>
  );
}
