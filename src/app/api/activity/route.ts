import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { db } from '@/db';
import {
  playlistMembers,
  playlistTracks,
  trackReactions,
  playlists,
  circles,
  circleMembers,
} from '@/db/schema';
import { eq, desc, inArray, and, ne, isNull, isNotNull, gte } from 'drizzle-orm';
import type { ActivityEvent } from '@/lib/activity-utils';

// ─── Helpers ────────────────────────────────────────────────────────────────

function parseQueryParams(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  return {
    limit: Math.min(parseInt(params.get('limit') ?? '20', 10) || 20, 50),
    circleId: params.get('circleId'),
    offset: Math.max(parseInt(params.get('offset') ?? '0', 10) || 0, 0),
  };
}

function resolvePlaylistAndCircleIds(
  membershipRows: { playlistId: string; playlist?: { circleId: string } | null }[],
  circleMembershipRows: { circleId: string }[],
  circleId: string | null
) {
  const allPlaylistIds = membershipRows.map((m) => m.playlistId);
  const playlistIds = circleId
    ? membershipRows.filter((m) => m.playlist?.circleId === circleId).map((m) => m.playlistId)
    : allPlaylistIds;
  const circleIds = circleId ? [circleId] : circleMembershipRows.map((m) => m.circleId);
  return { playlistIds, circleIds };
}

