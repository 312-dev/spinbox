'use client';

import { m } from 'motion/react';
import Image from 'next/image';
import { CrownIcon, TrashIcon, UserPlusIcon } from '@phosphor-icons/react';
import { springs, STAGGER_DELAY } from '@/lib/motion';
import type { CircleMember } from './types';

interface MembersListProps {
  members: CircleMember[];
  maxMembers: number;
  isHost: boolean;
  onRemoveMember: (member: CircleMember) => void;
  onAddMember: () => void;
}

export default function MembersList({
  members,
  maxMembers,
  isHost,
  onRemoveMember,
  onAddMember,
}: MembersListProps) {
  return (
    <m.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...springs.gentle, delay: STAGGER_DELAY * 3 }}
      className="mt-6 space-y-3"
    >
      <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider">
        Members
      </p>

      <div className="space-y-2">
        {members.map((member, i) => {
          const isMemberHost = member.role === 'host';
          return (
            <m.div
              key={member.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...springs.gentle, delay: STAGGER_DELAY * (i + 4) }}
              className="glass rounded-xl px-3 py-2.5 flex items-center gap-3"
            >
              {/* Avatar */}
              <div className="w-8 h-8 rounded-full shrink-0 overflow-hidden relative">
                {member.avatarUrl ? (
                  <Image
                    src={member.avatarUrl}
                    alt={member.displayName}
                    fill
                    className="object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-overlay-hover flex items-center justify-center text-sm font-medium text-text-secondary">
                    {member.displayName[0]}
                  </div>
                )}
              </div>

              {/* Name + role */}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-text-primary truncate">
                  {member.displayName}
                </p>
                {isMemberHost && (
                  <span className="inline-flex items-center gap-1 text-[11px] text-brand">
                    <CrownIcon weight="fill" className="w-2.5 h-2.5" />
                    Host
                  </span>
                )}
              </div>

              {/* Remove button (host only, not for the host member) */}
              {isHost && !isMemberHost && (
                <button
                  type="button"
                  onClick={() => onRemoveMember(member)}
                  className="shrink-0 p-1.5 rounded-lg hover:bg-overlay-subtle transition-colors"
                  aria-label={`Remove ${member.displayName}`}
                >
                  <TrashIcon className="w-3.5 h-3.5 text-text-tertiary" />
                </button>
              )}
            </m.div>
          );
        })}
      </div>

      {/* Add member button (host only) */}
      {isHost &&
        (members.length >= maxMembers ? (
          <p className="text-xs text-amber-400 text-center py-1">Circle is at maximum capacity</p>
        ) : (
          <button
            type="button"
            onClick={onAddMember}
            className="flex items-center justify-center gap-1.5 text-sm text-brand hover:text-brand-hover transition-colors py-1 w-full"
          >
            <UserPlusIcon className="w-3.5 h-3.5" />
            Add a Member
          </button>
        ))}
    </m.div>
  );
}
