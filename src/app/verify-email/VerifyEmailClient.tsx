'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import Image from 'next/image';
import { m } from 'motion/react';
import { EnvelopeIcon, CheckCircleIcon, SignOutIcon, ArrowLeftIcon } from '@phosphor-icons/react';
import { toast } from 'sonner';
import { springs } from '@/lib/motion';

interface VerifyEmailClientProps {
  displayName: string;
  avatarUrl: string | null;
  pendingEmail: string | null;
}

type ViewState = 'enter-email' | 'pending';

export default function VerifyEmailClient({
  displayName,
  avatarUrl,
  pendingEmail,
}: VerifyEmailClientProps) {
  const firstName = displayName.split(' ')[0] ?? displayName;
  const [view, setView] = useState<ViewState>(pendingEmail ? 'pending' : 'enter-email');
  const [email, setEmail] = useState('');
  const [submittedEmail, setSubmittedEmail] = useState(pendingEmail ?? '');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Poll for verification when in pending state
  const startPolling = useCallback(() => {
    // Clear any existing interval
    if (pollRef.current) clearInterval(pollRef.current);

    pollRef.current = setInterval(async () => {
      try {
        const res = await fetch('/api/auth/me');
        if (!res.ok) return;
        const data = await res.json();
        if (data.emailVerified) {
          if (pollRef.current) clearInterval(pollRef.current);
          window.location.href = '/dashboard';
        }
      } catch {
        // Silently ignore polling errors
      }
    }, 5000);
  }, []);

  useEffect(() => {
    if (view === 'pending') {
      startPolling();
    }
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [view, startPolling]);

  async function handleSubmitEmail(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;

    setIsLoading(true);
    setError('');

    try {
      const res = await fetch('/api/profile/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || 'Failed to send verification email');
      }

      setSubmittedEmail(email.trim());
      setView('pending');
      setEmail('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setIsLoading(false);
    }
  }

  async function handleResend() {
    setIsLoading(true);

    try {
      const res = await fetch('/api/profile/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: submittedEmail }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || 'Failed to resend verification email');
      }

      toast.success('Verification email resent!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to resend email');
    } finally {
      setIsLoading(false);
    }
  }

  async function handleUseDifferentEmail() {
    setIsLoading(true);

    try {
      const res = await fetch('/api/profile/email', { method: 'DELETE' });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || 'Failed to cancel verification');
      }

      setSubmittedEmail('');
      setView('enter-email');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="min-h-dvh gradient-bg-radial flex flex-col items-center justify-center px-5 py-10">
      {/* Brand mark + avatar */}
      <m.div
        className="mb-10 flex flex-col items-center gap-4"
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={springs.gentle}
      >
        <div className="flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/spinbox-logo.svg"
            alt=""
            width={40}
            height={40}
            className="shrink-0"
            aria-hidden="true"
          />
          <span className="text-3xl font-display text-text-primary tracking-tight">Spinbox</span>
        </div>
        {avatarUrl ? (
          <Image
            src={avatarUrl}
            alt={displayName}
            width={64}
            height={64}
            className="w-16 h-16 rounded-full shadow-lg"
          />
        ) : (
          <div className="w-16 h-16 rounded-full bg-overlay-hover flex items-center justify-center text-2xl font-bold text-text-secondary">
            {displayName[0]}
          </div>
        )}
        <p className="text-sm text-text-secondary">Hey {firstName}, one last step.</p>
      </m.div>

      {/* Glass card */}
      <m.div
        className="glass rounded-2xl p-6 sm:p-8 w-full max-w-md"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...springs.gentle, delay: 0.1 }}
      >
        {view === 'enter-email' ? (
          <m.div
            key="enter-email"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
          >
            {/* Icon */}
            <div className="flex justify-center mb-5">
              <div className="w-14 h-14 rounded-full bg-brand/15 flex items-center justify-center">
                <EnvelopeIcon className="w-7 h-7 text-brand" />
              </div>
            </div>

            {/* Title & subtitle */}
            <h1 className="text-xl font-bold text-text-primary text-center mb-2">
              Verify your email
            </h1>
            <p className="text-sm text-text-secondary text-center mb-6">
              We need your email to keep you in the loop about your playlists.
            </p>

            {/* Email form */}
            <form onSubmit={handleSubmitEmail} className="space-y-4">
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError('');
                }}
                placeholder="your@email.com"
                className="input-glass w-full"
                required
                autoFocus
                autoComplete="email"
                enterKeyHint="send"
              />

              {error && <p className="text-sm text-danger text-center">{error}</p>}

              <button
                type="submit"
                disabled={isLoading || !email.trim()}
                className="btn-pill btn-pill-primary w-full disabled:opacity-50"
              >
                {isLoading ? 'Sending...' : 'Send verification link'}
              </button>
            </form>
          </m.div>
        ) : (
          <m.div
            key="pending"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
          >
            {/* Icon */}
            <div className="flex justify-center mb-5">
              <div className="w-14 h-14 rounded-full bg-brand/15 flex items-center justify-center">
                <CheckCircleIcon className="w-7 h-7 text-brand" />
              </div>
            </div>

            {/* Title & subtitle */}
            <h1 className="text-xl font-bold text-text-primary text-center mb-2">
              Check your inbox
            </h1>
            <p className="text-sm text-text-secondary text-center mb-6">
              We sent a verification link to{' '}
              <span className="font-medium text-text-primary">{submittedEmail}</span>
            </p>

            {/* Actions */}
            <div className="space-y-3">
              <button
                onClick={handleResend}
                disabled={isLoading}
                className="btn-pill btn-pill-secondary w-full disabled:opacity-50"
              >
                {isLoading ? 'Sending...' : 'Resend email'}
              </button>

              <button
                onClick={handleUseDifferentEmail}
                disabled={isLoading}
                className="flex items-center justify-center gap-1.5 w-full text-sm text-text-secondary hover:text-text-primary transition-colors py-2"
              >
                <ArrowLeftIcon className="w-3.5 h-3.5" />
                Use a different email
              </button>
            </div>
          </m.div>
        )}
      </m.div>

      {/* Log out link */}
      <m.div
        className="mt-8"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3, duration: 0.3 }}
      >
        <form action="/api/auth/logout" method="POST">
          <button
            type="submit"
            className="flex items-center gap-1.5 text-text-tertiary text-sm hover:text-text-secondary transition-colors"
          >
            <SignOutIcon className="w-3.5 h-3.5" />
            Log out
          </button>
        </form>
      </m.div>
    </div>
  );
}
