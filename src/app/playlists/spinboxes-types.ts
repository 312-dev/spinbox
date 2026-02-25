import type { PlaylistData } from '@/components/PlaylistCard';

export interface SpotifyPlaylistBrowseItem {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  trackCount: number;
  collaborative: boolean;
  isPublic: boolean;
  ownerId: string;
  ownerName: string;
  alreadyImported: boolean;
}

export interface ActiveCircle {
  id: string;
  name: string;
  spotifyClientId: string;
  inviteCode: string;
  maxMembers: number;
  role: string;
  members: Array<{
    id: string;
    displayName: string;
    avatarUrl: string | null;
    role: string;
  }>;
}

export interface SwaplistsClientProps {
  myPlaylists: (PlaylistData & { isMember: true })[];
  otherPlaylists: (PlaylistData & { isMember: false })[];
  spotifyId: string;
  activeCircle: ActiveCircle | null;
  helpBannerDismissed: boolean;
}

export type SortField = 'modified' | 'created';
export type SortDir = 'desc' | 'asc';