async function fetchReactionTrackLookup(
  reactionRows: { spotifyTrackId: string }[],
  playlistIds: string[]
) {
  const reactionTrackIds = reactionRows.map((r) => r.spotifyTrackId);
  if (reactionTrackIds.length === 0) {
    return new Map<
      string,
      { trackName: string; artistName: string; albumImageUrl: string | null }
    >();
  }

  const trackRows = await db
    .select({
      spotifyTrackId: playlistTracks.spotifyTrackId,
      trackName: playlistTracks.trackName,
      artistName: playlistTracks.artistName,
      albumImageUrl: playlistTracks.albumImageUrl,
    })
    .from(playlistTracks)
    .where(
      and(
        inArray(playlistTracks.spotifyTrackId, reactionTrackIds),
        inArray(playlistTracks.playlistId, playlistIds)
      )
    )
    .groupBy(
      playlistTracks.spotifyTrackId,
      playlistTracks.trackName,
      playlistTracks.artistName,
      playlistTracks.albumImageUrl
    );
  return new Map(trackRows.map((t) => [t.spotifyTrackId, t]));
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapTrackAddedEvents(rows: any[]): ActivityEvent[] {
  return rows.map((t) => ({
    id: `ta-${t.id}`,
    type: 'track_added' as const,
    timestamp: t.addedAt.toISOString(),
    user: { displayName: t.addedBy.displayName, avatarUrl: t.addedBy.avatarUrl },
    data: {
      trackName: t.trackName,
      artistName: t.artistName,
      albumImageUrl: t.albumImageUrl,
      playlistName: t.playlist.name,
      playlistId: t.playlist.id,
    },
  }));
}

function mapReactionEvents(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rows: any[],
  trackLookup: Map<string, { trackName: string; artistName: string; albumImageUrl: string | null }>
): ActivityEvent[] {
  return rows.map((r) => {
    const track = trackLookup.get(r.spotifyTrackId);
    return {
      id: `rx-${r.id}`,
      type: 'reaction' as const,
      timestamp: r.createdAt.toISOString(),
      user: { displayName: r.user.displayName, avatarUrl: r.user.avatarUrl },
      data: {
        trackName: track?.trackName,
        artistName: track?.artistName,
        albumImageUrl: track?.albumImageUrl,
        playlistName: r.playlist.name,
        playlistId: r.playlist.id,
        reaction: r.reaction,
      },
    };
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapMemberJoinedEvents(rows: any[]): ActivityEvent[] {
  return rows.map((m) => ({
    id: `mj-${m.id}`,
    type: 'member_joined' as const,
    timestamp: m.joinedAt.toISOString(),
    user: { displayName: m.user.displayName, avatarUrl: m.user.avatarUrl },
    data: {
      playlistName: m.playlist.name,
      playlistId: m.playlist.id,
    },
  }));
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapTrackRemovedEvents(rows: any[]): ActivityEvent[] {
  return rows.map((t) => {
    const isSystemRemoval = t.removalReason === 'completed' || t.removalReason === 'expired';
    return {
      id: `tr-${t.id}`,
      type: isSystemRemoval ? ('track_completed' as const) : ('track_removed' as const),
      timestamp: t.removedAt!.toISOString(),
      user: isSystemRemoval
        ? { displayName: 'Swapify', avatarUrl: null }
        : { displayName: t.addedBy.displayName, avatarUrl: t.addedBy.avatarUrl },
      data: {
        trackName: t.trackName,
        artistName: t.artistName,
        albumImageUrl: t.albumImageUrl,
        playlistName: t.playlist.name,
        playlistId: t.playlist.id,
      },
    };
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapSwaplistCreatedEvents(rows: any[]): ActivityEvent[] {
  return rows.map((p) => ({
    id: `sc-${p.id}`,
    type: 'swaplist_created' as const,
    timestamp: p.createdAt.toISOString(),
    user: { displayName: p.owner.displayName, avatarUrl: p.owner.avatarUrl },
    data: {
      playlistName: p.name,
      playlistId: p.id,
    },
  }));
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapCircleJoinedEvents(rows: any[]): ActivityEvent[] {
  return rows.map((c) => ({
    id: `cj-${c.id}`,
    type: 'circle_joined' as const,
    timestamp: c.joinedAt.toISOString(),
    user: { displayName: c.user.displayName, avatarUrl: c.user.avatarUrl },
    data: {
      circleName: c.circle.name,
    },
  }));
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapCircleCreatedEvents(rows: any[]): ActivityEvent[] {
  return rows.map((c) => ({
    id: `cc-${c.id}`,
    type: 'circle_created' as const,
    timestamp: c.createdAt.toISOString(),
    user: { displayName: c.host.displayName, avatarUrl: c.host.avatarUrl },
    data: {
      circleName: c.name,
    },
  }));
}

async function fetchEventRows(
  userId: string,
  playlistIds: string[],
  circleIds: string[],
  sevenDaysAgo: Date
) {
  return Promise.all([
    // 1. Track added
    playlistIds.length > 0
      ? db.query.playlistTracks.findMany({
          where: and(
            inArray(playlistTracks.playlistId, playlistIds),
            isNull(playlistTracks.removedAt),
            ne(playlistTracks.addedByUserId, userId),
            gte(playlistTracks.addedAt, sevenDaysAgo)
          ),
          with: { addedBy: true, playlist: true },
          orderBy: desc(playlistTracks.addedAt),
          limit: 10,
        })
      : Promise.resolve([]),

    // 2. Reactions (on tracks in user's playlists, by others)
    playlistIds.length > 0
      ? db.query.trackReactions.findMany({
          where: and(
            inArray(trackReactions.playlistId, playlistIds),
            ne(trackReactions.userId, userId),
            gte(trackReactions.createdAt, sevenDaysAgo)
          ),
          with: { user: true, playlist: true },
          orderBy: desc(trackReactions.createdAt),
          limit: 10,
        })
      : Promise.resolve([]),

    // 3. Member joined playlist
    playlistIds.length > 0
      ? db.query.playlistMembers.findMany({
          where: and(
            inArray(playlistMembers.playlistId, playlistIds),
            ne(playlistMembers.userId, userId),
            gte(playlistMembers.joinedAt, sevenDaysAgo)
          ),
          with: { user: true, playlist: true },
          orderBy: desc(playlistMembers.joinedAt),
          limit: 10,
        })
      : Promise.resolve([]),

    // 4. Track removed
    playlistIds.length > 0
      ? db.query.playlistTracks.findMany({
          where: and(
            inArray(playlistTracks.playlistId, playlistIds),
            isNotNull(playlistTracks.removedAt),
            gte(playlistTracks.removedAt, sevenDaysAgo)
          ),
          with: { addedBy: true, playlist: true },
          orderBy: desc(playlistTracks.removedAt),
          limit: 10,
        })
      : Promise.resolve([]),

    // 5. Swaplist created (in user's circles, by others)
    circleIds.length > 0
      ? db.query.playlists.findMany({
          where: and(
            inArray(playlists.circleId, circleIds),
            ne(playlists.ownerId, userId),
            gte(playlists.createdAt, sevenDaysAgo)
          ),
          with: { owner: true },
          orderBy: desc(playlists.createdAt),
          limit: 10,
        })
      : Promise.resolve([]),

    // 6. Circle joined (in user's circles, by others)
    circleIds.length > 0
      ? db.query.circleMembers.findMany({
          where: and(
            inArray(circleMembers.circleId, circleIds),
            ne(circleMembers.userId, userId),
            gte(circleMembers.joinedAt, sevenDaysAgo)
          ),
          with: { user: true, circle: true },
          orderBy: desc(circleMembers.joinedAt),
          limit: 10,
        })
      : Promise.resolve([]),

    // 7. Circle created (user's own circles — always included so feed is never empty)
    db.query.circles.findMany({
      where: eq(circles.hostUserId, userId),
      with: { host: true },
      orderBy: desc(circles.createdAt),
      limit: 5,
    }),
  ]);
}

// ─── Route Handler ──────────────────────────────────────────────────────────

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { limit, circleId, offset } = parseQueryParams(request);
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  // Get user's playlist IDs and circle IDs in parallel
  const [membershipRows, circleMembershipRows] = await Promise.all([
    db.query.playlistMembers.findMany({
      where: eq(playlistMembers.userId, user.id),
      with: { playlist: true },
    }),
    db.query.circleMembers.findMany({
      where: eq(circleMembers.userId, user.id),
    }),
  ]);

  const { playlistIds, circleIds } = resolvePlaylistAndCircleIds(
    membershipRows,
    circleMembershipRows,
    circleId
  );

  // Run all event type queries in parallel
  const [
    trackAddedRows,
    reactionRows,
    memberJoinedRows,
    trackRemovedRows,
    swaplistCreatedRows,
    circleJoinedRows,
    circleCreatedRows,
  ] = await fetchEventRows(user.id, playlistIds, circleIds, sevenDaysAgo);

  // Build track lookup for reactions
  const trackLookup = await fetchReactionTrackLookup(reactionRows, playlistIds);

  // Map all rows into unified ActivityEvent[]
  const events: ActivityEvent[] = [
    ...mapTrackAddedEvents(trackAddedRows),
    ...mapReactionEvents(reactionRows, trackLookup),
    ...mapMemberJoinedEvents(memberJoinedRows),
    ...mapTrackRemovedEvents(trackRemovedRows),
    ...mapSwaplistCreatedEvents(swaplistCreatedRows),
    ...mapCircleJoinedEvents(circleJoinedRows),
    ...mapCircleCreatedEvents(circleCreatedRows),
  ];

  // Sort by timestamp descending, limit
  events.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  return NextResponse.json({ events: events.slice(offset, offset + limit) });
}
