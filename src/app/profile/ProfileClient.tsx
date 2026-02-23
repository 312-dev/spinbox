'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { m } from 'motion/react';
import { springs, STAGGER_DELAY } from '@/lib/motion';
import { useAlbumColors } from '@/hooks/useAlbumColors';
import { darken, rgbaCss } from '@/lib/color-extract';
import { SignOutIcon, LightningIcon } from '@phosphor-icons/react';
import ProfileHero from './ProfileHero';
import NotificationSettings from './NotificationSettings';
import { SectionHeader, ToggleRow } from './ProfileToggle';
import { updatePreference } from './profile-api';

interface ProfileClientProps {
  user: {
    displayName: string;
    avatarUrl: string | null;
    email: string | null;
    pendingEmail: string | null;
    notifyPush: boolean;
    notifyEmail: boolean;
    notificationPrefs: string | null;
    autoNegativeReactions: boolean;
  };
  stats: {
    jamCount: number;
    trackCount: number;
  };
}

export default function ProfileClient(props: ProfileClientProps) {
  return (
    <Suspense fallback={<div className="min-h-screen gradient-bg" />}>
      <ProfileContent {...props} />
    </Suspense>
  );
}

function ProfileContent({ user, stats }: ProfileClientProps) {
  const searchParams = useSearchParams();

  const emailVerified = searchParams.get('emailVerified') === '1';
  const emailError = searchParams.get('emailError');

  // Clean up URL params after reading
  if (emailVerified || emailError) {
    window.history.replaceState({}, '', '/profile');
  }

  const avatarColors = useAlbumColors(user.avatarUrl);

  // Build page-level gradient from profile photo colors
  const pageGradient =
    avatarColors.isExtracted && avatarColors.colors
      ? (() => {
          const { primary, secondary } = avatarColors.colors;
          const dp = darken(primary, 0.5);
          const ds = darken(secondary, 0.35);
          return [
            `radial-gradient(ellipse 130% 50% at 50% 0%, ${rgbaCss(dp, 0.95)} 0%, transparent 70%)`,
            `radial-gradient(ellipse 90% 40% at 85% 5%, ${rgbaCss(ds, 0.6)} 0%, transparent 60%)`,
            `radial-gradient(ellipse 70% 30% at 15% 10%, ${rgbaCss(primary, 0.2)} 0%, transparent 50%)`,
          ].join(', ');
        })()
      : null;

  return (
    <div className={`min-h-screen relative ${pageGradient ? '' : 'gradient-bg'}`}>
      {/* Full-bleed page gradient from profile photo */}
      {pageGradient && (
        <div
          className="absolute top-0 sm:-top-20 bottom-0 left-1/2 w-screen -translate-x-1/2 pointer-events-none z-0"
          aria-hidden="true"
          style={{ backgroundImage: pageGradient }}
        />
      )}

      {/* Hero header */}
      <ProfileHero user={user} stats={stats} />

      {/* Settings sections */}
      <div className="relative z-1 px-5 py-4 space-y-4">
        {/* Notifications */}
        <NotificationSettings
          user={user}
          initialEmailVerified={emailVerified}
          initialEmailError={emailError}
        />

        {/* Listening */}
        <m.div
          className="glass rounded-2xl overflow-hidden"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...springs.gentle, delay: STAGGER_DELAY * 16 }}
        >
          <SectionHeader label="Listening" />
          <div className="px-4 pb-4">
            <ToggleRow
              icon={<LightningIcon className="w-[18px] h-[18px] text-accent-green" />}
              label="Auto-reactions"
              description="Skip = thumbs down, save to library = thumbs up"
              enabled={user.autoNegativeReactions}
              onChange={(v) => updatePreference('autoNegativeReactions', v)}
            />
          </div>
        </m.div>

        {/* Logout */}
        <m.form
          action="/api/auth/logout"
          method="POST"
          className="pt-2"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ ...springs.gentle, delay: STAGGER_DELAY * 20 }}
        >
          <button
            type="submit"
            className="btn-pill w-full flex items-center justify-center gap-2 text-danger/80 border border-danger/20 hover:border-danger/40 hover:text-danger hover:bg-danger/[0.06] transition-all"
          >
            <SignOutIcon className="w-4 h-4" />
            Log out
          </button>
        </m.form>

        {/* Footer */}
        <m.p
          className="text-center text-xs text-text-tertiary pt-3 pb-2 tracking-wide"
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.6 }}
          transition={{ ...springs.gentle, delay: STAGGER_DELAY * 22 }}
        >
          Swapify &middot; Built with Spotify Web API
        </m.p>
      </div>
    </div>
  );
}
