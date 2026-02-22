import { NextResponse } from 'next/server';
import { getCurrentUser, getSession } from '@/lib/auth';
import { db } from '@/db';
import { circleMembers } from '@/db/schema';
import { eq, and, sql } from 'drizzle-orm';
import { startPlaybackMultiple } from '@/lib/spotify';

export async function POST() {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const session = await getSession();
    let circleId = session.activeCircleId ?? null;
    if (!circleId) {
      const m = await db.query.circleMembers.findFirst({
        where: eq(circleMembers.userId, user.id),
      });
      circleId = m?.circleId ?? null;
    } else {
      const m = await db.query.circleMembers.findFirst({
        where: and(eq(circleMembers.userId, user.id), eq(circleMembers.circleId, circleId)),
      });
      if (!m) circleId = null;
    }

    if (!circleId) return NextResponse.json({ error: 'No circle found' }, { status: 400 });

    const userId = user.id;
    const result = await db.execute(sql`
      SELECT pt.spotify_track_uri
      FROM playlist_tracks pt
      INNER JOIN playlists p ON p.id = pt.playlist_id
      INNER JOIN playlist_members pm ON pm.playlist_id = pt.playlist_id AND pm.user_id = ${userId}
      LEFT JOIN track_listens tl ON tl.spotify_track_id = pt.spotify_track_id
        AND tl.user_id = ${userId} AND tl.playlist_id = pt.playlist_id
      WHERE pt.removed_at IS NULL AND p.circle_id = ${circleId} AND tl.id IS NULL
      ORDER BY pt.added_at ASC LIMIT 700
    `);

    const uris = (result.rows as Array<Record<string, unknown>>).map(
      (r) => r.spotify_track_uri as string
    );
    if (uris.length === 0) return NextResponse.json({ count: 0, message: 'No unplayed tracks' });

    const res = await startPlaybackMultiple(user.id, circleId, uris);
    if (res.status === 404)
      return NextResponse.json({ error: 'No active Spotify device found' }, { status: 404 });
    if (res.status === 403)
      return NextResponse.json({ error: 'Spotify Premium required' }, { status: 403 });
    if (res.status === 204 || res.ok)
      return NextResponse.json({ success: true, count: uris.length });
    return NextResponse.json({ error: 'Playback failed' }, { status: res.status });
  } catch (error) {
    console.error('[player/play-all]', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
