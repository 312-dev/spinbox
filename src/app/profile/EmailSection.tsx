'use client';

import { useState, useEffect } from 'react';

/* ---- Plus icon (small inline) ---- */
function PlusIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}

interface EmailSectionProps {
  user: {
    email: string | null;
    pendingEmail: string | null;
  };
  initialEmailVerified: boolean;
  initialEmailError: string | null;
}

export default function EmailSection({
  user,
  initialEmailVerified,
  initialEmailError,
}: EmailSectionProps) {
  const [emailInput, setEmailInput] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (initialEmailVerified) {
      setMessage({ type: 'success', text: 'Email verified successfully!' });
    } else if (initialEmailError) {
      setMessage({
        type: 'error',
        text: 'Verification link expired or invalid. Please try again.',
      });
    }
  }, [initialEmailVerified, initialEmailError]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    setMessage(null);
    try {
      const res = await fetch('/api/profile/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailInput }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || 'Failed to send verification email');
      }
      setMessage({ type: 'success', text: 'Check your inbox to verify your email.' });
      setIsEditing(false);
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Something went wrong',
      });
    } finally {
      setIsSaving(false);
    }
  }

  async function handleResend() {
    setIsSaving(true);
    setMessage(null);
    try {
      const res = await fetch('/api/profile/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: user.pendingEmail }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || 'Failed to resend verification email');
      }
      setMessage({ type: 'success', text: 'Verification email resent!' });
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Something went wrong',
      });
    } finally {
      setIsSaving(false);
    }
  }

  async function handleCancel() {
    setIsSaving(true);
    try {
      const res = await fetch('/api/profile/email', { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || 'Failed to cancel verification');
      }
      window.location.href = '/profile';
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Something went wrong',
      });
      setIsSaving(false);
    }
  }

  return (
    <div className="mt-3 ml-9 space-y-2">
      {message && (
        <div
          className={`rounded-xl px-3 py-2 text-sm ${
            message.type === 'success'
              ? 'bg-accent-green/10 border border-accent-green/20 text-accent-green'
              : 'bg-danger/10 border border-danger/20 text-danger'
          }`}
        >
          {message.text}
        </div>
      )}

      {user.email && !isEditing && (
        <div className="flex items-center gap-2 text-sm">
          <span className="text-text-tertiary">{user.email}</span>
          <button
            onClick={() => {
              setIsEditing(true);
              setEmailInput('');
              setMessage(null);
            }}
            className="text-brand hover:text-brand-hover transition-colors"
          >
            Change
          </button>
        </div>
      )}

      {user.pendingEmail && !isEditing && (
        <div className="flex items-center gap-2 text-sm flex-wrap">
          <span className="text-amber-400">{user.pendingEmail}</span>
          <span className="text-text-tertiary">&middot;</span>
          <span className="text-text-tertiary text-xs uppercase tracking-wide">Verifying</span>
          <span className="text-text-tertiary">&middot;</span>
          <button
            onClick={handleResend}
            disabled={isSaving}
            className="text-brand hover:text-brand-hover transition-colors"
          >
            Resend
          </button>
          <button
            onClick={handleCancel}
            disabled={isSaving}
            className="text-text-tertiary hover:text-danger transition-colors"
          >
            Cancel
          </button>
        </div>
      )}

      {!user.email && !user.pendingEmail && !isEditing && (
        <button
          onClick={() => {
            setIsEditing(true);
            setMessage(null);
          }}
          className="text-sm text-brand hover:text-brand-hover transition-colors flex items-center gap-1.5"
        >
          <PlusIcon className="w-3.5 h-3.5" />
          Add email address
        </button>
      )}

      {isEditing && (
        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <input
            type="email"
            className="input-glass input-glass-sm flex-1"
            placeholder="your@email.com"
            value={emailInput}
            onChange={(e) => setEmailInput(e.target.value)}
            required
            autoFocus
            autoComplete="email"
            enterKeyHint="send"
          />
          <button type="submit" disabled={isSaving} className="btn-pill-primary btn-pill-sm">
            {isSaving ? '...' : 'Verify'}
          </button>
          <button
            type="button"
            onClick={() => {
              setIsEditing(false);
              setMessage(null);
            }}
            className="text-sm text-text-tertiary hover:text-text-primary transition-colors"
          >
            Cancel
          </button>
        </form>
      )}
    </div>
  );
}
