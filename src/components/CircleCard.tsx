'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { m } from 'motion/react';
import { Check, Crown, Users, Settings } from 'lucide-react';
import { STAGGER_DELAY } from '@/lib/motion';

interface CircleMember {
  id: string;
  displayName: string;
  avatarUrl: string | null;
}

interface CircleData {
  id: string;
  name: string;
  role: string;
  imageUrl: string | null;
  appStatus: string;
  tokenStatus: string;
  members: CircleMember[];
}

interface CircleCardProps {
  circle: CircleData;
  index: number;
  isActive: boolean;
  isSwitching: boolean;
  onSwitch: (circleId: string) => void;
  onClose: () => void;
}

export default function CircleCard({
  circle,
  index,
  isActive,
  isSwitching,
  onSwitch,
  onClose,
}: Readonly<CircleCardProps>) {
  const router = useRouter();
  const isHost = circle.role === 'host';

  return (
    <m.div
      key={circle.id}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.15, delay: STAGGER_DELAY * index }}
      className={`w-full glass rounded-xl p-4 flex items-center gap-3 ${
        isActive ? 'ring-1 ring-brand/50' : ''
      }`}
    >
      <button
        onClick={() => onSwitch(circle.id)}
        disabled={isSwitching}
        className="flex items-center gap-3 flex-1 min-w-0 text-left active:scale-[0.98] transition-transform"
      >
        {/* Circle icon / image */}
        <div
          className={`relative w-10 h-10 rounded-full flex items-center justify-center shrink-0 overflow-hidden ${
            isActive ? 'bg-brand/15 text-brand' : 'bg-white/5 text-text-tertiary'
          }`}
        >
          {circle.imageUrl ? (
            <Image src={circle.imageUrl} alt="" fill className="object-cover" />
          ) : (
            <Users className="w-5 h-5" />
          )}
        </div>

        {/* Circle info */}
        <div className="flex-1 min-w-0">
          <p className="text-[15px] font-semibold text-text-primary truncate">{circle.name}</p>
          <div className="flex items-center gap-2 mt-1">
            {isHost ? (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-brand shrink-0">
                <Crown className="w-3 h-3" />
                Host
              </span>
            ) : (
              <span className="text-xs text-text-secondary shrink-0">Member</span>
            )}

            <CircleHealthBadge appStatus={circle.appStatus} tokenStatus={circle.tokenStatus} />

            {/* Member avatars */}
            {circle.members.length > 0 && <MemberAvatarStack members={circle.members} />}
          </div>
        </div>

        {/* Active checkmark or loading spinner */}
        <div className="shrink-0 w-5 h-5 flex items-center justify-center">
          {isSwitching ? (
            <svg className="w-4 h-4 animate-spin text-brand" viewBox="0 0 24 24" fill="none">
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
          ) : isActive ? (
            <Check className="w-5 h-5 text-brand" />
          ) : null}
        </div>
      </button>

      {/* Settings button — navigates to settings page */}
      <button
        onClick={(e) => {
          e.stopPropagation();
          onClose();
          router.push(`/circle/${circle.id}/settings`);
        }}
        className="shrink-0 p-2 -mr-1 rounded-lg hover:bg-white/10 transition-colors"
        aria-label={isHost ? 'Edit circle' : 'Circle settings'}
      >
        <Settings className="w-4 h-4 text-text-tertiary" />
      </button>
    </m.div>
  );
}

// --- Health status badge ---

function CircleHealthBadge({
  appStatus,
  tokenStatus,
}: Readonly<{ appStatus: string; tokenStatus: string }>) {
  if (appStatus === 'invalid') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-red-400 shrink-0">
        <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
        Paused
      </span>
    );
  }

  if (appStatus === 'migrating') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-400 shrink-0">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
        Reconnecting
      </span>
    );
  }

  if (appStatus === 'active' && tokenStatus === 'needs_reauth') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-yellow-400 shrink-0">
        <span className="w-1.5 h-1.5 rounded-full bg-yellow-400" />
        Reconnect
      </span>
    );
  }

  return null;
}

// --- Member avatar stack ---

function MemberAvatarStack({ members }: Readonly<{ members: CircleMember[] }>) {
  return (
    <div className="flex items-center -space-x-1.5 ml-1">
      {members.slice(0, 5).map((member) => (
        <div
          key={member.id}
          title={member.displayName}
          className="relative w-5 h-5 rounded-full ring-1 ring-card shrink-0 overflow-hidden"
        >
          {member.avatarUrl ? (
            <Image src={member.avatarUrl} alt={member.displayName} fill className="object-cover" />
          ) : (
            <div className="w-full h-full bg-white/10 flex items-center justify-center text-[9px] font-medium text-text-secondary">
              {member.displayName[0]}
            </div>
          )}
        </div>
      ))}
      {members.length > 5 && (
        <div
          title={members
            .slice(5)
            .map((m) => m.displayName)
            .join(', ')}
          className="w-5 h-5 rounded-full ring-1 ring-card shrink-0 bg-white/10 flex items-center justify-center text-[9px] font-medium text-text-tertiary"
        >
          +{members.length - 5}
        </div>
      )}
    </div>
  );
}
