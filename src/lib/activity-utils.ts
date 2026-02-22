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

export function formatTimeAgo(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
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
