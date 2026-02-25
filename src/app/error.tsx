'use client';

import { useEffect } from 'react';
import Link from 'next/link';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Unhandled error:', error);
  }, [error]);

  return (
    <div className="min-h-screen gradient-bg-radial flex flex-col items-center justify-center px-6 text-center">
      <div className="mb-6 flex items-center justify-center gap-3 md:hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/icons/spinbox-logo.svg"
          alt=""
          width={36}
          height={36}
          className="shrink-0 drop-shadow-[0_0_14px_rgba(56,104,144,0.35)]"
          aria-hidden="true"
        />
        <span className="text-2xl font-display text-text-primary tracking-tight">Spinbox</span>
      </div>

      <h1 className="text-3xl font-display text-text-primary mb-3">something went wrong</h1>
      <p className="text-text-secondary mb-8 max-w-xs" style={{ textWrap: 'balance' }}>
        an unexpected error occurred. please try again.
      </p>

      {process.env.NODE_ENV === 'development' && error.message && (
        <div className="glass border-danger/30 rounded-xl p-4 mb-6 text-sm text-danger max-w-md w-full text-left font-mono break-words">
          {error.message}
        </div>
      )}

      <div className="flex flex-col items-center gap-3">
        <button
          onClick={reset}
          className="btn-pill btn-pill-primary text-base px-8 py-3 shadow-lg shadow-brand/20"
        >
          try again
        </button>
        <Link
          href="/dashboard"
          className="text-sm text-text-tertiary hover:text-text-secondary transition-colors"
        >
          back to playlists
        </Link>
      </div>
    </div>
  );
}
