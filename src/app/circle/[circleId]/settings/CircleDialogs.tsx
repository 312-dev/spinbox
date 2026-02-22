'use client';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import type { CircleMember } from './types';

interface CircleDialogsProps {
  circleName: string;
  // Remove member dialog
  removingMember: CircleMember | null;
  onRemovingMemberChange: (member: CircleMember | null) => void;
  isRemoving: boolean;
  onConfirmRemove: () => void;
  // Leave circle dialog
  showLeaveDialog: boolean;
  onShowLeaveDialogChange: (open: boolean) => void;
  isLeaving: boolean;
  onConfirmLeave: () => void;
  // Delete circle dialog
  showDeleteDialog: boolean;
  onShowDeleteDialogChange: (open: boolean) => void;
  isDeleting: boolean;
  onConfirmDelete: () => void;
}

export default function CircleDialogs({
  circleName,
  removingMember,
  onRemovingMemberChange,
  isRemoving,
  onConfirmRemove,
  showLeaveDialog,
  onShowLeaveDialogChange,
  isLeaving,
  onConfirmLeave,
  showDeleteDialog,
  onShowDeleteDialogChange,
  isDeleting,
  onConfirmDelete,
}: CircleDialogsProps) {
  return (
    <>
      {/* Remove Member AlertDialog */}
      <AlertDialog
        open={!!removingMember}
        onOpenChange={(open) => !open && onRemovingMemberChange(null)}
      >
        <AlertDialogContent className="!bg-[#1a1a1a] border-white/10">
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {removingMember?.displayName}?</AlertDialogTitle>
            <AlertDialogDescription>
              They&apos;ll lose access to all Swaplists in this circle. Remember to also remove
              their email from your Spotify Developer Dashboard.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={onConfirmRemove}
              disabled={isRemoving}
            >
              {isRemoving ? 'Removing...' : 'Remove'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Leave Circle AlertDialog */}
      <AlertDialog open={showLeaveDialog} onOpenChange={onShowLeaveDialogChange}>
        <AlertDialogContent className="!bg-[#1a1a1a] border-white/10">
          <AlertDialogHeader>
            <AlertDialogTitle>Leave {circleName}?</AlertDialogTitle>
            <AlertDialogDescription>
              You&apos;ll lose access to all Swaplists in this circle. You can rejoin later with an
              invite code.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={onConfirmLeave} disabled={isLeaving}>
              {isLeaving ? 'Leaving...' : 'Leave'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Circle AlertDialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={onShowDeleteDialogChange}>
        <AlertDialogContent className="!bg-[#1a1a1a] border-white/10">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {circleName}?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the circle and remove all members. Swaplists created in
              this circle will also be removed. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={onConfirmDelete}
              disabled={isDeleting}
            >
              {isDeleting ? 'Deleting...' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
