// Shared activity types, constants, and utilities
// Used by both client components and the API route

export type ActivityEventType =
  | 'track_added'
  | 'reaction'
  | 'member_joined'
  | 'track_removed'
  | 'track_completed'
  | 'swaplist_created'
  | 'circle_joined'
  | 'circle_created';

export interface ActivityEvent {
  id: string;
  type: ActivityEventType;
  timestamp: string;
  user: { displayName: string; avatarUrl: string | null };
  data: {
    trackName?: string;
    artistName?: string;
    albumImageUrl?: string | null;
    playlistName?: string;
    playlistId?: string;
    reaction?: string;
    circleName?: string;
  };
}

export const REACTION_EMOJI: Record<string, string> = {
  thumbs_up: '\uD83D\uDC4D',
  thumbs_down: '\uD83D\uDC4E',
  fire: '\uD83D\uDD25',
  heart: '\u2764\uFE0F',
};

export function reactionToEmoji(reaction: string): string {
  return REACTION_EMOJI[reaction] ?? reaction;
}

export function formatTimeAgo(date: Date, options?: { compact?: boolean }): string {
  const compact = options?.compact ?? false;
  const suffix = compact ? '' : ' ago';
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return compact ? 'now' : 'just now';
  if (diffMins < 60) return `${diffMins}m${suffix}`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h${suffix}`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d${suffix}`;
  const diffWeeks = Math.floor(diffDays / 7);
  if (diffWeeks < 5) return `${diffWeeks}w${suffix}`;
  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths < 12) return `${diffMonths}mo${suffix}`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function groupByDate(events: ActivityEvent[]): { label: string; events: ActivityEvent[] }[] {
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  const groups: Record<string, ActivityEvent[]> = {};

  for (const event of events) {
    const date = new Date(event.timestamp);
    let label: string;
    if (date.toDateString() === today.toDateString()) label = 'Today';
    else if (date.toDateString() === yesterday.toDateString()) label = 'Yesterday';
    else label = 'Earlier';

    if (!groups[label]) groups[label] = [];
    groups[label]!.push(event);
  }

  const order = ['Today', 'Yesterday', 'Earlier'];
  return order.filter((l) => groups[l]).map((label) => ({ label, events: groups[label]! }));
}

export function getEventDescription(event: ActivityEvent): string {
  switch (event.type) {
    case 'track_added':
      return `added ${event.data.trackName}`;
    case 'reaction':
      return `reacted ${reactionToEmoji(event.data.reaction ?? '')} to \u201c${event.data.trackName}\u201d`;
    case 'member_joined':
      return `joined ${event.data.playlistName}`;
    case 'track_removed':
      return `removed \u201c${event.data.trackName}\u201d`;
    case 'track_completed':
      return `\u201c${event.data.trackName}\u201d was archived`;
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

// --- Grouping ---

export interface ActivityEventGroup {
  leadEvent: ActivityEvent;
  events: ActivityEvent[]; // all events in group, including lead
}

/**
 * Collapse consecutive events that share the same user + type into a group.
 * Non-consecutive runs of the same user+type remain separate groups.
 */
export function groupActivityEvents(events: ActivityEvent[]): ActivityEventGroup[] {
  const groups: ActivityEventGroup[] = [];
  for (const event of events) {
    const last = groups.at(-1);
    if (
      last?.leadEvent.type === event.type &&
      last.leadEvent.user.displayName === event.user.displayName
    ) {
      last.events.push(event);
    } else {
      groups.push({ leadEvent: event, events: [event] });
    }
  }
  return groups;
}

export function getGroupDescription(type: ActivityEventType, events: ActivityEvent[]): string {
  const count = events.length;
  if (count === 1) return getEventDescription(events[0]!);
  switch (type) {
    case 'track_added':
      return `added ${count} tracks`;
    case 'track_removed':
      return `removed ${count} tracks`;
    case 'track_completed':
      return `${count} tracks were archived`;
    case 'reaction': {
      const emojis = [...new Set(events.map((e) => reactionToEmoji(e.data.reaction ?? '')))];
      return `reacted ${emojis.join('')} to ${count} tracks`;
    }
    default:
      return getEventDescription(events[0]!);
  }
}

export function getEventSubtext(event: ActivityEvent): string {
  switch (event.type) {
    case 'track_added':
      return `${event.data.artistName} \u00b7 ${event.data.playlistName}`;
    case 'reaction':
      return event.data.playlistName ?? '';
    case 'member_joined':
    case 'track_removed':
    case 'track_completed':
    case 'swaplist_created':
      return event.data.playlistName ?? '';
    case 'circle_joined':
    case 'circle_created':
      return event.data.circleName ?? '';
    default:
      return '';
  }
}

// --- Event styling helpers (ring colors, text colors, bg accents) ---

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

// --- Event label & description helpers ---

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
