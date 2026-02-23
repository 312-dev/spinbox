'use client';

import { useState } from 'react';
import { m, AnimatePresence } from 'motion/react';
import {
  CrownIcon,
  UsersIcon,
  UserPlusIcon,
  WarningCircleIcon,
  ArrowLeftIcon,
} from '@phosphor-icons/react';
import { springs, STAGGER_DELAY } from '@/lib/motion';

interface CirclePreview {
  id: string;
  name: string;
  hostName: string;
  memberCount: number;
  spotifyClientId: string;
}

interface JoinCircleSectionProps {
  delayIndex: number;
}

export default function JoinCircleSection({ delayIndex }: Readonly<JoinCircleSectionProps>) {
  const [showJoinForm, setShowJoinForm] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [joinPreview, setJoinPreview] = useState<CirclePreview | null>(null);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  function resetJoinState() {
    setShowJoinForm(false);
    setJoinCode('');
    setJoinPreview(null);
    setIsLookingUp(false);
    setIsJoining(false);
    setJoinError(null);
  }

  async function lookupCircleCode(code: string) {
    setIsLookingUp(true);
    setJoinError(null);
    setJoinPreview(null);

    try {
      const res = await fetch(`/api/circles/resolve?code=${encodeURIComponent(code)}`);
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Invalid invite code');
      }
      const circle: CirclePreview = await res.json();
      setJoinPreview(circle);
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : 'Invalid invite code');
    } finally {
      setIsLookingUp(false);
    }
  }

  function handleJoinCircle() {
    if (!joinPreview) return;
    setIsJoining(true);

    const loginUrl =
      `/api/auth/login?clientId=${encodeURIComponent(joinPreview.spotifyClientId)}` +
      `&circleAction=join` +
      `&circleId=${encodeURIComponent(joinPreview.id)}` +
      `&returnTo=${encodeURIComponent('/dashboard')}`;

    window.location.href = loginUrl;
  }

  return (
    <m.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.15, delay: STAGGER_DELAY * delayIndex }}
    >
      <AnimatePresence mode="wait">
        {!showJoinForm ? (
          <m.button
            key="join-collapsed"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={springs.snappy}
            onClick={() => setShowJoinForm(true)}
            className="w-full glass rounded-xl p-4 flex items-center gap-3 text-left active:scale-[0.98] transition-transform"
          >
            <div className="w-10 h-10 rounded-full bg-brand/10 flex items-center justify-center shrink-0">
              <UserPlusIcon className="w-5 h-5 text-brand" />
            </div>
            <span className="text-[15px] font-semibold text-text-primary">Join a Circle</span>
          </m.button>
        ) : (
          <m.div
            key="join-expanded"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={springs.snappy}
            className="glass rounded-xl p-4 overflow-hidden"
          >
            {/* Header row */}
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-brand/10 flex items-center justify-center shrink-0">
                <UserPlusIcon className="w-5 h-5 text-brand" />
              </div>
              <span className="text-[15px] font-semibold text-text-primary flex-1">
                Join a Circle
              </span>
            </div>

            <AnimatePresence mode="wait">
              {!joinPreview ? (
                <JoinCodeInput
                  joinCode={joinCode}
                  setJoinCode={setJoinCode}
                  joinError={joinError}
                  setJoinError={setJoinError}
                  isLookingUp={isLookingUp}
                  onLookup={lookupCircleCode}
                  onBack={resetJoinState}
                />
              ) : (
                <JoinPreviewCard
                  preview={joinPreview}
                  isJoining={isJoining}
                  onJoin={handleJoinCircle}
                  onBack={() => {
                    setJoinPreview(null);
                    setJoinCode('');
                    setJoinError(null);
                  }}
                />
              )}
            </AnimatePresence>
          </m.div>
        )}
      </AnimatePresence>
    </m.div>
  );
}

// --- Join code input form ---

function JoinCodeInput({
  joinCode,
  setJoinCode,
  joinError,
  setJoinError,
  isLookingUp,
  onLookup,
  onBack,
}: Readonly<{
  joinCode: string;
  setJoinCode: (v: string) => void;
  joinError: string | null;
  setJoinError: (v: string | null) => void;
  isLookingUp: boolean;
  onLookup: (code: string) => void;
  onBack: () => void;
}>) {
  return (
    <m.div
      key="join-input"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={springs.snappy}
      className="space-y-3"
    >
      <div>
        <label
          htmlFor="circle-join-code"
          className="block text-sm font-medium text-text-secondary mb-1.5"
        >
          Invite code
        </label>
        <div className="flex gap-2">
          <input
            id="circle-join-code"
            type="text"
            value={joinCode}
            onChange={(e) => {
              setJoinCode(e.target.value);
              if (joinError) setJoinError(null);
            }}
            placeholder="Enter invite code"
            className="input-glass flex-1"
            enterKeyHint="go"
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
          />
          <button
            onClick={() => onLookup(joinCode.trim())}
            disabled={!joinCode.trim() || isLookingUp}
            className="btn-pill btn-pill-primary disabled:opacity-50"
          >
            {isLookingUp ? 'Looking...' : 'Find'}
          </button>
        </div>
      </div>

      {joinError && (
        <m.div
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={springs.snappy}
          className="bg-danger/10 border border-danger/30 rounded-xl p-3 text-sm text-danger flex items-start gap-2"
        >
          <WarningCircleIcon className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{joinError}</span>
        </m.div>
      )}

      <button
        onClick={onBack}
        className="text-sm text-text-secondary hover:text-text-primary transition-colors inline-flex items-center gap-1.5"
      >
        <ArrowLeftIcon className="w-4 h-4" />
        Back
      </button>
    </m.div>
  );
}

// --- Join preview card ---

function JoinPreviewCard({
  preview,
  isJoining,
  onJoin,
  onBack,
}: Readonly<{
  preview: CirclePreview;
  isJoining: boolean;
  onJoin: () => void;
  onBack: () => void;
}>) {
  return (
    <m.div
      key="join-preview"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={springs.snappy}
      className="space-y-3"
    >
      <div className="glass rounded-xl p-5 text-center">
        {/* Circle icon */}
        <div className="w-14 h-14 rounded-full bg-brand/15 flex items-center justify-center mx-auto mb-3">
          <UsersIcon className="w-7 h-7 text-brand" />
        </div>

        <h3 className="text-lg font-semibold text-text-primary mb-1">{preview.name}</h3>

        <div className="flex items-center justify-center gap-2 text-sm text-text-secondary mb-4">
          <span className="inline-flex items-center gap-1">
            <CrownIcon weight="fill" className="w-3.5 h-3.5 text-brand" />
            {preview.hostName}
          </span>
          <span>&middot;</span>
          <span>
            {preview.memberCount} member
            {preview.memberCount !== 1 ? 's' : ''}
          </span>
        </div>

        <button
          onClick={onJoin}
          disabled={isJoining}
          className="btn-pill w-full bg-accent-green hover:bg-accent-green/90 text-black font-semibold transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {isJoining ? (
            <>
              <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="3"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                />
              </svg>
              Connecting...
            </>
          ) : (
            <>
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
              </svg>
              Join with Spotify
            </>
          )}
        </button>

        <p className="text-xs text-text-tertiary mt-3 leading-relaxed">
          The host may need to add your Spotify email to their developer app first.
        </p>
      </div>

      <button
        onClick={onBack}
        className="text-sm text-text-secondary hover:text-text-primary transition-colors inline-flex items-center gap-1.5"
      >
        <ArrowLeftIcon className="w-4 h-4" />
        Use a different code
      </button>
    </m.div>
  );
}
