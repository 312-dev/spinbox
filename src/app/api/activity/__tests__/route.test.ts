import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// ─── Mocks ──────────────────────────────────────────────────────────────────

vi.mock('@/lib/auth', () => ({
  requireAuth: vi.fn(),
}));

vi.mock('@/db', () => ({
  db: {
    query: {
      playlistMembers: { findMany: vi.fn() },
      playlistTracks: { findMany: vi.fn() },
      trackReactions: { findMany: vi.fn() },
      playlists: { findMany: vi.fn() },
      circles: { findMany: vi.fn() },
      circleMembers: { findMany: vi.fn() },
    },
    select: vi.fn(() => ({
      from: vi.fn(() => ({
        where: vi.fn(() => ({
          groupBy: vi.fn().mockResolvedValue([]),
        })),
      })),
    })),
  },
}));

vi.mock('@/db/schema', () => ({
  playlistMembers: {},
  playlistTracks: {},
  trackReactions: {},
  playlists: {},
  circles: {},
  circleMembers: {},
}));

vi.mock('drizzle-orm', () => ({
  eq: vi.fn(),
  desc: vi.fn(),
  inArray: vi.fn(),
  and: vi.fn(),
  ne: vi.fn(),
  isNull: vi.fn(),
  isNotNull: vi.fn(),
  gte: vi.fn(),
}));

// ─── Imports ────────────────────────────────────────────────────────────────

import { GET } from '@/app/api/activity/route';
import { requireAuth } from '@/lib/auth';
import { db } from '@/db';

// ─── Test Data ──────────────────────────────────────────────────────────────

const mockUser = {
  id: 'user-1',
  displayName: 'Test User',
  avatarUrl: null,
};

const now = new Date();
const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);
const threeHoursAgo = new Date(now.getTime() - 3 * 60 * 60 * 1000);

function createRequest(params: Record<string, string> = {}) {
  const url = new URL('https://test.swapify.app/api/activity');
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }
  return new NextRequest(url);
}

/**
 * Sets up the default mock returns so that the parallel queries in the route
 * resolve without errors. Each query mock can be overridden individually
 * before calling GET.
 *
 * The route issues two initial Promise.all queries:
 *   1. db.query.playlistMembers.findMany (memberships)
 *   2. db.query.circleMembers.findMany (circle memberships)
 *
 * Then a second Promise.all with 7 queries, using the playlistTracks,
 * trackReactions, playlistMembers, playlists, circleMembers, and circles
 * query namespaces.
 *
 * Because `playlistMembers.findMany` and `circleMembers.findMany` are called
 * in BOTH phases (memberships lookup + event queries), we use
 * `mockResolvedValueOnce` for the first call and `mockResolvedValue` for
 * subsequent calls.
 */
function setupDefaultMocks(options?: { memberships?: unknown[]; circleMemberships?: unknown[] }) {
  const memberships = options?.memberships ?? [];
  const circleMemberships = options?.circleMemberships ?? [];

  // Phase 1: membership lookups
  // playlistMembers.findMany is called once for memberships, then once more
  // for member_joined events inside the 7-query Promise.all.
  vi.mocked(db.query.playlistMembers.findMany)
    .mockResolvedValueOnce(memberships as any) // Phase 1: user's memberships
    .mockResolvedValue([] as any); // Phase 2: member_joined events

  vi.mocked(db.query.circleMembers.findMany)
    .mockResolvedValueOnce(circleMemberships as any) // Phase 1: user's circle memberships
    .mockResolvedValue([] as any); // Phase 2: circle_joined events

  // Phase 2: event queries (defaults to empty)
  // playlistTracks.findMany is called twice: track_added + track_removed
  vi.mocked(db.query.playlistTracks.findMany).mockResolvedValue([] as any);
  vi.mocked(db.query.trackReactions.findMany).mockResolvedValue([] as any);
  vi.mocked(db.query.playlists.findMany).mockResolvedValue([] as any);
  vi.mocked(db.query.circles.findMany).mockResolvedValue([] as any);
}

// ─── Tests ──────────────────────────────────────────────────────────────────

