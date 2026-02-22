'use client';

import { useRef, useState } from 'react';
import { m, useMotionValue, useSpring, useTransform, type MotionValue } from 'motion/react';
import {
  CirclePlus,
  Crown,
  Headphones,
  Heart,
  Music,
  Settings,
  Share2,
  Shield,
  UserPlus,
} from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { springs } from '@/lib/motion';

const ROLE_CAPABILITIES = [
  {
    key: 'create',
    label: 'Create swaplists',
    tip: 'Start new collaborative playlists for the circle',
    icon: CirclePlus,
  },
  {
    key: 'invite',
    label: 'Invite members',
    tip: 'Send invite links to bring friends into the circle',
    icon: Share2,
  },
  {
    key: 'add',
    label: 'Add tracks',
    tip: 'Search Spotify and add songs to any swaplist',
    icon: Music,
  },
  {
    key: 'react',
    label: 'React & swipe',
    tip: 'Swipe right to keep, left to skip \u2014 vote on tracks',
    icon: Heart,
  },
  {
    key: 'listen',
    label: 'Listening stats',
    tip: "See who's actually listening and how often",
    icon: Headphones,
  },
  {
    key: 'settings',
    label: 'Playlist settings',
    tip: 'Change playlist name, description, and cover art',
    icon: Settings,
  },
  {
    key: 'moderate',
    label: 'Moderate members',
    tip: 'Remove members and manage circle access',
    icon: Shield,
  },
] as const;

type CapKey = (typeof ROLE_CAPABILITIES)[number]['key'];

const SHOWCASE_ROLES: {
  name: string;
  desc: string;
  tip: string;
  icon: typeof Crown;
  color: string;
  border: string;
  bg: string;
  activeColor: string;
  enabled: Set<CapKey>;
}[] = [
  {
    name: 'Host',
    desc: 'Creates the circle',
    tip: 'The circle owner \u2014 connects their Spotify app and has full control over the circle and all its swaplists.',
    icon: Crown,
    color: 'text-brand',
    border: 'border-brand/25',
    bg: 'bg-brand/10',
    activeColor: 'text-brand',
    enabled: new Set(['create', 'invite', 'add', 'react', 'listen', 'settings', 'moderate']),
  },
  {
    name: 'Member',
    desc: 'Joins via invite',
    tip: 'Full circle member \u2014 can do everything except moderate others. Joins through an invite link.',
    icon: UserPlus,
    color: 'text-accent-green',
    border: 'border-accent-green/25',
    bg: 'bg-accent-green/10',
    activeColor: 'text-accent-green',
    enabled: new Set(['invite', 'add', 'react', 'listen', 'settings']),
  },
  {
    name: 'Collaborator',
    desc: 'Adds via Spotify',
    tip: "External contributor \u2014 anyone who adds tracks directly through Spotify. Can add and react but doesn't manage the circle.",
    icon: Music,
    color: 'text-white/40',
    border: 'border-white/[0.08]',
    bg: 'bg-white/[0.05]',
    activeColor: 'text-white/60',
    enabled: new Set(['add', 'react']),
  },
];

const DOCK_BASE_SIZE = 14;
const DOCK_MAX_SIZE = 26;
const DOCK_MAGNIFY_RADIUS = 80;

