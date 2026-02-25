'use client';

import { useState } from 'react';
import { m } from 'motion/react';
import { CopyIcon, CheckIcon, LinkIcon } from '@phosphor-icons/react';
import { toast } from 'sonner';
import { springs, STAGGER_DELAY } from '@/lib/motion';

interface InviteCodeSectionProps {
  inviteCode: string;
  memberCount: number;
  maxMembers: number;
}

export default function InviteCodeSection({
  inviteCode,
  memberCount,
  maxMembers,
}: InviteCodeSectionProps) {
  const [inviteCopied, setInviteCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  function handleCopyInviteCode() {
    navigator.clipboard.writeText(inviteCode).then(() => {
      setInviteCopied(true);
      toast.success('Invite code copied');
      setTimeout(() => setInviteCopied(false), 2000);
    });
  }

  function handleCopyShareLink() {
    const link = `${process.env.NEXT_PUBLIC_APP_URL}/circle/join?code=${inviteCode}`;
    navigator.clipboard.writeText(link).then(() => {
      setLinkCopied(true);
      toast.success('Share link copied');
      setTimeout(() => setLinkCopied(false), 2000);
    });
  }

  return (
    <m.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...springs.gentle, delay: STAGGER_DELAY * 2 }}
      className="glass rounded-xl p-4 mt-6"
    >
      <div className="flex items-center justify-between mb-2">
        <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider">
          Invite Code
        </p>
        <span className="text-xs text-text-tertiary">
          {memberCount} / {maxMembers} members
        </span>
      </div>
      <div className="flex items-center gap-2">
        <code className="text-lg font-mono font-bold text-text-primary tracking-widest flex-1 select-all">
          {inviteCode}
        </code>
        <button
          type="button"
          onClick={handleCopyInviteCode}
          className="shrink-0 p-2 rounded-lg hover:bg-overlay-subtle transition-colors"
          aria-label="Copy invite code"
        >
          {inviteCopied ? (
            <CheckIcon weight="bold" className="w-4 h-4 text-green-400" />
          ) : (
            <CopyIcon className="w-4 h-4 text-text-tertiary" />
          )}
        </button>
      </div>
      <div className="flex items-center gap-2 mt-2 pt-2 border-t border-border">
        <p className="text-xs text-text-tertiary truncate flex-1 select-all">
          {process.env.NEXT_PUBLIC_APP_URL}/circle/join?code=
          {inviteCode}
        </p>
        <button
          type="button"
          onClick={handleCopyShareLink}
          className="shrink-0 p-2 rounded-lg hover:bg-overlay-subtle transition-colors"
          aria-label="Copy share link"
        >
          {linkCopied ? (
            <CheckIcon weight="bold" className="w-4 h-4 text-green-400" />
          ) : (
            <LinkIcon className="w-4 h-4 text-text-tertiary" />
          )}
        </button>
      </div>
    </m.div>
  );
}