describe('GET /api/activity', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue(mockUser as any);
  });

  // ── 1. Auth ──────────────────────────────────────────────────────────────

  it('throws redirect when not authenticated', async () => {
    const redirectError = new Error('NEXT_REDIRECT');
    (redirectError as any).digest = 'NEXT_REDIRECT;replace;/login';
    vi.mocked(requireAuth).mockRejectedValue(redirectError);

    await expect(GET(createRequest())).rejects.toThrow('NEXT_REDIRECT');
  });

  // ── 2. Empty memberships ─────────────────────────────────────────────────

  it('returns empty events when user has no memberships', async () => {
    setupDefaultMocks({ memberships: [], circleMemberships: [] });

    const response = await GET(createRequest());

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.events).toEqual(expect.any(Array));
    // With no playlist memberships and no circle memberships, the only
    // possible events come from circles.findMany (circle_created by user).
    // We mocked that to return [], so events should be empty.
    expect(data.events).toHaveLength(0);
  });

  // ── 3. track_added events ────────────────────────────────────────────────

  it('returns track_added events from user playlists', async () => {
    setupDefaultMocks({
      memberships: [
        {
          playlistId: 'playlist-1',
          userId: 'user-1',
          playlist: { id: 'playlist-1', circleId: 'circle-1', name: 'Test Swaplist' },
        },
      ],
      circleMemberships: [{ circleId: 'circle-1', userId: 'user-1' }],
    });

    // Override playlistTracks.findMany for track_added (first call) and
    // track_removed (second call)
    vi.mocked(db.query.playlistTracks.findMany)
      .mockResolvedValueOnce([
        {
          id: 'pt-1',
          playlistId: 'playlist-1',
          spotifyTrackId: 'track-abc',
          trackName: 'Cool Song',
          artistName: 'Cool Artist',
          albumImageUrl: 'https://img.example.com/album.jpg',
          addedAt: oneHourAgo,
          removedAt: null,
          addedByUserId: 'user-2',
          addedBy: { displayName: 'Other User', avatarUrl: 'https://img.example.com/u2.jpg' },
          playlist: { id: 'playlist-1', name: 'Test Swaplist' },
        },
      ] as any)
      .mockResolvedValueOnce([] as any); // track_removed: empty

    const response = await GET(createRequest());

    expect(response.status).toBe(200);
    const data = await response.json();

    const trackAddedEvents = data.events.filter((e: { type: string }) => e.type === 'track_added');
    expect(trackAddedEvents).toHaveLength(1);

    const event = trackAddedEvents[0];
    expect(event.id).toBe('ta-pt-1');
    expect(event.type).toBe('track_added');
    expect(event.user.displayName).toBe('Other User');
    expect(event.data.trackName).toBe('Cool Song');
    expect(event.data.artistName).toBe('Cool Artist');
    expect(event.data.playlistName).toBe('Test Swaplist');
    expect(event.data.playlistId).toBe('playlist-1');
  });

  // ── 4. Reaction events with track lookup ─────────────────────────────────

  it('returns reaction events with track info lookup', async () => {
    setupDefaultMocks({
      memberships: [
        {
          playlistId: 'playlist-1',
          userId: 'user-1',
          playlist: { id: 'playlist-1', circleId: 'circle-1', name: 'Test Swaplist' },
        },
      ],
      circleMemberships: [{ circleId: 'circle-1', userId: 'user-1' }],
    });

    // trackReactions.findMany returns a reaction
    vi.mocked(db.query.trackReactions.findMany).mockResolvedValue([
      {
        id: 'rx-1',
        playlistId: 'playlist-1',
        spotifyTrackId: 'track-xyz',
        userId: 'user-2',
        reaction: 'fire',
        createdAt: twoHoursAgo,
        user: { displayName: 'Reactor User', avatarUrl: null },
        playlist: { id: 'playlist-1', name: 'Test Swaplist' },
      },
    ] as any);

    // Mock the db.select().from().where().groupBy() chain for track lookup
    const mockGroupBy = vi.fn().mockResolvedValue([
      {
        spotifyTrackId: 'track-xyz',
        trackName: 'Reacted Track',
        artistName: 'Some Artist',
        albumImageUrl: 'https://img.example.com/reacted.jpg',
      },
    ]);
    const mockWhere = vi.fn(() => ({ groupBy: mockGroupBy }));
    const mockFrom = vi.fn(() => ({ where: mockWhere }));
    vi.mocked(db.select).mockReturnValue({ from: mockFrom } as any);

    const response = await GET(createRequest());

    expect(response.status).toBe(200);
    const data = await response.json();

    const reactionEvents = data.events.filter((e: { type: string }) => e.type === 'reaction');
    expect(reactionEvents).toHaveLength(1);

    const event = reactionEvents[0];
    expect(event.id).toBe('rx-rx-1');
    expect(event.type).toBe('reaction');
    expect(event.user.displayName).toBe('Reactor User');
    expect(event.data.reaction).toBe('fire');
    expect(event.data.trackName).toBe('Reacted Track');
    expect(event.data.artistName).toBe('Some Artist');
    expect(event.data.albumImageUrl).toBe('https://img.example.com/reacted.jpg');
    expect(event.data.playlistName).toBe('Test Swaplist');
    expect(event.data.playlistId).toBe('playlist-1');
  });

  // ── 5. Filters by circleId ──────────────────────────────────────────────

  it('filters by circleId when provided as query param', async () => {
    // User belongs to two playlists in different circles
    setupDefaultMocks({
      memberships: [
        {
          playlistId: 'playlist-1',
          userId: 'user-1',
          playlist: { id: 'playlist-1', circleId: 'circle-1', name: 'Circle 1 List' },
        },
        {
          playlistId: 'playlist-2',
          userId: 'user-1',
          playlist: { id: 'playlist-2', circleId: 'circle-2', name: 'Circle 2 List' },
        },
      ],
      circleMemberships: [
        { circleId: 'circle-1', userId: 'user-1' },
        { circleId: 'circle-2', userId: 'user-1' },
      ],
    });

    // track_added events (first playlistTracks.findMany call)
    vi.mocked(db.query.playlistTracks.findMany)
      .mockResolvedValueOnce([
        {
          id: 'pt-c1',
          playlistId: 'playlist-1',
          spotifyTrackId: 'track-c1',
          trackName: 'Circle 1 Track',
          artistName: 'Artist C1',
          albumImageUrl: null,
          addedAt: oneHourAgo,
          removedAt: null,
          addedByUserId: 'user-2',
          addedBy: { displayName: 'Friend', avatarUrl: null },
          playlist: { id: 'playlist-1', name: 'Circle 1 List' },
        },
      ] as any)
      .mockResolvedValueOnce([] as any); // track_removed: empty

    // Request with circleId=circle-1 filter
    const response = await GET(createRequest({ circleId: 'circle-1' }));

    expect(response.status).toBe(200);
    const data = await response.json();

    // The route should only query for playlists in circle-1.
    // We verify indirectly: the membership filtering happens in the route
    // before the queries are issued. Since we return data for playlist-1
    // (which is in circle-1), the filter should pass it through.
    const trackEvents = data.events.filter((e: { type: string }) => e.type === 'track_added');
    expect(trackEvents).toHaveLength(1);
    expect(trackEvents[0].data.playlistName).toBe('Circle 1 List');

    // Verify that playlistMembers.findMany was called (phase 1 membership lookup)
    expect(db.query.playlistMembers.findMany).toHaveBeenCalled();
  });

  // ── 6. Limit and offset ─────────────────────────────────────────────────

  it('respects limit and offset query params', async () => {
    setupDefaultMocks({
      memberships: [
        {
          playlistId: 'playlist-1',
          userId: 'user-1',
          playlist: { id: 'playlist-1', circleId: 'circle-1', name: 'Test Swaplist' },
        },
      ],
      circleMemberships: [{ circleId: 'circle-1', userId: 'user-1' }],
    });

    // Return 5 track_added events with different timestamps
    const trackAddedData = Array.from({ length: 5 }, (_, i) => ({
      id: `pt-${i}`,
      playlistId: 'playlist-1',
      spotifyTrackId: `track-${i}`,
      trackName: `Song ${i}`,
      artistName: `Artist ${i}`,
      albumImageUrl: null,
      addedAt: new Date(now.getTime() - i * 60 * 60 * 1000), // each 1 hour apart
      removedAt: null,
      addedByUserId: 'user-2',
      addedBy: { displayName: 'Friend', avatarUrl: null },
      playlist: { id: 'playlist-1', name: 'Test Swaplist' },
    }));

    vi.mocked(db.query.playlistTracks.findMany)
      .mockResolvedValueOnce(trackAddedData as any) // track_added
      .mockResolvedValueOnce([] as any); // track_removed

    // Request with limit=2, offset=1
    const response = await GET(createRequest({ limit: '2', offset: '1' }));

    expect(response.status).toBe(200);
    const data = await response.json();

    // 5 events total, sorted by timestamp desc, offset=1 skip first, limit=2
    expect(data.events).toHaveLength(2);
    // After sorting desc by timestamp: Song 0 (newest), Song 1, Song 2, Song 3, Song 4
    // offset=1 skips Song 0, then limit=2 takes Song 1 and Song 2
    expect(data.events[0].data.trackName).toBe('Song 1');
    expect(data.events[1].data.trackName).toBe('Song 2');
  });

  // ── 7. Sorted by timestamp descending ────────────────────────────────────

  it('returns events sorted by timestamp descending', async () => {
    // Set up all mocks manually (not using setupDefaultMocks) so we can
    // control the exact call sequence for playlistMembers.findMany which
    // is invoked in both phase 1 (memberships) and phase 2 (member_joined).

    const memberships = [
      {
        playlistId: 'playlist-1',
        userId: 'user-1',
        playlist: { id: 'playlist-1', circleId: 'circle-1', name: 'Test Swaplist' },
      },
    ];

    // playlistMembers.findMany: call 1 = memberships, call 2 = member_joined events
    vi.mocked(db.query.playlistMembers.findMany)
      .mockResolvedValueOnce(memberships as any)
      .mockResolvedValueOnce([
        {
          id: 'mj-new',
          playlistId: 'playlist-1',
          userId: 'user-3',
          joinedAt: oneHourAgo,
          user: { displayName: 'New Member', avatarUrl: null },
          playlist: { id: 'playlist-1', name: 'Test Swaplist' },
        },
      ] as any);

    // circleMembers.findMany: call 1 = circle memberships, call 2 = circle_joined events
    vi.mocked(db.query.circleMembers.findMany)
      .mockResolvedValueOnce([{ circleId: 'circle-1', userId: 'user-1' }] as any)
      .mockResolvedValueOnce([] as any);

    // track_added (oldest) and track_removed (empty)
    vi.mocked(db.query.playlistTracks.findMany)
      .mockResolvedValueOnce([
        {
          id: 'pt-old',
          playlistId: 'playlist-1',
          spotifyTrackId: 'track-old',
          trackName: 'Old Track',
          artistName: 'Old Artist',
          albumImageUrl: null,
          addedAt: threeHoursAgo,
          removedAt: null,
          addedByUserId: 'user-2',
          addedBy: { displayName: 'Friend', avatarUrl: null },
          playlist: { id: 'playlist-1', name: 'Test Swaplist' },
        },
      ] as any)
      .mockResolvedValueOnce([] as any);

    // swaplist_created: empty
    vi.mocked(db.query.playlists.findMany).mockResolvedValue([] as any);
    // circle_created: empty
    vi.mocked(db.query.circles.findMany).mockResolvedValue([] as any);

    // reaction (middle)
    vi.mocked(db.query.trackReactions.findMany).mockResolvedValue([
      {
        id: 'rx-mid',
        playlistId: 'playlist-1',
        spotifyTrackId: 'track-mid',
        userId: 'user-2',
        reaction: 'heart',
        createdAt: twoHoursAgo,
        user: { displayName: 'Reactor', avatarUrl: null },
        playlist: { id: 'playlist-1', name: 'Test Swaplist' },
      },
    ] as any);

    // Mock the track lookup for reaction
    const mockGroupBy = vi.fn().mockResolvedValue([
      {
        spotifyTrackId: 'track-mid',
        trackName: 'Mid Track',
        artistName: 'Mid Artist',
        albumImageUrl: null,
      },
    ]);
    const mockWhere = vi.fn(() => ({ groupBy: mockGroupBy }));
    const mockFrom = vi.fn(() => ({ where: mockWhere }));
    vi.mocked(db.select).mockReturnValue({ from: mockFrom } as any);

    const response = await GET(createRequest());

    expect(response.status).toBe(200);
    const data = await response.json();

    // Should have 3 events: member_joined (1h ago), reaction (2h ago), track_added (3h ago)
    expect(data.events.length).toBeGreaterThanOrEqual(3);

    // Verify descending order: newest first
    const timestamps = data.events.map((e: { timestamp: string }) =>
      new Date(e.timestamp).getTime()
    );
    for (let i = 1; i < timestamps.length; i++) {
      expect(timestamps[i - 1]).toBeGreaterThanOrEqual(timestamps[i]);
    }

    // Verify the first event is the most recent (member_joined at oneHourAgo)
    expect(data.events[0].type).toBe('member_joined');
    expect(data.events[0].user.displayName).toBe('New Member');

    // Verify the last of the 3 main events is the oldest (track_added at threeHoursAgo)
    const trackAdded = data.events.find((e: { type: string }) => e.type === 'track_added');
    expect(trackAdded).toBeDefined();
    expect(trackAdded.data.trackName).toBe('Old Track');
  });
});
