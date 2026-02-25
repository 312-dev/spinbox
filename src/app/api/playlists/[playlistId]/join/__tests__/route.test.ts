import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

// ─── Mocks (hoisted before any imports of mocked modules) ────────────────────

const mockUser = {
  id: 'user-joining',
  spotifyId: 'spotify-joining',
  displayName: 'Joining User',
  avatarUrl: null,
};

vi.mock('@/lib/auth', () => ({
  requireAuth: vi.fn().mockResolvedValue({
    id: 'user-joining',
    spotifyId: 'spotify-joining',
    displayName: 'Joining User',
    avatarUrl: null,
  }),
}));

const mockPlaylist = {
  id: 'playlist-1',
  name: 'E Playlist',
  inviteCode: 'valid-code',
  circleId: 'circle-1',
  ownerId: 'user-existing',
  spotifyPlaylistId: 'sp-1',
  members: [
    {
      id: 'pm-1',
      userId: 'user-existing',
      playlistId: 'playlist-1',
      user: { id: 'user-existing', displayName: 'Existing User', avatarUrl: null },
    },
  ],
};

const mockInsertValues = vi.fn().mockResolvedValue(undefined);
const mockUpdateSetWhere = vi.fn().mockResolvedValue(undefined);
const mockUpdateSet = vi.fn(() => ({ where: mockUpdateSetWhere }));

vi.mock('@/db', () => ({
  db: {
    query: {
      playlists: { findFirst: vi.fn() },
      circleMembers: { findFirst: vi.fn() },
    },
    insert: vi.fn(() => ({ values: mockInsertValues })),
    update: vi.fn(() => ({ set: mockUpdateSet })),
  },
}));

vi.mock('@/db/schema', () => ({
  playlists: {},
  playlistMembers: {},
  playlistTracks: {},
  circleMembers: {},
}));

vi.mock('drizzle-orm', () => ({
  eq: vi.fn(),
  and: vi.fn(),
  isNull: vi.fn(),
  isNotNull: vi.fn(),
}));

vi.mock('@/lib/spotify', () => ({
  followPlaylist: vi.fn().mockResolvedValue(undefined),
  updatePlaylistDetails: vi.fn().mockResolvedValue(undefined),
  TokenInvalidError: class TokenInvalidError extends Error {
    constructor(m = '') {
      super(m);
      this.name = 'TokenInvalidError';
    }
  },
  AppInvalidError: class AppInvalidError extends Error {
    constructor(m = '') {
      super(m);
      this.name = 'AppInvalidError';
    }
  },
  SpotifyRateLimitError: class SpotifyRateLimitError extends Error {
    constructor(m = '') {
      super(m);
      this.name = 'SpotifyRateLimitError';
    }
  },
}));

vi.mock('@/lib/spotify-core', () => ({
  isRateLimited: vi.fn().mockReturnValue(false),
}));

vi.mock('@/lib/spotify-errors', () => ({
  handleSpotifyError: vi.fn(),
}));

vi.mock('@/lib/utils', () => ({
  generateId: vi.fn().mockReturnValue('gen-id'),
  formatPlaylistName: vi.fn((names: string[]) => names.join('+') + ' Playlist'),
  getFirstName: vi.fn((name: string) => name.split(' ')[0]),
}));

vi.mock('@/lib/notifications', () => ({
  notifyPlaylistMembers: vi.fn(),
}));

