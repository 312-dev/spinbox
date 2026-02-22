'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';

function CopyIcon({ copied }: { copied: boolean }) {
  return (
    <svg
      className="w-4 h-4 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {copied ? (
        <path d="M20 6 9 17l-5-5" />
      ) : (
        <>
          <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </>
      )}
    </svg>
  );
}

function useCopy(text: string) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return { copied, copy };
}

function CopyInput({ text, label }: { text: string; label: string }) {
  const { copied, copy } = useCopy(text);

  return (
    <div className="space-y-1.5">
      <p className="text-xs text-text-tertiary">{label}</p>
      <div className="relative">
        <input
          type="text"
          value={text}
          readOnly
          disabled
          className="input-glass w-full text-sm font-mono pr-10 opacity-80"
        />
        <button
          onClick={copy}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-text-tertiary hover:text-brand transition-colors"
          title="Copy to clipboard"
        >
          <CopyIcon copied={copied} />
        </button>
      </div>
    </div>
  );
}

function InlineCopyButton({ text }: { text: string }) {
  const { copied, copy } = useCopy(text);

  return (
    <button
      onClick={copy}
      className="inline-flex items-center gap-1.5 text-brand hover:text-brand-hover transition-colors"
      title="Copy to clipboard"
    >
      <CopyIcon copied={copied} />
    </button>
  );
}

function AddUserContent() {
  const searchParams = useSearchParams();
  const clientId = searchParams.get('clientId') || '';
  const email = searchParams.get('email') || '';

  // Direct link to user management page (skips Settings > scroll)
  const userManagementUrl = clientId
    ? `https://developer.spotify.com/dashboard/${clientId}/users`
    : 'https://developer.spotify.com/dashboard';

  return (
    <div className="min-h-screen gradient-bg-radial flex flex-col items-center px-5 py-10">
      <div className="w-full max-w-md space-y-6">
        {/* Branding */}
        <div className="flex items-center justify-center gap-2.5">
          <svg
            width="28"
            height="28"
            viewBox="0 0 512 512"
            fill="currentColor"
            className="shrink-0 text-brand drop-shadow-[0_0_14px_rgba(56,189,248,0.35)]"
            aria-hidden="true"
          >
            <g transform="translate(0,512) scale(0.1,-0.1)">
              <path d="M1483 5105 c-170 -46 -304 -181 -348 -350 -12 -47 -15 -123 -15 -372 l0 -313 -47 23 c-100 50 -152 62 -273 62 -94 0 -128 -4 -185 -23 -109 -36 -193 -88 -271 -167 -244 -247 -244 -643 1 -891 254 -257 657 -258 907 -1 l48 48 872 -386 873 -387 2 -111 c1 -62 3 -123 5 -137 3 -23 -51 -54 -802 -471 l-805 -447 -3 304 c-3 341 -1 351 64 400 l37 29 217 5 217 5 37 29 c71 54 85 151 32 221 -46 59 -72 65 -293 65 -217 0 -285 -11 -375 -56 -71 -36 -159 -123 -197 -193 -56 -106 -61 -143 -61 -488 l0 -313 -47 23 c-100 50 -152 62 -273 62 -94 0 -128 -4 -185 -23 -109 -36 -193 -88 -271 -167 -247 -249 -244 -645 6 -896 315 -316 845 -219 1032 190 39 85 58 189 58 324 l1 112 886 491 886 491 61 -49 c221 -179 520 -194 759 -39 117 77 203 189 255 333 l26 73 4 383 3 382 193 0 c258 0 332 22 455 136 113 104 169 270 144 419 -33 195 -192 359 -382 395 -80 15 -286 12 -359 -5 -175 -41 -311 -175 -357 -350 -12 -47 -15 -123 -15 -372 l0 -313 -42 21 c-213 109 -468 84 -665 -65 -35 -26 -73 -61 -87 -78 l-23 -30 -644 285 c-354 156 -749 331 -877 388 l-234 104 6 35 c3 19 6 187 6 373 l0 337 183 0 c200 0 271 11 359 56 65 33 164 132 200 200 145 271 -6 610 -307 689 -77 20 -318 20 -392 0z" />
            </g>
          </svg>
          <span className="text-xl font-display text-text-primary tracking-tight">Swapify</span>
        </div>

        {/* Title */}
        <div className="text-center space-y-2">
          <h1 className="text-xl font-heading font-bold text-text-primary">
            Add a user to your Spotify app
          </h1>
          <p className="text-sm text-text-secondary font-body" style={{ textWrap: 'balance' }}>
            Your Spotify app is in Development Mode. Users must be added manually before they can
            sign in.
          </p>
        </div>

        {/* Email callout */}
        {email && (
          <div className="glass rounded-2xl p-5 border-brand/20">
            <CopyInput text={email} label="Email to add" />
          </div>
        )}

        {/* Steps */}
        <div className="space-y-2.5">
          <Step number={1}>
            Open your app&apos;s{' '}
            <a
              href={userManagementUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand underline underline-offset-2 hover:text-brand-hover transition-colors"
            >
              User Management
            </a>{' '}
            page on the Spotify Developer Dashboard.
            {clientId && (
              <span className="flex items-center gap-2 mt-1.5 text-xs text-text-tertiary">
                <span className="font-mono truncate">{clientId}</span>
                <InlineCopyButton text={clientId} />
              </span>
            )}
          </Step>

          <Connector />

          <Step number={2}>
            Click <Strong>Add new user</Strong>.
          </Step>

          <Connector />

          <Step number={3}>
            Enter their name and Spotify account email
            {email && (
              <>
                {' '}
                (<span className="text-text-primary font-mono">{email}</span>)
              </>
            )}
            .
          </Step>

          <Connector />

          <Step number={4}>
            Click <Strong>Add user</Strong> to confirm.
          </Step>
        </div>

        {/* Done */}
        <div className="glass rounded-2xl p-4 text-center">
          <p className="text-sm text-text-secondary font-body">
            That&apos;s it! Tell them to head back to Swapify and try logging in again.
          </p>
        </div>

        {/* Back link */}
        <div className="text-center">
          <a
            href="/login"
            className="text-sm text-text-tertiary hover:text-text-secondary transition-colors"
          >
            Back to Swapify
          </a>
        </div>
      </div>
    </div>
  );
}

function Step({ number, children }: { number: number; children: React.ReactNode }) {
  return (
    <div className="glass rounded-2xl p-4 pl-5 flex gap-3.5 items-start">
      <div className="shrink-0 w-7 h-7 rounded-full bg-brand/10 border border-brand/20 text-brand text-xs font-semibold flex items-center justify-center mt-0.5">
        {number}
      </div>
      <p className="text-sm text-text-secondary leading-relaxed font-body min-w-0">{children}</p>
    </div>
  );
}

function Connector() {
  return (
    <div className="flex justify-center">
      <div className="w-px h-2.5 bg-glass-border" />
    </div>
  );
}

function Strong({ children }: { children: React.ReactNode }) {
  return <span className="text-text-primary font-semibold">{children}</span>;
}

export default function AddUserHelpPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen gradient-bg-radial flex items-center justify-center">
          <div className="w-6 h-6 border-2 border-brand/30 border-t-brand rounded-full animate-spin" />
        </div>
      }
    >
      <AddUserContent />
    </Suspense>
  );
}
