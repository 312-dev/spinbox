'use client';

import { type ReactNode } from 'react';
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
} from '@/components/ui/drawer';

interface GlassDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  /** "half" limits height to ~50vh, "full" to ~90vh. Default: "full" */
  snapPoint?: 'half' | 'full';
  /** Slide direction. Default: "bottom" */
  direction?: 'top' | 'bottom';
}

const HEIGHT_CLASS: Record<string, string> = {
  half: 'max-h-[50dvh]',
  full: 'max-h-[90dvh]',
};

export default function GlassDrawer({
  isOpen,
  onClose,
  title,
  children,
  snapPoint = 'full',
  direction = 'bottom',
}: GlassDrawerProps) {
  const handleOpenChange = (open: boolean) => {
    if (!open) onClose();
  };

  const isTop = direction === 'top';

  return (
    <Drawer open={isOpen} onOpenChange={handleOpenChange} direction={direction}>
      <DrawerContent
        className={`${isTop ? 'border-b rounded-b-3xl pt-[env(safe-area-inset-top)]' : 'border-t rounded-t-3xl'} border-white/[0.12] !bg-[var(--bg-elevated)] ${HEIGHT_CLASS[snapPoint]}`}
      >
        <DrawerHeader className="p-0">
          {title ? (
            <DrawerTitle
              className={`text-xl font-bold text-center ${isTop ? 'mt-4 mb-4' : 'mb-4'} px-6`}
            >
              {title}
            </DrawerTitle>
          ) : (
            <DrawerTitle className="sr-only">Drawer</DrawerTitle>
          )}
          <DrawerDescription className="sr-only">{title || 'Drawer panel'}</DrawerDescription>
        </DrawerHeader>

        <div
          className={`px-6 pt-3 ${isTop ? 'pb-6' : 'pb-[calc(2rem+env(safe-area-inset-bottom))]'} overflow-y-auto`}
        >
          {children}
        </div>

        {/* Drag handle for top drawers */}
        {isTop && <div className="bg-muted mx-auto mb-4 h-2 w-[100px] shrink-0 rounded-full" />}
      </DrawerContent>
    </Drawer>
  );
}
