'use client';

import { useRef } from 'react';
import Image from 'next/image';
import { ImageSquareIcon, PencilSimpleIcon, UsersIcon } from '@phosphor-icons/react';
import { toast } from 'sonner';
import { compressImageForSpotify } from '@/lib/image-compress';
import type { CircleData } from './types';

interface CircleEditFormProps {
  circle: CircleData;
  isHost: boolean;
  editName: string;
  onEditNameChange: (value: string) => void;
  editImagePreview: string | null;
  onEditImagePreviewChange: (value: string | null) => void;
  isSaving: boolean;
  onSave: (e: React.FormEvent) => void;
}

export default function CircleEditForm({
  circle,
  isHost,
  editName,
  onEditNameChange,
  editImagePreview,
  onEditImagePreviewChange,
  isSaving,
  onSave,
}: CircleEditFormProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleImageSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const dataUrl = await compressImageForSpotify(file);
      onEditImagePreviewChange(dataUrl);
    } catch {
      toast.error('Image could not be compressed under 256KB');
    }
  }

  if (isHost) {
    return (
      <form onSubmit={onSave} className="space-y-5">
        {/* Photo + Name side by side */}
        <div className="flex items-start gap-4">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="relative w-20 h-20 shrink-0 rounded-xl overflow-hidden group cursor-pointer"
          >
            {editImagePreview ? (
              <Image
                src={editImagePreview}
                alt="Circle"
                fill
                className="object-cover"
                unoptimized
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-overlay-subtle border border-dashed border-overlay-strong rounded-xl gap-1">
                <ImageSquareIcon className="w-5 h-5 text-text-tertiary" />
                <span className="text-[10px] text-text-tertiary">Add photo</span>
              </div>
            )}
            {editImagePreview && (
              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1">
                <PencilSimpleIcon className="w-4 h-4 text-white" />
                <span className="text-[10px] font-medium text-white">Change</span>
              </div>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleImageSelect}
              className="hidden"
            />
          </button>

          <div className="flex-1 min-w-0 pt-1">
            <label
              htmlFor="circle-name"
              className="block text-sm font-medium text-text-secondary mb-1.5"
            >
              Circle name
            </label>
            <input
              id="circle-name"
              type="text"
              value={editName}
              onChange={(e) => onEditNameChange(e.target.value)}
              placeholder="My Circle"
              className="input-glass w-full"
              autoComplete="off"
              enterKeyHint="done"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={
            isSaving || (editName.trim() === circle.name && editImagePreview === circle.imageUrl)
          }
          className="btn-pill btn-pill-primary w-full disabled:opacity-50 text-sm"
        >
          {isSaving ? 'Saving...' : 'Save Changes'}
        </button>
      </form>
    );
  }

  /* Member: read-only circle header */
  return (
    <div className="flex items-center gap-3">
      <div className="w-14 h-14 rounded-xl shrink-0 overflow-hidden relative">
        {circle.imageUrl ? (
          <Image src={circle.imageUrl} alt="" fill className="object-cover" unoptimized />
        ) : (
          <div className="w-full h-full bg-overlay-subtle flex items-center justify-center">
            <UsersIcon className="w-6 h-6 text-text-tertiary" />
          </div>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-lg font-semibold text-text-primary truncate">{circle.name}</p>
        <p className="text-xs text-text-secondary">
          {circle.members.length} / {circle.maxMembers} members
        </p>
      </div>
    </div>
  );
}
