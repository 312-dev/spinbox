import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

// ─── Mocks (hoisted before any imports of mocked modules) ────────────────────

vi.mock('@/lib/auth', () => ({
  requireAuth: vi.fn(),
}));

const mockFindFirstMembers = vi.fn();
const mockFindFirstPlaylists = vi.fn();
const mockSetFn = vi.fn();
const mockWhereFn = vi.fn();
const mockUpdateFn = vi.fn((_table?: unknown) => ({ set: mockSetFn }));
const mockDeleteWhereFn = vi.fn();
const mockDeleteFn = vi.fn((_table?: unknown) => ({ where: mockDeleteWhereFn }));

vi.mock('@/db', () => ({
  db: {
    query: {
      playlistMembers: { findFirst: (...args: unknown[]) => mockFindFirstMembers(...args) },
      playlists: { findFirst: (...args: unknown[]) => mockFindFirstPlaylists(...args) },
    },
    update: (...args: unknown[]) => mockUpdateFn(args[0]),
    delete: (...args: unknown[]) => mockDeleteFn(args[0]),
  },
}));

vi.mock('@/db/schema', () => ({
  playlists: { id: 'playlists.id', $inferInsert: {} },
  playlistMembers: { playlistId: 'playlistMembers.playlistId', userId: 'playlistMembers.userId' },
}));

vi.mock('drizzle-orm', () => ({
  eq: vi.fn((a: unknown, b: unknown) => ({ type: 'eq', field: a, value: b })),
  and: vi.fn((...args: unknown[]) => ({ type: 'and', conditions: args })),
}));

vi.mock('@/lib/spotify', () => ({
  updatePlaylistDetails: vi.fn().mockResolvedValue(undefined),
  uploadPlaylistImage: vi.fn().mockResolvedValue(undefined),
  getPlaylistDetails: vi
    .fn()
    .mockResolvedValue({ imageUrl: 'https://cdn.spotify.com/new-image.jpg' }),
  TokenInvalidError: class TokenInvalidError extends Error {
    userId: string;
    circleId: string;
    constructor(userId: string, circleId: string, message?: string) {
      super(message ?? 'Token invalid');
      this.name = 'TokenInvalidError';
      this.userId = userId;
      this.circleId = circleId;
    }
  },
  AppInvalidError: class AppInvalidError extends Error {
    circleId: string;
    constructor(circleId: string, message?: string) {
      super(message ?? 'App invalid');
      this.name = 'AppInvalidError';
      this.circleId = circleId;
    }
  },
  SpotifyRateLimitError: class SpotifyRateLimitError extends Error {
    path: string;
    retryAfterSeconds: number;
    constructor(path: string, retryAfterSeconds: number) {
      super(`Spotify rate limit on ${path} — retry after ${retryAfterSeconds}s`);
      this.name = 'SpotifyRateLimitError';
      this.path = path;
      this.retryAfterSeconds = retryAfterSeconds;
    }
  },
}));

vi.mock('@/lib/spotify-errors', () => ({
  handleSpotifyError: vi.fn(),
}));

vi.mock('@/lib/utils', () => ({
  VALID_REMOVAL_DELAYS: ['immediate', '1h', '12h', '24h', '3d', '1w', '1m'],
  SORT_MODES: ['order_added', 'energy_desc', 'energy_asc', 'round_robin'],
}));

vi.mock('@/lib/vibe-name', () => ({
  buildSpotifyDescription: vi.fn((desc: string, vibe: string) => {
    if (!vibe) return desc || '';
    return `${desc || ''}\n\n🎵 vibe: ${vibe}`;
  }),
}));

