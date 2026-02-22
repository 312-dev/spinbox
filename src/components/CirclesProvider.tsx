'use client';

import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';

export interface CircleMember {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  role: string;
  joinedAt: string;
}

export interface Circle {
  id: string;
  name: string;
  imageUrl: string | null;
  spotifyClientId: string;
  inviteCode: string;
  maxMembers: number;
  appStatus: string; // 'active' | 'invalid' | 'migrating'
  role: string;
  tokenStatus: string; // 'healthy' | 'needs_reauth' | 'revoked'
  memberCount: number;
  members: CircleMember[];
}

interface CirclesContextValue {
  circles: Circle[];
  activeCircleId: string | null;
  activeCircleName: string | null;
  refreshCircles: () => void;
  isLoading: boolean;
}

const CirclesContext = createContext<CirclesContextValue>({
  circles: [],
  activeCircleId: null,
  activeCircleName: null,
  refreshCircles: () => {},
  isLoading: true,
});

export function useCircles() {
  return useContext(CirclesContext);
}

export default function CirclesProvider({ children }: { children: ReactNode }) {
  const [circles, setCircles] = useState<Circle[]>([]);
  const [activeCircleId, setActiveCircleId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchCircles = useCallback(() => {
    fetch('/api/circles')
      .then((r) => r.json())
      .then((data) => {
        setCircles(data.circles ?? []);
        setActiveCircleId(data.activeCircleId ?? null);
        setIsLoading(false);
      })
      .catch(() => setIsLoading(false));
  }, []);

  useEffect(() => {
    fetchCircles();
  }, [fetchCircles]);

  const activeCircleName = circles.find((c) => c.id === activeCircleId)?.name ?? null;

  return (
    <CirclesContext.Provider
      value={{ circles, activeCircleId, activeCircleName, refreshCircles: fetchCircles, isLoading }}
    >
      {children}
    </CirclesContext.Provider>
  );
}
