export type LikedSyncMode = 'created' | 'funnel' | null;

export interface PlaylistDetailClientProps {
  playlistId: string;
  playlistName: string;
  playlistDescription: string | null;
  playlistImageUrl: string | null;
  isOwner: boolean;
  ownerId: string;
  currentUserId: string;
  spotifyPlaylistId: string;
  vibeName: string | null;
  circleInviteCode: string;
  circleName: string;
  circleId: string;
  spotifyClientId: string;
  circleMemberCount: number;
}

export interface TrackData {
  id: string;
  spotifyTrackId: string;
  spotifyTrackUri: string;
  trackName: string;
  artistName: string;
  albumName: string | null;
  albumImageUrl: string | null;
  durationMs: number | null;
  addedBy: {
    id: string;
    displayName: string;
    avatarUrl: string | null;
  };
  addedAt: string;
  progress: Array<{
    id: string;
    displayName: string;
    avatarUrl: string | null;
    hasListened: boolean;
    listenedAt: string | null;
    listenCount: number;
  }>;
  listenedCount: number;
  totalRequired: number;
  reactions: Array<{
    userId: string;
    displayName: string;
    avatarUrl: string | null;
    reaction: string;
    isAuto: boolean;
    createdAt: string;
  }>;
  activeListeners: Array<{
    id: string;
    displayName: string;
    avatarUrl: string | null;
    progressMs: number;
    durationMs: number;
    capturedAt: number;
  }>;
}

export interface LikedTrack {
  spotifyTrackId: string;
  spotifyTrackUri: string;
  trackName: string;
  artistName: string;
  albumName: string | null;
  albumImageUrl: string | null;
  durationMs: number | null;
  addedBy: { id: string; displayName: string; avatarUrl: string | null };
  addedAt: string;
  removedAt: string | null;
  isActive: boolean;
  memberListenCounts: Array<{
    userId: string;
    displayName: string;
    avatarUrl: string | null;
    listenCount: number;
  }>;
}

export interface OutcastTrack {
  spotifyTrackId: string;
  spotifyTrackUri: string;
  trackName: string;
  artistName: string;
  albumName: string | null;
  albumImageUrl: string | null;
  durationMs: number | null;
  addedBy: { id: string; displayName: string; avatarUrl: string | null };
  addedAt: string;
  removedAt: string | null;
  reaction: string | null;
}

export interface PlaylistMember {
  id: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface PendingTrackReview {
  id: string;
  spotifyTrackId: string;
  spotifyTrackUri: string;
  trackName: string;
  artistName: string;
  albumName: string | null;
  albumImageUrl: string | null;
  durationMs: number | null;
  submittedBy: { id: string; displayName: string; avatarUrl: string | null };
  submittedAt: string;
  votingDeadlineAt: string | null;
  userVote: 'thumbs_up' | 'thumbs_down' | null;
  voteTally: { thumbsUp: number; thumbsDown: number; total: number };
  hasVoted: boolean;
  isSubmitter: boolean;
}
