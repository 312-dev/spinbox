import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser, getSession } from '@/lib/auth';
import { db } from '@/db';
import { circleMembers } from '@/db/schema';
import { eq, and } from 'drizzle-orm';
import { startPlayback } from '@/lib/spotify';

export async function POST(request: NextRequest) {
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

    const { trackUri } = (await request.json()) as { trackUri?: string };
    if (!trackUri) return NextResponse.json({ error: 'trackUri is required' }, { status: 400 });

    const res = await startPlayback(user.id, circleId, { trackUri });
    if (res.status === 404)
      return NextResponse.json({ error: 'No active Spotify device found' }, { status: 404 });
    if (res.status === 403)
      return NextResponse.json({ error: 'Spotify Premium required' }, { status: 403 });
    if (res.status === 204 || res.ok) return NextResponse.json({ success: true });
    return NextResponse.json({ error: 'Playback failed' }, { status: res.status });
  } catch (error) {
    console.error('[player/play-track]', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
