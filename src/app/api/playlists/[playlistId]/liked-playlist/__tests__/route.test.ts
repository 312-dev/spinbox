import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// ─── Mocks ──────────────────────────────────────────────────────────────────

vi.mock('@/lib/auth', () => ({
  requireAuth: vi.fn(),
}));

vi.mock('@/db', () => ({
  db: {
    query: {
      playlistMembers: { findFirst: vi.fn() },
      playlists: { findFirst: vi.fn() },
      trackReactions: { findMany: vi.fn() },
      playlistTracks: { findMany: vi.fn() },
    },
    update: vi.fn(() => ({ set: vi.fn(() => ({ where: vi.fn() })) })),
  },
}));

vi.mock('@/db/schema', () => ({
  playlists: {},
  playlistMembers: {},
  playlistTracks: {},
  trackReactions: {},
}));

vi.mock('drizzle-orm', () => ({
  eq: vi.fn(),
  and: vi.fn(),
}));

vi.mock('@/lib/spotify', () => ({
  createPlaylist: vi.fn(),
  addItemsToPlaylist: vi.fn(),
  getPlaylistDetails: vi.fn(),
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

vi.mock('@/lib/logger', () => ({
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

// ─── Shared fixtures ────────────────────────────────────────────────────────

const MOCK_USER = {
  id: 'user-1',
  spotifyId: 'spotify-user-1',
  displayName: 'Test User',
  avatarUrl: null,
};

const MOCK_MEMBERSHIP = {
  id: 'pm-1',
  playlistId: 'playlist-1',
  userId: 'user-1',
  likedPlaylistId: null as string | null,
};

const MOCK_PLAYLIST = {
  id: 'playlist-1',
  name: 'Test Playlist',
  circleId: 'circle-1',
  spotifyPlaylistId: 'sp-1',
};

const ASYNC_PARAMS = { params: Promise.resolve({ playlistId: 'playlist-1' }) };

function makePostRequest() {
  return new NextRequest(
    new URL('https://test.swapify.app/api/playlists/playlist-1/liked-playlist'),
    { method: 'POST' }
  );
}

function makeDeleteRequest() {
  return new NextRequest(
    new URL('https://test.swapify.app/api/playlists/playlist-1/liked-playlist'),
    { method: 'DELETE' }
  );
}

// ─── Setup ──────────────────────────────────────────────────────────────────

beforeEach(() => {
  vi.clearAllMocks();
});

// ─── POST tests ─────────────────────────────────────────────────────────────

describe('POST /api/playlists/[playlistId]/liked-playlist', () => {
  it('returns 403 when user is not a member', async () => {
    const { requireAuth } = await import('@/lib/auth');
    vi.mocked(requireAuth).mockResolvedValue(MOCK_USER as any);

    const { db } = await import('@/db');
    vi.mocked(db.query.playlistMembers.findFirst).mockResolvedValue(undefined);

    const { POST } = await import('../route');
    const response = await POST(makePostRequest(), ASYNC_PARAMS);

    expect(response!.status).toBe(403);
    const data = await response!.json();
    expect(data.error).toBe('Not a member');
  });

  it('returns 404 when playlist not found', async () => {
    const { requireAuth } = await import('@/lib/auth');
    vi.mocked(requireAuth).mockResolvedValue(MOCK_USER as any);

    const { db } = await import('@/db');
    vi.mocked(db.query.playlistMembers.findFirst).mockResolvedValue({
      ...MOCK_MEMBERSHIP,
    } as any);
    vi.mocked(db.query.playlists.findFirst).mockResolvedValue(undefined);

    const { POST } = await import('../route');
    const response = await POST(makePostRequest(), ASYNC_PARAMS);

    expect(response!.status).toBe(404);
    const data = await response!.json();
    expect(data.error).toBe('Playlist not found');
  });

  it('returns existing liked playlist if it still exists on Spotify', async () => {
    const { requireAuth } = await import('@/lib/auth');
    vi.mocked(requireAuth).mockResolvedValue(MOCK_USER as any);

    const { db } = await import('@/db');
    vi.mocked(db.query.playlistMembers.findFirst).mockResolvedValue({
      ...MOCK_MEMBERSHIP,
      likedPlaylistId: 'existing-liked-sp-id',
    } as any);
    vi.mocked(db.query.playlists.findFirst).mockResolvedValue(MOCK_PLAYLIST as any);

    const { getPlaylistDetails } = await import('@/lib/spotify');
    vi.mocked(getPlaylistDetails).mockResolvedValue({ id: 'existing-liked-sp-id' } as any);

    const { POST } = await import('../route');
    const response = await POST(makePostRequest(), ASYNC_PARAMS);

    expect(response!.status).toBe(200);
    const data = await response!.json();
    expect(data.spotifyPlaylistId).toBe('existing-liked-sp-id');
    expect(data.spotifyPlaylistUrl).toBe('https://open.spotify.com/playlist/existing-liked-sp-id');
    // Should not have called createPlaylist
    const { createPlaylist } = await import('@/lib/spotify');
    expect(createPlaylist).not.toHaveBeenCalled();
  });

  it('creates new liked playlist when no existing one', async () => {
    const { requireAuth } = await import('@/lib/auth');
    vi.mocked(requireAuth).mockResolvedValue(MOCK_USER as any);

    const { db } = await import('@/db');
    vi.mocked(db.query.playlistMembers.findFirst).mockResolvedValue({
      ...MOCK_MEMBERSHIP,
      likedPlaylistId: null,
    } as any);
    vi.mocked(db.query.playlists.findFirst).mockResolvedValue(MOCK_PLAYLIST as any);
    vi.mocked(db.query.trackReactions.findMany).mockResolvedValue([]);

    const mockUpdate = vi.fn(() => ({ set: vi.fn(() => ({ where: vi.fn() })) }));
    vi.mocked(db.update).mockImplementation(mockUpdate as any);

    const { createPlaylist } = await import('@/lib/spotify');
    vi.mocked(createPlaylist).mockResolvedValue({ id: 'new-liked-sp-id' } as any);

    const { POST } = await import('../route');
    const response = await POST(makePostRequest(), ASYNC_PARAMS);

    expect(response!.status).toBe(200);
    const data = await response!.json();
    expect(data.spotifyPlaylistId).toBe('new-liked-sp-id');
    expect(data.spotifyPlaylistUrl).toBe('https://open.spotify.com/playlist/new-liked-sp-id');

    expect(createPlaylist).toHaveBeenCalledWith(
      'user-1',
      'circle-1',
      'Test Playlist Likes',
      'Tracks I liked from Test Playlist on Swapify',
      { collaborative: false }
    );
  });

  it('populates liked playlist with thumbs_up tracks', async () => {
    const { requireAuth } = await import('@/lib/auth');
    vi.mocked(requireAuth).mockResolvedValue(MOCK_USER as any);

    const { db } = await import('@/db');
    vi.mocked(db.query.playlistMembers.findFirst).mockResolvedValue({
      ...MOCK_MEMBERSHIP,
      likedPlaylistId: null,
    } as any);
    vi.mocked(db.query.playlists.findFirst).mockResolvedValue(MOCK_PLAYLIST as any);

    // Liked reactions
    vi.mocked(db.query.trackReactions.findMany).mockResolvedValue([
      {
        spotifyTrackId: 'track-a',
        playlistId: 'playlist-1',
        userId: 'user-1',
        reaction: 'thumbs_up',
      },
      {
        spotifyTrackId: 'track-b',
        playlistId: 'playlist-1',
        userId: 'user-1',
        reaction: 'thumbs_up',
      },
    ] as any);

    // Playlist tracks
    vi.mocked(db.query.playlistTracks.findMany).mockResolvedValue([
      {
        spotifyTrackId: 'track-a',
        spotifyTrackUri: 'spotify:track:track-a',
        playlistId: 'playlist-1',
      },
      {
        spotifyTrackId: 'track-b',
        spotifyTrackUri: 'spotify:track:track-b',
        playlistId: 'playlist-1',
      },
      {
        spotifyTrackId: 'track-c',
        spotifyTrackUri: 'spotify:track:track-c',
        playlistId: 'playlist-1',
      },
    ] as any);

    const mockUpdate = vi.fn(() => ({ set: vi.fn(() => ({ where: vi.fn() })) }));
    vi.mocked(db.update).mockImplementation(mockUpdate as any);

    const { createPlaylist, addItemsToPlaylist } = await import('@/lib/spotify');
    vi.mocked(createPlaylist).mockResolvedValue({ id: 'new-liked-sp-id' } as any);
    vi.mocked(addItemsToPlaylist).mockResolvedValue(undefined as any);

    const { POST } = await import('../route');
    const response = await POST(makePostRequest(), ASYNC_PARAMS);

    expect(response!.status).toBe(200);
    expect(addItemsToPlaylist).toHaveBeenCalledWith('user-1', 'circle-1', 'new-liked-sp-id', [
      'spotify:track:track-a',
      'spotify:track:track-b',
    ]);
  });

  it('returns 429 when createPlaylist throws SpotifyRateLimitError', async () => {
    const { requireAuth } = await import('@/lib/auth');
    vi.mocked(requireAuth).mockResolvedValue(MOCK_USER as any);

    const { db } = await import('@/db');
    vi.mocked(db.query.playlistMembers.findFirst).mockResolvedValue({
      ...MOCK_MEMBERSHIP,
      likedPlaylistId: null,
    } as any);
    vi.mocked(db.query.playlists.findFirst).mockResolvedValue(MOCK_PLAYLIST as any);

    const { createPlaylist, SpotifyRateLimitError } = await import('@/lib/spotify');
    vi.mocked(createPlaylist).mockRejectedValue(new SpotifyRateLimitError('/test', 30));

    const { POST } = await import('../route');
    const response = await POST(makePostRequest(), ASYNC_PARAMS);

    expect(response!.status).toBe(429);
    const data = await response!.json();
    expect(data.rateLimited).toBe(true);
    expect(data.error).toContain('Spotify is a bit busy');
  });

  it('returns 503 when createPlaylist throws AppInvalidError', async () => {
    const { requireAuth } = await import('@/lib/auth');
    vi.mocked(requireAuth).mockResolvedValue(MOCK_USER as any);

    const { db } = await import('@/db');
    vi.mocked(db.query.playlistMembers.findFirst).mockResolvedValue({
      ...MOCK_MEMBERSHIP,
      likedPlaylistId: null,
    } as any);
    vi.mocked(db.query.playlists.findFirst).mockResolvedValue(MOCK_PLAYLIST as any);

    const { createPlaylist, AppInvalidError } = await import('@/lib/spotify');
    vi.mocked(createPlaylist).mockRejectedValue(
      new AppInvalidError('circle-1', 'client-1', 'app invalid')
    );

    const { POST } = await import('../route');
    const response = await POST(makePostRequest(), ASYNC_PARAMS);

    expect(response!.status).toBe(503);
    const data = await response!.json();
    expect(data.appInvalid).toBe(true);
    expect(data.error).toContain("circle's Spotify app");
  });

  it('returns 401 when createPlaylist throws TokenInvalidError', async () => {
    const { requireAuth } = await import('@/lib/auth');
    vi.mocked(requireAuth).mockResolvedValue(MOCK_USER as any);

    const { db } = await import('@/db');
    vi.mocked(db.query.playlistMembers.findFirst).mockResolvedValue({
      ...MOCK_MEMBERSHIP,
      likedPlaylistId: null,
    } as any);
    vi.mocked(db.query.playlists.findFirst).mockResolvedValue(MOCK_PLAYLIST as any);

    const { createPlaylist, TokenInvalidError } = await import('@/lib/spotify');
    vi.mocked(createPlaylist).mockRejectedValue(
      new TokenInvalidError('user-1', 'circle-1', 'token expired')
    );

    const { POST } = await import('../route');
    const response = await POST(makePostRequest(), ASYNC_PARAMS);

    expect(response!.status).toBe(401);
    const data = await response!.json();
    expect(data.needsReauth).toBe(true);
    expect(data.error).toContain('Spotify session has expired');
  });

  it('recreates liked playlist when existing one was deleted on Spotify', async () => {
    const { requireAuth } = await import('@/lib/auth');
    vi.mocked(requireAuth).mockResolvedValue(MOCK_USER as any);

    const { db } = await import('@/db');
    vi.mocked(db.query.playlistMembers.findFirst).mockResolvedValue({
      ...MOCK_MEMBERSHIP,
      likedPlaylistId: 'deleted-sp-id',
    } as any);
    vi.mocked(db.query.playlists.findFirst).mockResolvedValue(MOCK_PLAYLIST as any);
    vi.mocked(db.query.trackReactions.findMany).mockResolvedValue([]);

    const mockUpdate = vi.fn(() => ({ set: vi.fn(() => ({ where: vi.fn() })) }));
    vi.mocked(db.update).mockImplementation(mockUpdate as any);

    const { getPlaylistDetails, createPlaylist } = await import('@/lib/spotify');
    // getPlaylistDetails throws because the playlist was deleted on Spotify
    vi.mocked(getPlaylistDetails).mockRejectedValue(new Error('Not found'));
    vi.mocked(createPlaylist).mockResolvedValue({ id: 'recreated-sp-id' } as any);

    const { POST } = await import('../route');
    const response = await POST(makePostRequest(), ASYNC_PARAMS);

    expect(response!.status).toBe(200);
    const data = await response!.json();
    expect(data.spotifyPlaylistId).toBe('recreated-sp-id');
    expect(data.spotifyPlaylistUrl).toBe('https://open.spotify.com/playlist/recreated-sp-id');

    // Should have tried to get details of the old playlist
    expect(getPlaylistDetails).toHaveBeenCalledWith('user-1', 'circle-1', 'deleted-sp-id');
    // Should have created a new playlist
    expect(createPlaylist).toHaveBeenCalledWith(
      'user-1',
      'circle-1',
      'Test Playlist Likes',
      'Tracks I liked from Test Playlist on Swapify',
      { collaborative: false }
    );
    // db.update should have been called (once to clear old ID, once to set new ID)
    expect(db.update).toHaveBeenCalled();
  });
});

// ─── DELETE tests ───────────────────────────────────────────────────────────

describe('DELETE /api/playlists/[playlistId]/liked-playlist', () => {
  it('returns 403 when not a member', async () => {
    const { requireAuth } = await import('@/lib/auth');
    vi.mocked(requireAuth).mockResolvedValue(MOCK_USER as any);

    const { db } = await import('@/db');
    vi.mocked(db.query.playlistMembers.findFirst).mockResolvedValue(undefined);

    const { DELETE } = await import('../route');
    const response = await DELETE(makeDeleteRequest(), ASYNC_PARAMS);

    expect(response!.status).toBe(403);
    const data = await response!.json();
    expect(data.error).toBe('Not a member');
  });

  it('successfully clears liked playlist ID', async () => {
    const { requireAuth } = await import('@/lib/auth');
    vi.mocked(requireAuth).mockResolvedValue(MOCK_USER as any);

    const { db } = await import('@/db');
    vi.mocked(db.query.playlistMembers.findFirst).mockResolvedValue({
      ...MOCK_MEMBERSHIP,
      likedPlaylistId: 'some-liked-sp-id',
    } as any);

    const mockWhere = vi.fn();
    const mockSet = vi.fn(() => ({ where: mockWhere }));
    const mockUpdate = vi.fn(() => ({ set: mockSet }));
    vi.mocked(db.update).mockImplementation(mockUpdate as any);

    const { DELETE } = await import('../route');
    const response = await DELETE(makeDeleteRequest(), ASYNC_PARAMS);

    expect(response!.status).toBe(200);
    const data = await response!.json();
    expect(data.success).toBe(true);

    // Verify db.update was called to clear likedPlaylistId
    expect(db.update).toHaveBeenCalled();
    expect(mockSet).toHaveBeenCalledWith({ likedPlaylistId: null });
  });
});
