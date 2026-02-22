export interface CircleMember {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  role: string;
  joinedAt: string;
}

export interface CircleData {
  id: string;
  name: string;
  imageUrl: string | null;
  spotifyClientId: string;
  inviteCode: string;
  maxMembers: number;
  appStatus: string;
  members: CircleMember[];
}

export interface CircleSettingsClientProps {
  circle: CircleData;
  isHost: boolean;
}
