export type MockupPhase = 'resting' | 'song-added' | 'listening' | 'reaction' | 'archive' | 'reset';

/* Walkthrough steps -- user-facing narration synced to phone phases */
export const WALKTHROUGH_STEPS = [
  {
    id: 'song-added' as const,
    phase: 'song-added' as MockupPhase,
    subtitle:
      'Swap tracks with each other in a Swaplist \u2014 discover music you\u2019d never find on your own.',
    duration: 8200,
  },
  {
    id: 'listening' as const,
    phase: 'listening' as MockupPhase,
    subtitle:
      'Just listen on Spotify. Once everyone\u2019s heard a track, it leaves the Swaplist automatically.',
    duration: 8400,
  },
  {
    id: 'reaction' as const,
    phase: 'reaction' as MockupPhase,
    subtitle: 'Swipe right on bangers, left on skips. Let your crew know what hits.',
    duration: 8200,
  },
  {
    id: 'archive' as const,
    phase: 'archive' as MockupPhase,
    subtitle: 'Liked tracks flow to your Spotify. Skips land in Outcasts, not the trash.',
    duration: 7200,
  },
] as const;

export const TRANSITION_MS = 500; // brief resting gap between steps
export const IDLE_RESUME_MS = 8000; // resume auto-play after manual nav idle

export const MOCKUP_TRACKS = [
  {
    id: 'levitating',
    title: 'Levitating',
    artist: 'Dua Lipa',
    time: '2h',
    src: '/images/mockup/future-nostalgia.jpg',
    addedBy: '/images/mockup/member-1.jpg',
  },
  {
    id: 'blinding',
    title: 'Blinding Lights',
    artist: 'The Weeknd',
    time: '1h',
    src: '/images/mockup/after-hours.jpg',
    addedBy: '/images/mockup/member-2.jpg',
  },
  {
    id: 'espresso',
    title: 'Espresso',
    artist: 'Sabrina Carpenter',
    time: '30m',
    src: '/images/mockup/espresso.jpg',
    addedBy: '/images/mockup/member-3.jpg',
  },
] as const;

export const NOTIFICATION_CONFIGS: {
  id: string;
  phase: MockupPhase;
  delay: number;
  hold?: number;
  avatar: string;
  title: string;
  subtitle: string;
}[] = [
  {
    id: 'added',
    phase: 'song-added' as MockupPhase,
    delay: 400,
    hold: 7000,
    avatar: '/images/mockup/member-1.jpg',
    title: 'Zoe added a track',
    subtitle: 'Espresso \u00B7 just now',
  },
  {
    id: 'reacted',
    phase: 'reaction' as MockupPhase,
    delay: 2500,
    avatar: '/images/mockup/member-2.jpg',
    title: 'Mike reacted \uD83D\uDD25 to your song',
    subtitle: 'Espresso \u00B7 just now',
  },
  {
    id: 'archived',
    phase: 'archive' as MockupPhase,
    delay: 800,
    avatar: '/images/mockup/member-3.jpg',
    title: 'Espresso archived',
    subtitle: 'Everyone listened \u2713',
  },
];
