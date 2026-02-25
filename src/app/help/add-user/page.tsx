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
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/spinbox-logo.svg"
            alt=""
            width={36}
            height={36}
            className="shrink-0"
            aria-hidden="true"
          />
          <span className="text-xl font-display text-text-primary tracking-tight">Spinbox</span>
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
            That&apos;s it! Tell them to head back to Spinbox and try logging in again.
          </p>
        </div>

        {/* Back link */}
        <div className="text-center">
          <a
            href="/login"
            className="text-sm text-text-tertiary hover:text-text-secondary transition-colors"
          >
            Back to Spinbox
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
