import type { ActivityEvent } from '@/lib/activity-utils';

const REACTION_EMOJI: Record<string, string> = {
  thumbs_up: '\uD83D\uDC4D',
  thumbs_down: '\uD83D\uDC4E',
  fire: '\uD83D\uDD25',
  heart: '\u2764\uFE0F',
};

export function reactionToEmoji(reaction: string): string {
  return REACTION_EMOJI[reaction] ?? reaction;
}

export function formatTimeAgo(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'now';
  if (diffMins < 60) return `${diffMins}m`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function getEventRingColor(type: string): string {
  switch (type) {
    case 'track_added':
      return 'ring-green-400/50';
    case 'reaction':
      return 'ring-amber-400/50';
    case 'member_joined':
    case 'circle_joined':
      return 'ring-sky-400/50';
    case 'track_removed':
      return 'ring-red-400/30';
    case 'swaplist_created':
    case 'circle_created':
      return 'ring-purple-400/50';
    default:
      return 'ring-white/10';
  }
}

export function getEventTextColor(type: string): string {
  switch (type) {
    case 'track_added':
      return 'text-green-400';
    case 'reaction':
      return 'text-amber-400';
    case 'member_joined':
    case 'circle_joined':
      return 'text-sky-400';
    case 'track_removed':
      return 'text-red-400/70';
    case 'swaplist_created':
    case 'circle_created':
      return 'text-purple-400';
    default:
      return 'text-text-tertiary';
  }
}

export function getEventBgAccent(type: string): string {
  switch (type) {
    case 'track_added':
      return 'bg-green-400/8';
    case 'reaction':
      return 'bg-amber-400/8';
    case 'member_joined':
    case 'circle_joined':
      return 'bg-sky-400/8';
    case 'track_removed':
      return 'bg-red-400/5';
    case 'swaplist_created':
    case 'circle_created':
      return 'bg-purple-400/8';
    default:
      return 'bg-white/5';
  }
}

export function getEventLabel(event: ActivityEvent): { emoji: string; text: string } {
  switch (event.type) {
    case 'track_added':
      return { emoji: '\uD83C\uDFB5', text: 'added' };
    case 'reaction':
      return { emoji: reactionToEmoji(event.data.reaction ?? ''), text: 'reacted' };
    case 'member_joined':
      return { emoji: '\uD83D\uDC4B', text: 'joined' };
    case 'track_removed':
      return { emoji: '', text: 'removed' };
    case 'swaplist_created':
      return { emoji: '\u2728', text: 'new list' };
    case 'circle_joined':
      return { emoji: '\uD83D\uDC4B', text: 'joined' };
    case 'circle_created':
      return { emoji: '\u2728', text: 'new circle' };
    default:
      return { emoji: '', text: '' };
  }
}

export function getDetailDescription(event: ActivityEvent): string {
  switch (event.type) {
    case 'track_added':
      return `Added a track to ${event.data.playlistName ?? 'a swaplist'}`;
    case 'reaction':
      return `Reacted ${reactionToEmoji(event.data.reaction ?? '')} to \u201c${event.data.trackName}\u201d`;
    case 'member_joined':
      return `Joined ${event.data.playlistName ?? 'a swaplist'}`;
    case 'track_removed':
      return `Removed \u201c${event.data.trackName}\u201d from ${event.data.playlistName ?? 'a swaplist'}`;
    case 'swaplist_created':
      return `Created a new swaplist`;
    case 'circle_joined':
      return `Joined ${event.data.circleName ?? 'your circle'}`;
    case 'circle_created':
      return `Created ${event.data.circleName ?? 'a new circle'}`;
    default:
      return '';
  }
}

export function getListDescription(event: ActivityEvent): string {
  switch (event.type) {
    case 'track_added':
      return `${event.data.trackName} \u00b7 ${event.data.artistName}`;
    case 'reaction':
      return `reacted ${reactionToEmoji(event.data.reaction ?? '')} to \u201c${event.data.trackName}\u201d`;
    case 'member_joined':
      return `joined ${event.data.playlistName}`;
    case 'track_removed':
      return `removed \u201c${event.data.trackName}\u201d`;
    case 'swaplist_created':
      return `created \u201c${event.data.playlistName}\u201d`;
    case 'circle_joined':
      return `joined ${event.data.circleName ?? 'your circle'}`;
    case 'circle_created':
      return `created ${event.data.circleName ?? 'a circle'}`;
    default:
      return '';
  }
}
