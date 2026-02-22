import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser, getSession } from '@/lib/auth';
import { db } from '@/db';
import { circleMembers } from '@/db/schema';
import { eq, and, sql } from 'drizzle-orm';

type UnplayedTrack = {
  id: string;
  spotifyTrackUri: string;
  spotifyTrackId: string;
  trackName: string;
  artistName: string;
  albumImageUrl: string | null;
  durationMs: number | null;
  addedAt: string;
  playlistId: string;
  playlistName: string;
  albumName: string | null;
  addedByName: string;
  addedByAvatarUrl: string | null;
  reactions: Array<{ reaction: string; count: number }>;
};

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  // Resolve circleId: prefer active circle from session, fall back to first membership
  const session = await getSession();
  let circleId = session.activeCircleId ?? null;
  if (!circleId) {
    const firstMembership = await db.query.circleMembers.findFirst({
      where: eq(circleMembers.userId, user.id),
    });
    circleId = firstMembership?.circleId ?? null;
  } else {
    const membership = await db.query.circleMembers.findFirst({
      where: and(eq(circleMembers.userId, user.id), eq(circleMembers.circleId, circleId)),
    });
    if (!membership) circleId = null;
  }

  if (!circleId) {
    return NextResponse.json({ tracks: [], total: 0, hasMore: false });
  }

  const rawLimit = parseInt(request.nextUrl.searchParams.get('limit') ?? '5', 10);
  const limit = Math.min(isNaN(rawLimit) || rawLimit < 1 ? 5 : rawLimit, 100);
  const rawOffset = parseInt(request.nextUrl.searchParams.get('offset') ?? '0', 10);
  const offset = isNaN(rawOffset) || rawOffset < 0 ? 0 : rawOffset;
  const userId = user.id;

  try {
    const [tracksResult, countResult] = await Promise.all([
      db.execute(sql`
        SELECT pt.id, pt.spotify_track_uri, pt.spotify_track_id,
               pt.track_name, pt.artist_name, pt.album_image_url,
               pt.album_name, pt.duration_ms, pt.added_at, pt.playlist_id,
               p.name AS playlist_name,
               u.display_name AS added_by_name, u.avatar_url AS added_by_avatar_url,
               COALESCE(
                 (SELECT json_agg(json_build_object('reaction', r.reaction, 'count', r.cnt))
                  FROM (SELECT reaction, COUNT(*)::int AS cnt
                        FROM track_reactions
                        WHERE spotify_track_id = pt.spotify_track_id AND playlist_id = pt.playlist_id
                        GROUP BY reaction) r),
                 '[]'::json
               ) AS reactions
        FROM playlist_tracks pt
        INNER JOIN playlists p ON p.id = pt.playlist_id
        INNER JOIN playlist_members pm ON pm.playlist_id = pt.playlist_id AND pm.user_id = ${userId}
        INNER JOIN users u ON u.id = pt.added_by_user_id
        LEFT JOIN track_listens tl ON tl.spotify_track_id = pt.spotify_track_id
          AND tl.user_id = ${userId} AND tl.playlist_id = pt.playlist_id
        WHERE pt.removed_at IS NULL AND p.circle_id = ${circleId} AND tl.id IS NULL
        ORDER BY pt.added_at ASC
        LIMIT ${limit} OFFSET ${offset}
      `),
      db.execute(sql`
        SELECT COUNT(*) AS total
        FROM playlist_tracks pt
        INNER JOIN playlists p ON p.id = pt.playlist_id
        INNER JOIN playlist_members pm ON pm.playlist_id = pt.playlist_id AND pm.user_id = ${userId}
        LEFT JOIN track_listens tl ON tl.spotify_track_id = pt.spotify_track_id
          AND tl.user_id = ${userId} AND tl.playlist_id = pt.playlist_id
        WHERE pt.removed_at IS NULL AND p.circle_id = ${circleId} AND tl.id IS NULL
      `),
    ]);

    const rows = tracksResult.rows as Array<Record<string, unknown>>;
    const countRows = countResult.rows as Array<Record<string, unknown>>;
    const total = Number(countRows[0]?.total ?? 0);

    const tracks: UnplayedTrack[] = rows.map((row) => ({
      id: String(row.id),
      spotifyTrackUri: String(row.spotify_track_uri),
      spotifyTrackId: String(row.spotify_track_id),
      trackName: String(row.track_name),
      artistName: String(row.artist_name),
      albumImageUrl: row.album_image_url !== null ? String(row.album_image_url) : null,
      durationMs: row.duration_ms !== null ? Number(row.duration_ms) : null,
      addedAt: row.added_at instanceof Date ? row.added_at.toISOString() : String(row.added_at),
      playlistId: String(row.playlist_id),
      playlistName: String(row.playlist_name),
      albumName: row.album_name !== null ? String(row.album_name) : null,
      addedByName: String(row.added_by_name ?? ''),
      addedByAvatarUrl: row.added_by_avatar_url !== null ? String(row.added_by_avatar_url) : null,
      reactions: (() => {
        try {
          const raw = row.reactions;
          if (!raw) return [];
          const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
          return Array.isArray(parsed) ? parsed : [];
        } catch {
          return [];
        }
      })(),
    }));

    return NextResponse.json({ tracks, total, hasMore: offset + tracks.length < total });
  } catch (error) {
    console.error('[unplayed-tracks] query error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
