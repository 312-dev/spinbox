'use client';

import { useTheme } from 'next-themes';
import { Toaster as Sonner, type ToasterProps } from 'sonner';

const Toaster = (props: ToasterProps) => {
  const { resolvedTheme } = useTheme();

  return (
    <Sonner
      theme={(resolvedTheme as 'light' | 'dark') ?? 'dark'}
      className="toaster group"
      position="top-center"
      offset={16}
      style={
        {
          '--normal-bg': 'var(--glass-bg)',
          '--normal-text': 'var(--text-primary)',
          '--normal-border': 'var(--c-border)',
          '--border-radius': '16px',
          '--success-bg': 'var(--glass-bg)',
          '--success-text': 'var(--c-approved)',
          '--success-border': 'rgba(144, 200, 136, 0.25)',
          '--error-bg': 'var(--glass-bg)',
          '--error-text': 'var(--c-veto)',
          '--error-border': 'rgba(239, 68, 68, 0.25)',
          '--width': '420px',
        } as React.CSSProperties
      }
      toastOptions={{
        style: {
          fontSize: '15px',
          lineHeight: '1.4',
          padding: '14px 18px',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          boxShadow: '0 8px 32px var(--shadow-heavy)',
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
