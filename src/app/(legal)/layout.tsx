import type { Metadata } from 'next';
import Link from 'next/link';
import FilmGrain from '@/components/FilmGrain';
import LegalNav from './LegalNav';

export const metadata: Metadata = {
  robots: 'noindex',
};

const LAST_UPDATED = 'February 24, 2026';

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-dvh overflow-hidden" style={{ background: 'var(--c-ink)' }}>
      <FilmGrain opacity={0.04} />

      {/* Ambient glow */}
      <div
        className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2"
        aria-hidden
        style={{
          width: '900px',
          height: '500px',
          background: 'radial-gradient(ellipse, rgba(56, 104, 144, 0.10) 0%, transparent 70%)',
        }}
      />

      {/* Header — matches LandingNav structure */}
      <header className="relative z-20" style={{ background: 'var(--c-ink)' }}>
        <div className="relative mx-auto flex h-14 max-w-[1100px] items-center justify-between px-5 md:px-12">
          <FilmGrain />

          {/* Logo — same sizes as LandingNav */}
          <Link href="/" className="flex items-center gap-2 transition-opacity hover:opacity-80">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icons/spinbox-landing-logo.svg"
              alt=""
              className="h-[30px] w-auto"
              aria-hidden="true"
            />
            <span
              className="text-[25px] uppercase leading-none"
              style={{
                fontFamily: 'var(--font-logo), system-ui, sans-serif',
                letterSpacing: '0.06em',
                color: '#E08090',
              }}
            >
              spinbox
            </span>
          </Link>

          <LegalNav />
        </div>
      </header>

      {/* Content */}
      <main className="relative z-10 mx-auto max-w-[1100px] px-5 py-12 md:px-12 md:py-20 legal-prose">
        {children}
      </main>

      {/* Footer — matches landing bottom bar */}
      <footer style={{ backgroundColor: 'var(--c-surface)' }}>
        <div
          className="mx-auto max-w-[1100px]"
          style={{ borderTop: '1px solid var(--c-border)' }}
        />
        <div className="mx-auto flex max-w-[1100px] items-center justify-between px-5 py-6 md:px-12">
          <span className="font-mono text-xs" style={{ color: 'var(--c-text-subtle)' }}>
            &copy; 2026 312.dev LLC &middot; Updated {LAST_UPDATED}
          </span>
          <Link
            href="/"
            className="font-mono text-xs uppercase transition-colors hover:text-white"
            style={{ letterSpacing: '.08em', color: 'rgba(255,255,255,.32)' }}
          >
            Back to Spinbox
          </Link>
        </div>
      </footer>
    </div>
  );
}
