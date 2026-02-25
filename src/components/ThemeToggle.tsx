'use client';

import { useSyncExternalStore } from 'react';
import { useTheme } from 'next-themes';
import { Sun, Moon, Monitor } from '@phosphor-icons/react';
import { motion, AnimatePresence } from 'motion/react';
import { springs } from '@/lib/motion';

const MODES = [
  { value: 'system', icon: Monitor, label: 'System' },
  { value: 'light', icon: Sun, label: 'Light' },
  { value: 'dark', icon: Moon, label: 'Dark' },
] as const;

const subscribe = () => () => {};
const getSnapshot = () => true;
const getServerSnapshot = () => false;

export default function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  if (!mounted) {
    return <div className="w-8 h-8" aria-hidden />;
  }

  const currentIndex = Math.max(
    0,
    MODES.findIndex((m) => m.value === theme)
  );
  const current = MODES[currentIndex]!;

  const cycleTheme = () => {
    const nextIndex = (currentIndex + 1) % MODES.length;
    setTheme(MODES[nextIndex]!.value);
  };

  return (
    <button
      onClick={cycleTheme}
      className="flex items-center justify-center w-8 h-8 rounded-lg text-text-secondary hover:text-text-primary hover:bg-overlay-subtle transition-colors"
      aria-label={`Theme: ${current.label}. Click to change.`}
      title={`Theme: ${current.label}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={current.value}
          className="flex items-center justify-center"
          initial={{ opacity: 0, rotate: -90, scale: 0.5 }}
          animate={{ opacity: 1, rotate: 0, scale: 1 }}
          exit={{ opacity: 0, rotate: 90, scale: 0.5 }}
          transition={springs.snappy}
        >
          <current.icon className="w-[18px] h-[18px]" />
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
