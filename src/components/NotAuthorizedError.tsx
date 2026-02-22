'use client';

import { useState } from 'react';

interface NotAuthorizedErrorProps {
  hostName?: string;
  clientId?: string;
}

export function NotAuthorizedError({ hostName, clientId }: NotAuthorizedErrorProps) {
  const [email, setEmail] = useState('');
  const [copied, setCopied] = useState(false);

  const helpParams = new URLSearchParams();
  if (clientId) helpParams.set('clientId', clientId);
  if (email) helpParams.set('email', email);
  const helpPath = `/help/add-user${helpParams.toString() ? `?${helpParams}` : ''}`;

  const copyLink = async () => {
    const fullUrl = `${window.location.origin}${helpPath}`;
    await navigator.clipboard.writeText(fullUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const copyEmail = async () => {
    if (!email) return;
    await navigator.clipboard.writeText(email);
  };

  return (
    <div className="glass border-danger/20 rounded-2xl p-5 mb-6 max-w-sm w-full space-y-4">
      <div className="flex items-center gap-2">
        <svg
          className="w-4 h-4 text-danger shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
        <p className="text-danger font-medium text-sm">Not on the authorized users list</p>
      </div>

      <p className="text-sm text-text-secondary leading-relaxed">
        Please ask{' '}
        <span className="text-text-primary font-bold">{hostName || 'the app owner'}</span> to add
        your Spotify email to their app.
      </p>

      <div>
        <label htmlFor="auth-email" className="text-xs text-text-tertiary mb-1.5 block">
          Your Spotify email
        </label>
        <div className="relative">
          <input
            id="auth-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="input-glass w-full text-sm pr-10"
            autoComplete="email"
          />
          {email && (
            <button
              onClick={copyEmail}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-text-tertiary hover:text-brand transition-colors"
              title="Copy email"
            >
              <svg
                className="w-4 h-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
            </button>
          )}
        </div>
      </div>

      <button onClick={copyLink} className="btn-pill-secondary btn-pill-sm text-xs w-full">
        {copied ? (
          <span className="flex items-center gap-1.5 justify-center">
            <svg
              className="w-3.5 h-3.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M20 6 9 17l-5-5" />
            </svg>
            Copied!
          </span>
        ) : (
          <span className="flex items-center gap-1.5 justify-center">
            <svg
              className="w-3.5 h-3.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            </svg>
            Copy instructions link for {hostName || 'owner'}
          </span>
        )}
      </button>
    </div>
  );
}
