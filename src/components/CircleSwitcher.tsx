'use client';

import { useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { m, AnimatePresence } from 'motion/react';
import { CaretDownIcon, CaretUpIcon, PlusIcon, UsersIcon } from '@phosphor-icons/react';
import { toast } from 'sonner';
import SpotifySetupWizard from '@/components/SpotifySetupWizard';
import { springs, STAGGER_DELAY } from '@/lib/motion';
import { useUnreadActivity } from '@/components/UnreadActivityProvider';
import { useCircles } from '@/components/CirclesProvider';
import CircleCard from '@/components/CircleCard';
import JoinCircleSection from '@/components/JoinCircleSection';

export default function CircleSwitcher() {
  const router = useRouter();
  const { circles, activeCircleId, activeCircleName, refreshCircles } = useCircles();
  const [isOpen, setIsOpen] = useState(false);
  const [isSwitching, setIsSwitching] = useState<string | null>(null);
  const [showSetupWizard, setShowSetupWizard] = useState(false);

  const { markRead } = useUnreadActivity();
  const userHostsCircle = circles.some((c) => c.role === 'host');
  const activeCircle = circles.find((c) => c.id === activeCircleId);

  async function handleSwitch(circleId: string) {
    if (circleId === activeCircleId) {
      setIsOpen(false);
      return;
    }

    setIsSwitching(circleId);

    try {
      const res = await fetch('/api/circles/switch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ circleId }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to switch circle');
      }

      markRead({ circleId });
      setIsOpen(false);
      refreshCircles();

      if (data.needsReauth && data.reauthUrl) {
        toast.info('Reconnecting your Spotify account...');
        window.location.href = data.reauthUrl;
        return;
      }

      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to switch circle');
    } finally {
      setIsSwitching(null);
    }
  }

  function handleCreateCircle() {
    setIsOpen(false);
    setTimeout(() => setShowSetupWizard(true), 200);
  }

  const circleList = (
    <div className="flex flex-col gap-2 py-1">
      {circles.map((circle, index) => (
        <CircleCard
          key={circle.id}
          circle={circle}
          index={index}
          isActive={circle.id === activeCircleId}
          isSwitching={isSwitching === circle.id}
          onSwitch={handleSwitch}
          onClose={() => setIsOpen(false)}
        />
      ))}

      {/* Divider */}
      <div className="flex items-center gap-3 my-1">
        <div className="flex-1 h-px bg-overlay-hover" />
      </div>

      {/* Join a Circle */}
      <JoinCircleSection delayIndex={circles.length} />

      {/* Create a Circle — disabled if user already hosts one */}
      <m.button
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.15, delay: STAGGER_DELAY * (circles.length + 1) }}
        onClick={handleCreateCircle}
        disabled={userHostsCircle}
        className={`w-full glass rounded-xl p-4 flex items-center gap-3 text-left transition-transform ${
          userHostsCircle ? 'opacity-40 cursor-not-allowed' : 'active:scale-[0.98]'
        }`}
      >
        <div
          className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
            userHostsCircle ? 'bg-overlay-subtle' : 'bg-brand/10'
          }`}
        >
          <PlusIcon
            className={`w-5 h-5 ${userHostsCircle ? 'text-text-tertiary' : 'text-brand'}`}
          />
        </div>
        <div className="flex-1 min-w-0">
          <span
            className={`text-[15px] font-semibold ${userHostsCircle ? 'text-text-tertiary' : 'text-brand'}`}
          >
            Create a Circle
          </span>
          {userHostsCircle && (
            <p className="text-xs text-text-tertiary mt-0.5">You can only create one circle</p>
          )}
        </div>
      </m.button>
    </div>
  );

  return (
    <>
      {/* Centered trigger pill */}
      <button
        onClick={() => setIsOpen(true)}
        className="mx-auto flex items-center gap-1.5 px-4 py-1.5 rounded-full glass active:scale-[0.97] transition-transform"
        aria-label="Switch circle"
      >
        {activeCircle?.imageUrl ? (
          <Image
            src={activeCircle.imageUrl}
            alt=""
            width={20}
            height={20}
            className="w-5 h-5 rounded-full object-cover shrink-0"
          />
        ) : (
          <UsersIcon className="w-3.5 h-3.5 text-brand shrink-0" />
        )}
        <span className="text-sm font-semibold text-text-primary truncate max-w-45">
          {activeCircleName ?? 'Select circle'}
        </span>
        <CaretDownIcon className="w-3.5 h-3.5 text-text-tertiary shrink-0" />
      </button>

      {/* Backdrop */}
      <AnimatePresence>
        {isOpen && (
          <m.div
            key="circle-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-40 bg-scrim backdrop-blur-[2px]"
            onClick={() => setIsOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Slide-down panel — drops from under the header */}
      <AnimatePresence>
        {isOpen && (
          <m.div
            key="circle-panel"
            initial={{ opacity: 0, y: -24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -24 }}
            transition={springs.snappy}
            className="fixed top-0 left-0 right-0 z-50 rounded-b-3xl border-b border-border shadow-2xl overflow-hidden"
            style={{
              paddingTop: 'env(safe-area-inset-top)',
              background: 'var(--bg-elevated)',
            }}
          >
            {/* Header row — tap to dismiss */}
            <div className="flex justify-center pt-3 pb-2 px-4">
              <button
                onClick={() => setIsOpen(false)}
                className="mx-auto flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-overlay-subtle active:scale-[0.97] transition-transform"
                aria-label="Close circles"
              >
                {activeCircle?.imageUrl ? (
                  <Image
                    src={activeCircle.imageUrl}
                    alt=""
                    width={20}
                    height={20}
                    className="w-5 h-5 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <UsersIcon className="w-3.5 h-3.5 text-brand shrink-0" />
                )}
                <span className="text-sm font-semibold text-text-primary truncate max-w-45">
                  {activeCircleName ?? 'Select circle'}
                </span>
                <CaretUpIcon className="w-3.5 h-3.5 text-text-tertiary shrink-0" />
              </button>
            </div>

            {/* Separator */}
            <div className="h-px bg-overlay-subtle mx-4" />

            {/* Circle list */}
            <div className="px-4 pt-3 pb-4 overflow-y-auto max-h-[62dvh]">{circleList}</div>

            {/* Drag handle */}
            <div className="flex justify-center pb-3 pt-1">
              <div className="w-10 h-1 rounded-full bg-overlay-strong" />
            </div>
          </m.div>
        )}
      </AnimatePresence>

      {/* Spotify Setup Wizard for creating a new circle */}
      <SpotifySetupWizard isOpen={showSetupWizard} onClose={() => setShowSetupWizard(false)} />
    </>
  );
}
