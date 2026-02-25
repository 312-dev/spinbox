'use client';

import { useState, useRef } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { compressImageForSpotify } from '@/lib/image-compress';
import { ImageSquareIcon, PencilSimpleIcon, PlusIcon } from '@phosphor-icons/react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import AddMemberWizard from '@/components/AddMemberWizard';
import Spinner from './Spinner';
import type { ActiveCircle } from './spinboxes-types';

interface CreateSpinboxDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeCircle: ActiveCircle | null;
  onNeedsReauth: () => void;
}

export default function CreateSpinboxDialog({
  open,
  onOpenChange,
  activeCircle,
  onNeedsReauth,
}: CreateSpinboxDialogProps) {
  const router = useRouter();
  const [createName, setCreateName] = useState('');
  const [createDesc, setCreateDesc] = useState('');
  const [createImagePreview, setCreateImagePreview] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [showAddMember, setShowAddMember] = useState(false);
  const createFileInputRef = useRef<HTMLInputElement>(null);

  function resetCreateForm() {
    setCreateName('');
    setCreateDesc('');
    setCreateImagePreview(null);
    setIsCreating(false);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setIsCreating(true);
    try {
      const body: Record<string, unknown> = {
        name: createName.trim() || undefined,
        description: createDesc.trim() || undefined,
      };
      if (createImagePreview?.startsWith('data:image/')) {
        body.imageBase64 = createImagePreview.split(',')[1];
      }
      const res = await fetch('/api/playlists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.needsReauth) {
          onNeedsReauth();
          onOpenChange(false);
          return;
        }
        throw new Error(data.error || 'Failed to create playlist');
      }
      router.push(`/playlist/${data.id}?share=1`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong');
      setIsCreating(false);
    }
  }

  async function handleCreateImageSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageForSpotify(file);
      setCreateImagePreview(dataUrl);
    } catch {
      toast.error('Image could not be compressed under 256KB');
    }
  }

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(isOpen) => {
          if (!isOpen) {
            onOpenChange(false);
            resetCreateForm();
          }
        }}
      >
        <DialogContent className="bg-[var(--surface-elevated)] border-border backdrop-blur-2xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-text-primary">
              create a playlist
            </DialogTitle>
            <DialogDescription className="sr-only">
              Create a new collaborative playlist
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-5">
            {/* Circle context */}
            {activeCircle && (
              <div className="flex items-center gap-3">
                <p className="text-sm text-text-tertiary shrink-0">{activeCircle.name}</p>
                <div className="flex items-center -space-x-1.5 flex-1 min-w-0">
                  {activeCircle.members.map((member) => (
                    <div
                      key={member.id}
                      title={member.displayName}
                      className="w-7 h-7 rounded-full ring-2 ring-surface shrink-0 overflow-hidden relative"
                    >
                      {member.avatarUrl ? (
                        <Image
                          src={member.avatarUrl}
                          alt={member.displayName}
                          fill
                          className="object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-overlay-hover flex items-center justify-center text-xs font-medium text-text-secondary">
                          {member.displayName[0]}
                        </div>
                      )}
                    </div>
                  ))}
                  {activeCircle.role === 'host' &&
                    activeCircle.members.length < activeCircle.maxMembers && (
                      <button
                        type="button"
                        onClick={() => setShowAddMember(true)}
                        title="Add a member"
                        className="w-7 h-7 rounded-full ring-2 ring-surface shrink-0 bg-overlay-hover hover:bg-overlay-strong flex items-center justify-center transition-colors"
                      >
                        <PlusIcon className="w-3.5 h-3.5 text-text-tertiary" />
                      </button>
                    )}
                </div>
              </div>
            )}

            {/* Cover photo + Name */}
            <div className="flex items-start gap-4">
              <button
                type="button"
                onClick={() => createFileInputRef.current?.click()}
                className="relative w-20 h-20 shrink-0 rounded-xl overflow-hidden group cursor-pointer"
              >
                {createImagePreview ? (
                  <Image
                    src={createImagePreview}
                    alt="Cover"
                    fill
                    className="object-cover"
                    unoptimized
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-overlay-subtle border border-dashed border-overlay-strong rounded-xl gap-1">
                    <ImageSquareIcon className="w-5 h-5 text-text-tertiary" />
                    <span className="text-xs text-text-tertiary">Add photo</span>
                  </div>
                )}
                {createImagePreview && (
                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1">
                    <PencilSimpleIcon className="w-4 h-4 text-white" />
                    <span className="text-xs font-medium text-white">change</span>
                  </div>
                )}
                <input
                  ref={createFileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleCreateImageSelect}
                  className="hidden"
                />
              </button>
              <div className="flex-1 min-w-0">
                <label
                  htmlFor="create-name"
                  className="block text-sm font-medium text-text-secondary mb-1.5"
                >
                  Name
                </label>
                <input
                  id="create-name"
                  type="text"
                  value={createName}
                  onChange={(e) => setCreateName(e.target.value)}
                  placeholder="My Playlist"
                  className="input-glass w-full"
                  autoComplete="off"
                  enterKeyHint="next"
                />
              </div>
            </div>

            {/* Description */}
            <div>
              <label
                htmlFor="create-desc"
                className="block text-sm font-medium text-text-secondary mb-1.5"
              >
                Description
              </label>
              <textarea
                id="create-desc"
                value={createDesc}
                onChange={(e) => setCreateDesc(e.target.value)}
                placeholder="What's this playlist about?"
                rows={2}
                className="input-glass w-full resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={isCreating}
              className="btn-pill btn-pill-primary w-full disabled:opacity-50"
            >
              {isCreating ? (
                <>
                  <Spinner /> Creating...
                </>
              ) : (
                'create playlist'
              )}
            </button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Member Wizard */}
      {activeCircle && (
        <AddMemberWizard
          isOpen={showAddMember}
          onClose={() => setShowAddMember(false)}
          circleId={activeCircle.id}
          spotifyClientId={activeCircle.spotifyClientId}
          inviteCode={activeCircle.inviteCode}
        />
      )}
    </>
  );
}
