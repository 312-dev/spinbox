'use client';

import { GithubLogoIcon, GlobeIcon, EnvelopeIcon } from '@phosphor-icons/react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';

export default function ContactModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-[var(--surface-elevated)] border-white/[0.08] backdrop-blur-2xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-text-primary">Contact Us</DialogTitle>
          <DialogDescription className="sr-only">
            Get in touch with the Swapify team
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-sm text-text-secondary">
            Have questions, feedback, or just want to say hi? Reach out and we&apos;ll get back to
            you.
          </p>
          <a
            href="mailto:ope@312.dev"
            className="btn-pill btn-pill-primary w-full flex items-center justify-center gap-2"
          >
            <EnvelopeIcon className="w-4 h-4" />
            ope@312.dev
          </a>
          <div className="flex items-center gap-4 justify-center pt-2">
            <a
              href="https://github.com/312-dev/swapify"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-sm text-text-secondary hover:text-text-primary transition-colors"
            >
              <GithubLogoIcon className="w-4 h-4" />
              GitHub
            </a>
            <a
              href="https://312.dev"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-sm text-text-secondary hover:text-text-primary transition-colors"
            >
              <GlobeIcon className="w-4 h-4" />
              312.dev
            </a>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