function DockIcon({
  cap,
  active,
  activeColor,
  mouseX,
}: {
  cap: (typeof ROLE_CAPABILITIES)[number];
  active: boolean;
  activeColor: string;
  mouseX: MotionValue<number>;
}) {
  const ref = useRef<HTMLDivElement>(null);

  const distance = useTransform(mouseX, (mx) => {
    if (mx < 0) return Infinity;
    const el = ref.current;
    if (!el) return Infinity;
    const rect = el.getBoundingClientRect();
    const center = rect.left + rect.width / 2;
    return Math.abs(mx - center);
  });

  const size = useTransform(distance, (d) => {
    if (!isFinite(d)) return DOCK_BASE_SIZE;
    const ratio = Math.max(0, 1 - d / DOCK_MAGNIFY_RADIUS);
    const smooth = ratio * ratio * (3 - 2 * ratio);
    return DOCK_BASE_SIZE + (DOCK_MAX_SIZE - DOCK_BASE_SIZE) * smooth;
  });

  const springSize = useSpring(size, { stiffness: 400, damping: 25 });

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <m.div
          ref={ref}
          className="relative cursor-pointer origin-bottom"
          style={{ width: springSize, height: springSize }}
        >
          <cap.icon
            className={`w-full h-full transition-colors ${active ? activeColor : 'text-white/10'}`}
          />
          {!active && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-[140%] h-px bg-white/20 -rotate-45" />
            </div>
          )}
        </m.div>
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={6} className="max-w-44">
        <p className="font-medium">{cap.label}</p>
        <p className="opacity-60 font-normal">{cap.tip}</p>
      </TooltipContent>
    </Tooltip>
  );
}

function DockCapRow({ role }: { role: (typeof SHOWCASE_ROLES)[number] }) {
  const mouseX = useMotionValue(-1);

  return (
    <div
      role="presentation"
      className="flex items-end justify-between h-7 overflow-hidden max-w-[280px] mx-auto"
      onMouseMove={(e) => mouseX.set(e.clientX)}
      onMouseLeave={() => mouseX.set(-1)}
    >
      {ROLE_CAPABILITIES.map((cap) => (
        <DockIcon
          key={cap.key}
          cap={cap}
          active={role.enabled.has(cap.key)}
          activeColor={role.activeColor}
          mouseX={mouseX}
        />
      ))}
    </div>
  );
}

export default function RoleCardsMockup({ isInView }: { isInView: boolean }) {
  const [hoveredCard, setHoveredCard] = useState(-1);

  return (
    <TooltipProvider delayDuration={200}>
      <div
        role="presentation"
        className="grid grid-cols-1 sm:grid-cols-3 gap-3 select-none"
        onMouseLeave={() => setHoveredCard(-1)}
      >
        {SHOWCASE_ROLES.map((role, i) => {
          const isHovered = hoveredCard === i;
          const hasSibling = hoveredCard >= 0 && !isHovered;
          return (
            <m.div
              key={role.name}
              onMouseEnter={() => setHoveredCard(i)}
              initial={{ opacity: 0, y: 24 }}
              animate={
                isInView
                  ? {
                      opacity: 1,
                      y: 0,
                      scale: isHovered ? 1.05 : hasSibling ? 0.97 : 1,
                      filter: hasSibling ? 'blur(1.5px)' : 'blur(0px)',
                    }
                  : {}
              }
              transition={{ ...springs.snappy }}
              style={{ transformOrigin: 'center center' }}
              className={`glass rounded-xl border ${role.border} p-4 text-center transition-shadow ${isHovered ? 'shadow-lg shadow-white/5 z-10' : ''}`}
            >
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="cursor-help">
                    <div
                      className={`w-10 h-10 rounded-full ${role.bg} flex items-center justify-center mx-auto mb-3`}
                    >
                      <role.icon className={`w-5 h-5 ${role.color}`} />
                    </div>
                    <p className={`text-sm font-semibold ${role.color} mb-0.5`}>{role.name}</p>
                    <p className="text-[11px] text-white/35 mb-3">{role.desc}</p>
                  </div>
                </TooltipTrigger>
                <TooltipContent side="top" sideOffset={8} className="max-w-50">
                  {role.tip}
                </TooltipContent>
              </Tooltip>
              <DockCapRow role={role} />
              <p className="text-[9px] text-white/25 mt-2">
                {role.enabled.size}/{ROLE_CAPABILITIES.length} capabilities
              </p>
            </m.div>
          );
        })}
      </div>
    </TooltipProvider>
  );
}
