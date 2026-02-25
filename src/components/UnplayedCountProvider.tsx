'use client';

import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';

interface UnplayedCountContextValue {
  unplayedCount: number;
  refreshUnplayed: () => void;
}

const UnplayedCountContext = createContext<UnplayedCountContextValue>({
  unplayedCount: 0,
  refreshUnplayed: () => {},
});

export function useUnplayedCount() {
  return useContext(UnplayedCountContext);
}

export default function UnplayedCountProvider({ children }: { children: React.ReactNode }) {
  const [unplayedCount, setUnplayedCount] = useState(0);
  const fetchingRef = useRef(false);

  const fetchCount = useCallback(() => {
    if (fetchingRef.current) return;
    fetchingRef.current = true;
    fetch('/api/spinbox')
      .then((res) => res.json())
      .then((data) => {
        const pending = (data.pendingTracks ?? []) as Array<{ hasVoted: boolean }>;
        setUnplayedCount(pending.filter((t) => !t.hasVoted).length);
      })
      .catch(() => {})
      .finally(() => {
        fetchingRef.current = false;
      });
  }, []);

  useEffect(() => {
    fetchCount();
  }, [fetchCount]);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') fetchCount();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [fetchCount]);

  return (
    <UnplayedCountContext.Provider value={{ unplayedCount, refreshUnplayed: fetchCount }}>
      {children}
    </UnplayedCountContext.Provider>
  );
}