vi.mock('@/lib/playlist-sort', () => ({
  sortPlaylistTracks: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/logger', () => ({
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

// ─── Imports (after vi.mock declarations) ────────────────────────────────────

import { requireAuth } from '@/lib/auth';
import {
  updatePlaylistDetails,
  TokenInvalidError,
  AppInvalidError,
  SpotifyRateLimitError,
} from '@/lib/spotify';
import { handleSpotifyError } from '@/lib/spotify-errors';
import { buildSpotifyDescription } from '@/lib/vibe-name';
import { GET, PATCH, DELETE } from '../route';

// ─── Test Fixtures ───────────────────────────────────────────────────────────

const TEST_USER = {
  id: 'user-1',
  spotifyId: 'spotify-user-1',
  displayName: 'Test User',
  avatarUrl: null,
};

const OTHER_USER = {
  id: 'user-2',
  spotifyId: 'spotify-user-2',
  displayName: 'Other User',
  avatarUrl: 'https://img.example.com/avatar2.jpg',
};

const TEST_PLAYLIST = {
  id: 'playlist-1',
  name: 'Test Swaplist',
  description: 'A cool playlist',
  spotifyPlaylistId: 'sp-playlist-1',
  ownerId: 'user-1',
  circleId: 'circle-1',
  inviteCode: 'inv-123',
  imageUrl: 'https://img.example.com/cover.jpg',
  maxTracksPerUser: 10,
  maxTrackAgeDays: 7,
  removalDelay: 'immediate',
  sortMode: 'order_added',
  vibeName: 'mellow indie evening',
  autoReactionsEnabled: true,
  owner: TEST_USER,
  members: [
    {
      user: TEST_USER,
      joinedAt: new Date('2025-01-01'),
    },
    {
      user: OTHER_USER,
      joinedAt: new Date('2025-01-02'),
    },
  ],
};

function makeParams(playlistId = 'playlist-1') {
  return { params: Promise.resolve({ playlistId }) };
}

function makePatchRequest(body: Record<string, unknown>) {
  return new NextRequest('https://test.swapify.app/api/playlists/playlist-1', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

// ─── Setup ───────────────────────────────────────────────────────────────────

beforeEach(() => {
  vi.clearAllMocks();
  mockSetFn.mockReturnValue({ where: mockWhereFn });

  // Default: auth returns test user
  vi.mocked(requireAuth).mockResolvedValue(TEST_USER as any);

  // Configure handleSpotifyError to work with test error classes
  vi.mocked(handleSpotifyError).mockImplementation((err: unknown) => {
    if (err instanceof SpotifyRateLimitError) {
      return NextResponse.json(
        {
          error: 'Spotify is a bit busy right now. Please try again in a minute.',
          rateLimited: true,
        },
        { status: 429 }
      );
    }
    if (err instanceof AppInvalidError) {
      return NextResponse.json(
        { error: "This circle's Spotify app is no longer responding.", appInvalid: true },
        { status: 503 }
      );
    }
    if (err instanceof TokenInvalidError) {
      return NextResponse.json(
        { error: 'Your Spotify session has expired. Please reconnect.', needsReauth: true },
        { status: 401 }
      );
    }
    return null;
  });
});

// ─── GET Tests ───────────────────────────────────────────────────────────────

describe('GET /api/playlists/[playlistId]', () => {
  it('returns 403 when user is not a member', async () => {
    mockFindFirstMembers.mockResolvedValue(null);

    const request = new NextRequest('https://test.swapify.app/api/playlists/playlist-1');
    const response = await GET(request, makeParams());

    expect(response.status).toBe(403);
    const data = await response.json();
    expect(data.error).toBe('Not a member');
  });

  it('returns 404 when playlist not found', async () => {
    mockFindFirstMembers.mockResolvedValue({
      id: 'pm-1',
      playlistId: 'playlist-1',
      userId: 'user-1',
    });
    mockFindFirstPlaylists.mockResolvedValue(null);

    const request = new NextRequest('https://test.swapify.app/api/playlists/playlist-1');
    const response = await GET(request, makeParams());

    expect(response.status).toBe(404);
    const data = await response.json();
    expect(data.error).toBe('Playlist not found');
  });

  it('returns playlist with members and isOwner=true for owner', async () => {
    mockFindFirstMembers.mockResolvedValue({
      id: 'pm-1',
      playlistId: 'playlist-1',
      userId: 'user-1',
    });
    mockFindFirstPlaylists.mockResolvedValue({ ...TEST_PLAYLIST });

    const request = new NextRequest('https://test.swapify.app/api/playlists/playlist-1');
    const response = await GET(request, makeParams());

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.isOwner).toBe(true);
    expect(data.name).toBe('Test Swaplist');
    expect(data.members).toHaveLength(2);
    expect(data.members[0]).toEqual({
      id: 'user-1',
      displayName: 'Test User',
      avatarUrl: null,
      joinedAt: '2025-01-01T00:00:00.000Z',
    });
    expect(data.members[1]).toEqual({
      id: 'user-2',
      displayName: 'Other User',
      avatarUrl: 'https://img.example.com/avatar2.jpg',
      joinedAt: '2025-01-02T00:00:00.000Z',
    });
  });

  it('returns playlist with isOwner=false for non-owner', async () => {
    vi.mocked(requireAuth).mockResolvedValue(OTHER_USER as any);

    mockFindFirstMembers.mockResolvedValue({
      id: 'pm-2',
      playlistId: 'playlist-1',
      userId: 'user-2',
    });
    mockFindFirstPlaylists.mockResolvedValue({ ...TEST_PLAYLIST });

    const request = new NextRequest('https://test.swapify.app/api/playlists/playlist-1');
    const response = await GET(request, makeParams());

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.isOwner).toBe(false);
    expect(data.name).toBe('Test Swaplist');
  });
});

// ─── PATCH Tests ─────────────────────────────────────────────────────────────

describe('PATCH /api/playlists/[playlistId]', () => {
  it('returns 404 when playlist not found', async () => {
    mockFindFirstPlaylists.mockResolvedValue(null);

    const request = makePatchRequest({ name: 'New Name' });
    const response = (await PATCH(request, makeParams()))!;

    expect(response.status).toBe(404);
    const data = await response.json();
    expect(data.error).toBe('Playlist not found');
  });

  it('returns 403 when not the owner', async () => {
    vi.mocked(requireAuth).mockResolvedValue(OTHER_USER as any);
    mockFindFirstPlaylists.mockResolvedValue({ ...TEST_PLAYLIST });

    const request = makePatchRequest({ name: 'New Name' });
    const response = (await PATCH(request, makeParams()))!;

    expect(response.status).toBe(403);
    const data = await response.json();
    expect(data.error).toBe('Not the owner');
  });

  it('returns 400 for invalid maxTracksPerUser (too high)', async () => {
    mockFindFirstPlaylists.mockResolvedValue({ ...TEST_PLAYLIST });

    const request = makePatchRequest({ maxTracksPerUser: '100' });
    const response = (await PATCH(request, makeParams()))!;

    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toBe('Max tracks must be between 1 and 50');
  });

  it('returns 400 for invalid maxTracksPerUser (zero)', async () => {
    mockFindFirstPlaylists.mockResolvedValue({ ...TEST_PLAYLIST });

    const request = makePatchRequest({ maxTracksPerUser: '0' });
    const response = (await PATCH(request, makeParams()))!;

    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toBe('Max tracks must be between 1 and 50');
  });

  it('returns 400 for invalid maxTrackAgeDays', async () => {
    mockFindFirstPlaylists.mockResolvedValue({ ...TEST_PLAYLIST });

    const request = makePatchRequest({ maxTrackAgeDays: '500' });
    const response = (await PATCH(request, makeParams()))!;

    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toBe('Max track age must be 0-365 days');
  });

  it('returns 400 for invalid removalDelay', async () => {
    mockFindFirstPlaylists.mockResolvedValue({ ...TEST_PLAYLIST });

    const request = makePatchRequest({ removalDelay: 'invalid_delay' });
    const response = (await PATCH(request, makeParams()))!;

    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toBe('Invalid removal delay');
  });

  it('returns 400 for invalid sortMode', async () => {
    mockFindFirstPlaylists.mockResolvedValue({ ...TEST_PLAYLIST });

    const request = makePatchRequest({ sortMode: 'invalid_sort' });
    const response = (await PATCH(request, makeParams()))!;

    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toBe('Invalid sort mode');
  });

  it('returns 400 for non-boolean autoReactionsEnabled', async () => {
    mockFindFirstPlaylists.mockResolvedValue({ ...TEST_PLAYLIST });

    const request = makePatchRequest({ autoReactionsEnabled: 'yes' });
    const response = (await PATCH(request, makeParams()))!;

    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toBe('autoReactionsEnabled must be a boolean');
  });

  it('returns 429 when Spotify rate limited', async () => {
    mockFindFirstPlaylists.mockResolvedValue({ ...TEST_PLAYLIST });
    vi.mocked(updatePlaylistDetails).mockRejectedValue(
      new SpotifyRateLimitError('/v1/playlists', 60)
    );

    const request = makePatchRequest({ name: 'New Name' });
    const response = (await PATCH(request, makeParams()))!;

    expect(response.status).toBe(429);
    const data = await response.json();
    expect(data.rateLimited).toBe(true);
    expect(data.error).toContain('Spotify is a bit busy');
  });

  it('returns 401 when Spotify token is invalid', async () => {
    mockFindFirstPlaylists.mockResolvedValue({ ...TEST_PLAYLIST });
    vi.mocked(updatePlaylistDetails).mockRejectedValue(
      new TokenInvalidError('user-1', 'circle-1', 'Token expired')
    );

    const request = makePatchRequest({ name: 'New Name' });
    const response = (await PATCH(request, makeParams()))!;

    expect(response.status).toBe(401);
    const data = await response.json();
    expect(data.needsReauth).toBe(true);
  });

  it('returns 503 when Spotify app is invalid', async () => {
    mockFindFirstPlaylists.mockResolvedValue({ ...TEST_PLAYLIST });
    vi.mocked(updatePlaylistDetails).mockRejectedValue(
      new AppInvalidError('circle-1', 'client-123', 'App no longer valid')
    );

    const request = makePatchRequest({ name: 'New Name' });
    const response = (await PATCH(request, makeParams()))!;

    expect(response.status).toBe(503);
    const data = await response.json();
    expect(data.appInvalid).toBe(true);
  });

  it('returns 502 when Spotify throws generic error', async () => {
    mockFindFirstPlaylists.mockResolvedValue({ ...TEST_PLAYLIST });
    vi.mocked(updatePlaylistDetails).mockRejectedValue(
      new Error('Something went wrong with Spotify')
    );

    const request = makePatchRequest({ name: 'New Name' });
    const response = (await PATCH(request, makeParams()))!;

    expect(response.status).toBe(502);
    const data = await response.json();
    expect(data.error).toBe('Something went wrong with Spotify');
  });

  it('successfully updates name and calls Spotify', async () => {
    const updatedPlaylist = {
      ...TEST_PLAYLIST,
      name: 'Updated Swaplist',
    };
    // First call returns original playlist (ownership check)
    // Second call returns updated playlist (final fetch)
    mockFindFirstPlaylists
      .mockResolvedValueOnce({ ...TEST_PLAYLIST })
      .mockResolvedValueOnce(updatedPlaylist);

    vi.mocked(updatePlaylistDetails).mockResolvedValue(undefined);

    const request = makePatchRequest({ name: 'Updated Swaplist' });
    const response = (await PATCH(request, makeParams()))!;

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.name).toBe('Updated Swaplist');

    // Verify Spotify was called with correct args
    expect(updatePlaylistDetails).toHaveBeenCalledWith('user-1', 'circle-1', 'sp-playlist-1', {
      name: 'Updated Swaplist',
    });

    // Verify DB update was called
    expect(mockUpdateFn).toHaveBeenCalled();
    expect(mockSetFn).toHaveBeenCalledWith(expect.objectContaining({ name: 'Updated Swaplist' }));
  });

  it('handles null maxTracksPerUser (resets to null)', async () => {
    const updatedPlaylist = {
      ...TEST_PLAYLIST,
      maxTracksPerUser: null,
    };
    mockFindFirstPlaylists
      .mockResolvedValueOnce({ ...TEST_PLAYLIST })
      .mockResolvedValueOnce(updatedPlaylist);

    const request = makePatchRequest({ maxTracksPerUser: null });
    const response = (await PATCH(request, makeParams()))!;

    expect(response.status).toBe(200);

    // Verify DB update was called with null maxTracksPerUser
    expect(mockUpdateFn).toHaveBeenCalled();
    expect(mockSetFn).toHaveBeenCalledWith(expect.objectContaining({ maxTracksPerUser: null }));
  });

  it('updates description and calls buildSpotifyDescription with vibe name', async () => {
    mockFindFirstPlaylists
      .mockResolvedValueOnce({ ...TEST_PLAYLIST })
      .mockResolvedValueOnce({ ...TEST_PLAYLIST, description: 'New description' });

    vi.mocked(updatePlaylistDetails).mockResolvedValue(undefined);

    const request = makePatchRequest({ description: 'New description' });
    const response = (await PATCH(request, makeParams()))!;

    expect(response.status).toBe(200);

    // buildSpotifyDescription should be called with the description and the playlist's vibeName
    expect(buildSpotifyDescription).toHaveBeenCalledWith('New description', 'mellow indie evening');

    // Spotify should be updated with the composed description
    expect(updatePlaylistDetails).toHaveBeenCalledWith(
      'user-1',
      'circle-1',
      'sp-playlist-1',
      expect.objectContaining({ description: expect.any(String) })
    );
  });

  it('does not call Spotify when only DB-only fields change', async () => {
    mockFindFirstPlaylists
      .mockResolvedValueOnce({ ...TEST_PLAYLIST })
      .mockResolvedValueOnce({ ...TEST_PLAYLIST, maxTrackAgeDays: 14 });

    const request = makePatchRequest({ maxTrackAgeDays: '14' });
    const response = (await PATCH(request, makeParams()))!;

    expect(response.status).toBe(200);

    // Spotify should NOT be called for DB-only fields
    expect(updatePlaylistDetails).not.toHaveBeenCalled();

    // DB update should still be called
    expect(mockUpdateFn).toHaveBeenCalled();
    expect(mockSetFn).toHaveBeenCalledWith(expect.objectContaining({ maxTrackAgeDays: 14 }));
  });
});

// ─── DELETE Tests ────────────────────────────────────────────────────────────

describe('DELETE /api/playlists/[playlistId]', () => {
  it('returns 404 when not found', async () => {
    mockFindFirstPlaylists.mockResolvedValue(null);

    const request = new NextRequest('https://test.swapify.app/api/playlists/playlist-1', {
      method: 'DELETE',
    });
    const response = (await DELETE(request, makeParams()))!;

    expect(response.status).toBe(404);
    const data = await response.json();
    expect(data.error).toBe('Playlist not found');
  });

  it('returns 403 when not owner', async () => {
    vi.mocked(requireAuth).mockResolvedValue(OTHER_USER as any);
    mockFindFirstPlaylists.mockResolvedValue({ ...TEST_PLAYLIST });

    const request = new NextRequest('https://test.swapify.app/api/playlists/playlist-1', {
      method: 'DELETE',
    });
    const response = (await DELETE(request, makeParams()))!;

    expect(response.status).toBe(403);
    const data = await response.json();
    expect(data.error).toBe('Not the owner');
  });

  it('successfully deletes playlist', async () => {
    mockFindFirstPlaylists.mockResolvedValue({ ...TEST_PLAYLIST });

    const request = new NextRequest('https://test.swapify.app/api/playlists/playlist-1', {
      method: 'DELETE',
    });
    const response = (await DELETE(request, makeParams()))!;

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.success).toBe(true);

    // Verify db.delete was called
    expect(mockDeleteFn).toHaveBeenCalled();
    expect(mockDeleteWhereFn).toHaveBeenCalled();
  });
});