vi.mock('@/lib/logger', () => ({
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

// ─── Helpers ─────────────────────────────────────────────────────────────────

function makeRequest(body: Record<string, unknown>) {
  return new NextRequest('https://test.spinbox.app/api/playlists/playlist-1/join', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

const asyncParams = { params: Promise.resolve({ playlistId: 'playlist-1' }) };

// ─── Setup ───────────────────────────────────────────────────────────────────

beforeEach(async () => {
  vi.clearAllMocks();

  // Re-apply default mock behaviors after clearAllMocks
  const { requireAuth } = await import('@/lib/auth');
  vi.mocked(requireAuth).mockResolvedValue(mockUser as any);

  const { db } = await import('@/db');
  vi.mocked(db.query.playlists.findFirst).mockResolvedValue({ ...mockPlaylist } as any);
  vi.mocked(db.query.circleMembers.findFirst).mockResolvedValue(undefined as any);
  vi.mocked(db.insert).mockReturnValue({ values: mockInsertValues } as any);
  vi.mocked(db.update).mockReturnValue({ set: mockUpdateSet } as any);
  mockInsertValues.mockResolvedValue(undefined);
  mockUpdateSet.mockReturnValue({ where: mockUpdateSetWhere });
  mockUpdateSetWhere.mockResolvedValue(undefined);

  const { followPlaylist, updatePlaylistDetails } = await import('@/lib/spotify');
  vi.mocked(followPlaylist).mockResolvedValue(undefined as any);
  vi.mocked(updatePlaylistDetails).mockResolvedValue(undefined as any);

  const { isRateLimited } = await import('@/lib/spotify-core');
  vi.mocked(isRateLimited).mockReturnValue(false);

  const { handleSpotifyError } = await import('@/lib/spotify-errors');
  const spotify = await import('@/lib/spotify');
  vi.mocked(handleSpotifyError).mockImplementation((err: unknown) => {
    if (err instanceof spotify.SpotifyRateLimitError) {
      return NextResponse.json(
        { error: 'Spotify is a bit busy right now.', rateLimited: true },
        { status: 429 }
      );
    }
    if (err instanceof spotify.AppInvalidError) {
      return NextResponse.json(
        { error: "This circle's Spotify app is no longer responding.", appInvalid: true },
        { status: 503 }
      );
    }
    if (err instanceof spotify.TokenInvalidError) {
      return NextResponse.json(
        { error: 'Your Spotify session has expired. Please reconnect.', needsReauth: true },
        { status: 401 }
      );
    }
    return null;
  });
});

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('POST /api/playlists/[playlistId]/join', () => {
  it('returns 404 when playlist not found', async () => {
    const { db } = await import('@/db');
    vi.mocked(db.query.playlists.findFirst).mockResolvedValue(undefined as any);

    const { POST } = await import('../route');
    const response = await POST(makeRequest({ inviteCode: 'valid-code' }), asyncParams);

    expect(response.status).toBe(404);
    const data = await response.json();
    expect(data.error).toBe('Playlist not found');
  });

  it('returns 403 with invalid invite code', async () => {
    const { POST } = await import('../route');
    const response = await POST(makeRequest({ inviteCode: 'wrong-code' }), asyncParams);

    expect(response.status).toBe(403);
    const data = await response.json();
    expect(data.error).toBe('Invalid invite code');
  });

  it('returns 403 when circleJoin is true but user is not a circle member', async () => {
    const { db } = await import('@/db');
    vi.mocked(db.query.circleMembers.findFirst).mockResolvedValue(undefined as any);

    const { POST } = await import('../route');
    const response = await POST(makeRequest({ circleJoin: true }), asyncParams);

    expect(response.status).toBe(403);
    const data = await response.json();
    expect(data.error).toBe('Not a member of this circle');
  });

  it('returns 400 when user is already a member', async () => {
    // Make the playlist have the joining user as existing member
    const { db } = await import('@/db');
    vi.mocked(db.query.playlists.findFirst).mockResolvedValue({
      ...mockPlaylist,
      members: [
        ...mockPlaylist.members,
        {
          id: 'pm-2',
          userId: 'user-joining',
          playlistId: 'playlist-1',
          user: { id: 'user-joining', displayName: 'Joining User', avatarUrl: null },
        },
      ],
    } as any);

    const { POST } = await import('../route');
    const response = await POST(makeRequest({ inviteCode: 'valid-code' }), asyncParams);

    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toBe('Already a member');
  });

  it('successfully joins with valid invite code', async () => {
    const { POST } = await import('../route');
    const response = await POST(makeRequest({ inviteCode: 'valid-code' }), asyncParams);

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.success).toBe(true);
    expect(data.playlistId).toBe('playlist-1');

    // Verify member was inserted
    const { db } = await import('@/db');
    expect(db.insert).toHaveBeenCalled();
    expect(mockInsertValues).toHaveBeenCalledWith({
      id: 'gen-id',
      playlistId: 'playlist-1',
      userId: 'user-joining',
    });

    // Verify followPlaylist was called
    const { followPlaylist } = await import('@/lib/spotify');
    expect(followPlaylist).toHaveBeenCalledWith('user-joining', 'circle-1', 'sp-1');

    // Verify completedAt reset (update was called for playlistTracks)
    expect(db.update).toHaveBeenCalled();
  });

  it('successfully joins with circleJoin=true and valid circle membership', async () => {
    const { db } = await import('@/db');
    vi.mocked(db.query.circleMembers.findFirst).mockResolvedValue({
      id: 'cm-1',
      circleId: 'circle-1',
      userId: 'user-joining',
    } as any);

    const { POST } = await import('../route');
    const response = await POST(makeRequest({ circleJoin: true }), asyncParams);

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.success).toBe(true);
    expect(data.playlistId).toBe('playlist-1');

    // Verify member was inserted
    expect(mockInsertValues).toHaveBeenCalledWith({
      id: 'gen-id',
      playlistId: 'playlist-1',
      userId: 'user-joining',
    });

    // Verify followPlaylist was called
    const { followPlaylist } = await import('@/lib/spotify');
    expect(followPlaylist).toHaveBeenCalledWith('user-joining', 'circle-1', 'sp-1');
  });

  it('returns 429 when followPlaylist throws SpotifyRateLimitError', async () => {
    const { followPlaylist, SpotifyRateLimitError } = await import('@/lib/spotify');
    vi.mocked(followPlaylist).mockRejectedValue(new SpotifyRateLimitError('/test', 30));

    const { POST } = await import('../route');
    const response = await POST(makeRequest({ inviteCode: 'valid-code' }), asyncParams);

    expect(response.status).toBe(429);
    const data = await response.json();
    expect(data.rateLimited).toBe(true);
    expect(data.error).toContain('Spotify is a bit busy');
  });

  it('returns 503 when followPlaylist throws AppInvalidError', async () => {
    const { followPlaylist, AppInvalidError } = await import('@/lib/spotify');
    vi.mocked(followPlaylist).mockRejectedValue(
      new AppInvalidError('circle-1', 'client-1', 'app invalid')
    );

    const { POST } = await import('../route');
    const response = await POST(makeRequest({ inviteCode: 'valid-code' }), asyncParams);

    expect(response.status).toBe(503);
    const data = await response.json();
    expect(data.appInvalid).toBe(true);
    expect(data.error).toContain("circle's Spotify app");
  });

  it('returns 401 when followPlaylist throws TokenInvalidError', async () => {
    const { followPlaylist, TokenInvalidError } = await import('@/lib/spotify');
    vi.mocked(followPlaylist).mockRejectedValue(
      new TokenInvalidError('user-joining', 'circle-1', 'token expired')
    );

    const { POST } = await import('../route');
    const response = await POST(makeRequest({ inviteCode: 'valid-code' }), asyncParams);

    expect(response.status).toBe(401);
    const data = await response.json();
    expect(data.needsReauth).toBe(true);
    expect(data.error).toContain('Spotify session has expired');
  });

  it('updates playlist name when current name ends with Playlist', async () => {
    const { POST } = await import('../route');
    const response = await POST(makeRequest({ inviteCode: 'valid-code' }), asyncParams);

    expect(response.status).toBe(200);

    // Verify updatePlaylistDetails was called with the new auto-generated name
    const { updatePlaylistDetails } = await import('@/lib/spotify');
    expect(updatePlaylistDetails).toHaveBeenCalledWith('user-existing', 'circle-1', 'sp-1', {
      name: 'Existing+Joining Playlist',
    });

    // Verify DB was updated with new name
    expect(mockUpdateSet).toHaveBeenCalledWith({ name: 'Existing+Joining Playlist' });
  });

  it('does not update name when current name does not end with Playlist', async () => {
    const { db } = await import('@/db');
    vi.mocked(db.query.playlists.findFirst).mockResolvedValue({
      ...mockPlaylist,
      name: 'Custom Playlist Name',
    } as any);

    const { POST } = await import('../route');
    const response = await POST(makeRequest({ inviteCode: 'valid-code' }), asyncParams);

    expect(response.status).toBe(200);

    // Verify updatePlaylistDetails was NOT called
    const { updatePlaylistDetails } = await import('@/lib/spotify');
    expect(updatePlaylistDetails).not.toHaveBeenCalled();
  });
});
