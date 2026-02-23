'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { m } from 'motion/react';
import { ArrowLeftIcon, TrashIcon, SignOutIcon } from '@phosphor-icons/react';
import { toast } from 'sonner';
import { springs, STAGGER_DELAY } from '@/lib/motion';
import AddMemberWizard from '@/components/AddMemberWizard';
import type { CircleSettingsClientProps, CircleMember } from './types';
import AppHealthBanners from './AppHealthBanners';
import CircleEditForm from './CircleEditForm';
import InviteCodeSection from './InviteCodeSection';
import MembersList from './MembersList';
import SpotifyAppSection from './SpotifyAppSection';
import CircleDialogs from './CircleDialogs';

export default function CircleSettingsClient({ circle, isHost }: CircleSettingsClientProps) {
  const router = useRouter();

  // Edit form state (host only)
  const [editName, setEditName] = useState(circle.name);
  const [editImagePreview, setEditImagePreview] = useState<string | null>(circle.imageUrl);
  const [isSaving, setIsSaving] = useState(false);

  // Add member wizard
  const [showAddMember, setShowAddMember] = useState(false);

  // Remove member dialog
  const [removingMember, setRemovingMember] = useState<CircleMember | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);

  // Leave circle dialog
  const [showLeaveDialog, setShowLeaveDialog] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);

  // Delete circle dialog
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Migration state (host only)
  const [newClientId, setNewClientId] = useState('');
  const [isMigrating, setIsMigrating] = useState(false);

  // -- Save circle edits --

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();

    const trimmedName = editName.trim();
    if (!trimmedName) {
      toast.error('Circle name cannot be empty');
      return;
    }

    setIsSaving(true);

    try {
      const body: Record<string, unknown> = {};

      if (trimmedName !== circle.name) {
        body.name = trimmedName;
      }

      if (editImagePreview !== circle.imageUrl) {
        if (editImagePreview?.startsWith('data:image/')) {
          body.imageBase64 = editImagePreview.split(',')[1];
        } else if (!editImagePreview) {
          body.imageBase64 = null;
        }
      }

      if (Object.keys(body).length === 0) {
        toast.info('No changes to save');
        setIsSaving(false);
        return;
      }

      const res = await fetch(`/api/circles/${circle.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to update circle');
      }

      toast.success('Circle updated');
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update circle');
    } finally {
      setIsSaving(false);
    }
  }

  // -- Remove member --

  async function confirmRemoveMember() {
    if (!removingMember) return;
    setIsRemoving(true);
    try {
      const res = await fetch(`/api/circles/${circle.id}/members/${removingMember.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to remove member');
      }
      toast.success(`${removingMember.displayName} has been removed`);
      setRemovingMember(null);
      router.push('/dashboard');
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to remove member');
    } finally {
      setIsRemoving(false);
    }
  }

  // -- Leave circle --

  async function confirmLeave() {
    setIsLeaving(true);
    try {
      const res = await fetch(`/api/circles/${circle.id}/leave`, { method: 'POST' });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to leave circle');
      }
      toast.success(`You left ${circle.name}`);
      router.push('/dashboard');
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to leave circle');
    } finally {
      setIsLeaving(false);
    }
  }

  // -- Delete circle --

  async function confirmDelete() {
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/circles/${circle.id}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to delete circle');
      }
      toast.success(`${circle.name} has been deleted`);
      router.push('/dashboard');
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete circle');
    } finally {
      setIsDeleting(false);
    }
  }

  // -- Start migration (new Client ID) --

  async function handleStartMigration() {
    const trimmed = newClientId.trim();
    if (!trimmed) {
      toast.error('Please enter a Spotify Client ID');
      return;
    }
    setIsMigrating(true);
    try {
      const res = await fetch(`/api/circles/${circle.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newClientId: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to start migration');
      if (data.migrating && data.reauthUrl) {
        toast.success('Redirecting to Spotify to reconnect...');
        globalThis.location.href = data.reauthUrl;
      } else {
        toast.success('Migration started');
        router.refresh();
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to start migration');
    } finally {
      setIsMigrating(false);
    }
  }

  // -- Render --

  return (
    <div className="min-h-screen gradient-bg safe-top safe-bottom">
      <div className="max-w-md mx-auto px-5 py-6">
        {/* Header */}
        <m.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={springs.gentle}
          className="flex items-center gap-3 mb-6"
        >
          <button
            onClick={() => router.back()}
            className="text-text-secondary hover:text-text-primary transition-colors"
            aria-label="Back to dashboard"
          >
            <ArrowLeftIcon className="w-6 h-6" />
          </button>
          <h1 className="text-2xl font-bold text-text-primary">Circle Settings</h1>
        </m.div>

        {/* App Health Banners */}
        <AppHealthBanners
          appStatus={circle.appStatus}
          isHost={isHost}
          spotifyClientId={circle.spotifyClientId}
          circleId={circle.id}
          newClientId={newClientId}
          onNewClientIdChange={setNewClientId}
          isMigrating={isMigrating}
          onStartMigration={handleStartMigration}
        />

        {/* Host: edit form / Member: read-only header */}
        <m.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...springs.gentle, delay: STAGGER_DELAY }}
        >
          <CircleEditForm
            circle={circle}
            isHost={isHost}
            editName={editName}
            onEditNameChange={setEditName}
            editImagePreview={editImagePreview}
            onEditImagePreviewChange={setEditImagePreview}
            isSaving={isSaving}
            onSave={handleSave}
          />
        </m.div>

        {/* Invite Code (host only) */}
        {isHost && (
          <InviteCodeSection
            inviteCode={circle.inviteCode}
            memberCount={circle.members.length}
            maxMembers={circle.maxMembers}
          />
        )}

        {/* Members list */}
        <MembersList
          members={circle.members}
          maxMembers={circle.maxMembers}
          isHost={isHost}
          onRemoveMember={setRemovingMember}
          onAddMember={() => setShowAddMember(true)}
        />

        {/* Spotify Developer Dashboard + Change App (host only) */}
        {isHost && (
          <SpotifyAppSection
            spotifyClientId={circle.spotifyClientId}
            appStatus={circle.appStatus}
            newClientId={newClientId}
            onNewClientIdChange={setNewClientId}
            isMigrating={isMigrating}
            onStartMigration={handleStartMigration}
          />
        )}

        {/* Destructive actions */}
        <m.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...springs.gentle, delay: STAGGER_DELAY * 6 }}
          className="mt-8 pt-6 border-t border-white/10"
        >
          {isHost ? (
            <button
              type="button"
              onClick={() => setShowDeleteDialog(true)}
              className="w-full flex items-center justify-center gap-2 text-sm text-red-400 hover:text-red-300 transition-colors py-2"
            >
              <TrashIcon className="w-4 h-4" />
              Delete Circle
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowLeaveDialog(true)}
              className="w-full flex items-center justify-center gap-2 text-sm text-red-400 hover:text-red-300 transition-colors py-2"
            >
              <SignOutIcon className="w-4 h-4" />
              Leave Circle
            </button>
          )}
        </m.div>
      </div>

      {/* Add Member Wizard */}
      <AddMemberWizard
        isOpen={showAddMember}
        onClose={() => setShowAddMember(false)}
        circleId={circle.id}
        spotifyClientId={circle.spotifyClientId}
        inviteCode={circle.inviteCode}
      />

      {/* Confirmation Dialogs */}
      <CircleDialogs
        circleName={circle.name}
        removingMember={removingMember}
        onRemovingMemberChange={setRemovingMember}
        isRemoving={isRemoving}
        onConfirmRemove={confirmRemoveMember}
        showLeaveDialog={showLeaveDialog}
        onShowLeaveDialogChange={setShowLeaveDialog}
        isLeaving={isLeaving}
        onConfirmLeave={confirmLeave}
        showDeleteDialog={showDeleteDialog}
        onShowDeleteDialogChange={setShowDeleteDialog}
        isDeleting={isDeleting}
        onConfirmDelete={confirmDelete}
      />
    </div>
  );
}
